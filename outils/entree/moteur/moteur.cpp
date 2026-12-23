// Petit moteur de rendu : lancer de rayons (Embree), lumière fixe pré-calculée aux sommets,
// lumières mobiles exactes (soleil, ouverture, gyrophares, flamme), brume éclairée avec ombres portées, vapeur.
#include <embree4/rtcore.h>
#include <OpenImageDenoise/oidn.h>
#include <omp.h>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <vector>
#include <string>
#include <algorithm>
#include <unordered_map>
#include <map>
#include <xmmintrin.h>
#include <pmmintrin.h>
using namespace std;
typedef float f;
const f PI = 3.14159265f;
struct V {
  f x, y, z;
  V(f a = 0) : x(a), y(a), z(a) {}
  V(f a, f b, f c) : x(a), y(b), z(c) {}
  f& operator[](int i) { return (&x)[i]; }
  f operator[](int i) const { return (&x)[i]; }
};
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline V operator*(V a, f b) { return {a.x * b, a.y * b, a.z * b}; }
static inline V operator*(f b, V a) { return a * b; }
static inline V operator/(V a, f b) { return a * (1 / b); }
static inline V operator-(V a) { return {-a.x, -a.y, -a.z}; }
static inline V& operator+=(V& a, V b) {
  a = a + b;
  return a;
}
static inline f dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline f len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) {
  f l = len(a);
  return l > 1e-20f ? a / l : V(0, 0, 1);
}
static inline V mix(V a, V b, f t) { return a * (1 - t) + b * t; }
static inline f sat(f x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline f lin(f x, f a, f b) { return sat((x - a) / (b - a)); }
static inline f sm(f a, f b, f x) {
  f t = lin(x, a, b);
  return t * t * (3 - 2 * t);
}
static inline f lum(V a) { return 0.2126f * a.x + 0.7152f * a.y + 0.0722f * a.z; }
static inline V expv(V a) { return {expf(a.x), expf(a.y), expf(a.z)}; }
struct M34 {
  f m[12];
  V p(V a) const {
    return {m[0] * a.x + m[1] * a.y + m[2] * a.z + m[3], m[4] * a.x + m[5] * a.y + m[6] * a.z + m[7],
            m[8] * a.x + m[9] * a.y + m[10] * a.z + m[11]};
  }
  V d(V a) const {
    return {m[0] * a.x + m[1] * a.y + m[2] * a.z, m[4] * a.x + m[5] * a.y + m[6] * a.z, m[8] * a.x + m[9] * a.y + m[10] * a.z};
  }
};
static M34 ident() {
  M34 r;
  f a[12] = {1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0};
  memcpy(r.m, a, 48);
  return r;
}
static M34 inter(const M34& a, const M34& b, f t) {
  M34 r;
  for (int i = 0; i < 12; i++) r.m[i] = a.m[i] * (1 - t) + b.m[i] * t;
  return r;
}
struct Rng {
  uint32_t s;
  f operator()() {
    s = s * 747796405u + 2891336453u;
    uint32_t w = ((s >> ((s >> 28) + 4)) ^ s) * 277803737u;
    w = (w >> 22) ^ w;
    return (w >> 8) * (1.f / 16777216.f);
  }
};
static inline uint32_t hach(uint32_t a) {
  a ^= a >> 16;
  a *= 0x7feb352du;
  a ^= a >> 15;
  a *= 0x846ca68bu;
  a ^= a >> 16;
  return a;
}

// ---------- textures avec réductions successives
struct Tex {
  int n = 0, c = 1;
  vector<int> w, h;
  vector<vector<uint16_t>> l;
  bool rep = true;
  void charger(int W, int H, int C, const uint16_t* d) {
    c = C;
    w = {W};
    h = {H};
    l.push_back(vector<uint16_t>(d, d + (size_t)W * H * C));
    while (w.back() > 1 && h.back() > 1) {
      int a = w.back(), b = h.back(), A = a / 2, B = b / 2;
      vector<uint16_t> o((size_t)A * B * C);
      auto& p = l.back();
#pragma omp parallel for
      for (int y = 0; y < B; y++)
        for (int x = 0; x < A; x++)
          for (int k = 0; k < C; k++)
            o[((size_t)y * A + x) * C + k] =
                (p[((size_t)2 * y * a + 2 * x) * C + k] + p[((size_t)2 * y * a + 2 * x + 1) * C + k] +
                 p[((size_t)(2 * y + 1) * a + 2 * x) * C + k] + p[((size_t)(2 * y + 1) * a + 2 * x + 1) * C + k] + 2) /
                4;
      w.push_back(A);
      h.push_back(B);
      l.push_back(move(o));
    }
    n = l.size();
  }
  void lire(f u, f v, int L, f* o) const {
    L = min(max(L, 0), n - 1);
    int W = w[L], H = h[L];
    u = (u - floorf(u)) * W - 0.5f;
    v = rep ? (v - floorf(v)) * H - 0.5f : sat(v) * H - 0.5f;
    int x = floorf(u), y = floorf(v);
    f a = u - x, b = v - y;
    int x0 = (x + W) % W, x1 = (x + 1) % W, y0, y1;
    if (rep) {
      y0 = (y + H) % H;
      y1 = (y + 1) % H;
    } else {
      y0 = min(max(y, 0), H - 1);
      y1 = min(max(y + 1, 0), H - 1);
    }
    const uint16_t* p = l[L].data();
    for (int k = 0; k < c; k++)
      o[k] = ((p[((size_t)y0 * W + x0) * c + k] * (1 - a) + p[((size_t)y0 * W + x1) * c + k] * a) * (1 - b) +
              (p[((size_t)y1 * W + x0) * c + k] * (1 - a) + p[((size_t)y1 * W + x1) * c + k] * a) * b) *
             (1 / 65535.f);
  }
};
struct Mat {
  int type;
  f col[3], r0, r1, metal, coat, coatR, k, sale, scol[3], relief, coul, ccol[3];
  int bandes;
  f bax[3], bpas, bcol[3];
  f emis[3];
  int tc, tr, th;
  f hd, spec;
  int gl;
};
struct Tri {
  int v[3];
  int m;
  int axe;
};
struct EE {
  V a, b;
};
static V pE[2] = {V(1), V(1)};  // deux jeux de lampes, réglables séparément
static inline V melE(const EE& e) { return e.a * pE[0] + e.b * pE[1]; }
struct Groupe {
  string nom;
  vector<V> P, N, O;
  vector<f> U;
  vector<Tri> T;
  vector<int> cle;
  vector<EE> E;
  M34 a, b, inv;
  RTCScene sc;
  RTCGeometry inst;
  bool fixe;
};
static vector<Tex> tex;
static vector<Mat> mats;
static vector<Groupe> G;
static RTCDevice dev;
static RTCScene S;
struct Aire {
  V c, n, u, v, L;
  f g;
};
static vector<Aire> aires;
struct Env {
  int w = 0, h = 0;
  vector<f> d;
  V lire(V a) const {
    if (!w) return V(0);
    f u = atan2f(a.y, a.x) / (2 * PI) + 0.5f, v = acosf(max(-1.f, min(1.f, a.z))) / PI;
    f x = u * w - 0.5f, y = v * h - 0.5f;
    int X = floorf(x), Y = floorf(y);
    f s = x - X, t = y - Y;
    V o;
    for (int j = 0; j < 2; j++)
      for (int i = 0; i < 2; i++) {
        int q = min(max(Y + j, 0), h - 1) * w + (X + i + w) % w;
        f k = (i ? s : 1 - s) * (j ? t : 1 - t);
        o += V(d[q * 3], d[q * 3 + 1], d[q * 3 + 2]) * k;
      }
    return o;
  }
} env;

// éclairement du ciel et du sol (harmoniques sphériques), pour ce qui est sorti du silo
static V sh9[9];
static bool dehors_on = false;
static V sol_dir(0, 0, 1), sol_E(0);
static inline void shb(V d, f* y) {
  y[0] = 0.282095f;
  y[1] = 0.488603f * d.y;
  y[2] = 0.488603f * d.z;
  y[3] = 0.488603f * d.x;
  y[4] = 1.092548f * d.x * d.y;
  y[5] = 1.092548f * d.y * d.z;
  y[6] = 0.315392f * (3 * d.z * d.z - 1);
  y[7] = 1.092548f * d.x * d.z;
  y[8] = 0.546274f * (d.x * d.x - d.y * d.y);
}
static void projeter_ciel(V alb) {
  V h;
  int n = 0;
  const int A = 128, B = 64;
  for (int j = 0; j < B / 2; j++)
    for (int i = 0; i < A; i++) {
      f z = (j + 0.5f) / (B / 2), r = sqrtf(1 - z * z), q = 2 * PI * (i + 0.5f) / A;
      h += env.lire(V(r * cosf(q), r * sinf(q), z)) * z;
      n++;
    }
  V Eh = h * (2 * PI / n) + sol_E * max(0.f, sol_dir.z);
  V Ls = alb * Eh * (1 / PI);
  for (auto& c : sh9) c = V(0);
  for (int j = 0; j < B; j++)
    for (int i = 0; i < A; i++) {
      f z = -1 + 2 * (j + 0.5f) / B, r = sqrtf(1 - z * z), q = 2 * PI * (i + 0.5f) / A;
      V d(r * cosf(q), r * sinf(q), z);
      V L = z > 0 ? env.lire(d) : Ls;
      f y[9];
      shb(d, y);
      for (int c = 0; c < 9; c++) sh9[c] += L * (y[c] * 4 * PI / (A * B));
    }
  dehors_on = true;
}
static inline V irr(V n) {
  f y[9];
  shb(n, y);
  static const f a[9] = {PI, 2.094395f, 2.094395f, 2.094395f, 0.785398f, 0.785398f, 0.785398f, 0.785398f, 0.785398f};
  V e;
  for (int c = 0; c < 9; c++) e += sh9[c] * (a[c] * y[c]);
  return V(max(0.f, e.x), max(0.f, e.y), max(0.f, e.z));
}
struct Hit {
  f t;
  V p, n, ng, o;
  f u, v;
  int g, tri;
  f b1, b2;
  V E;
  EE E2;
  bool ok;
  V dpdu, dpdv;
};
static f Lmax = 0.42f;
static bool lancer(V o, V d, f tmax, f temps, Hit& h, f tmin = 1e-3f) {
  RTCRayHit r;
  r.ray = {o.x, o.y, o.z, tmin, d.x, d.y, d.z, temps, tmax, 0xffffffffu, 0, 0};
  r.hit.geomID = RTC_INVALID_GEOMETRY_ID;
  r.hit.instID[0] = RTC_INVALID_GEOMETRY_ID;
  rtcIntersect1(S, &r);
  h.ok = r.hit.geomID != RTC_INVALID_GEOMETRY_ID;
  if (!h.ok) return false;
  h.t = r.ray.tfar;
  h.g = r.hit.instID[0];
  h.tri = r.hit.primID;
  Groupe& g = G[h.g];
  const Tri& q = g.T[h.tri];
  f a = r.hit.u, b = r.hit.v, c = 1 - a - b;
  h.b1 = a;
  h.b2 = b;
  h.p = o + d * h.t;
  M34 m = temps == 0 ? g.a : inter(g.a, g.b, temps);
  V A = g.P[q.v[0]], B = g.P[q.v[1]], C = g.P[q.v[2]];
  V n = g.N[q.v[0]] * c + g.N[q.v[1]] * a + g.N[q.v[2]] * b;
  h.n = norm(m.d(n));
  h.ng = norm(m.d(cross(B - A, C - A)));
  if (dot(h.ng, d) > 0) h.ng = -h.ng;
  if (dot(h.n, h.ng) < 0) h.n = -h.n;
  h.o = g.O[q.v[0]] * c + g.O[q.v[1]] * a + g.O[q.v[2]] * b;
  h.u = g.U[q.v[0] * 2] * c + g.U[q.v[1] * 2] * a + g.U[q.v[2] * 2] * b;
  h.v = g.U[q.v[0] * 2 + 1] * c + g.U[q.v[1] * 2 + 1] * a + g.U[q.v[2] * 2 + 1] * b;
  if (!g.E.empty()) {
    const EE &e0 = g.E[g.cle[q.v[0]]], &e1 = g.E[g.cle[q.v[1]]], &e2 = g.E[g.cle[q.v[2]]];
    h.E2.a = e0.a * c + e1.a * a + e2.a * b;
    h.E2.b = e0.b * c + e1.b * a + e2.b * b;
    h.E = melE(h.E2);
  } else h.E = V(0);
  if (dehors_on && !g.fixe) {
    f k = sm(-5.0f, 5.0f, h.p.z);
    if (k > 0) h.E = h.E * (1 - k) + irr(h.n) * (0.92f * k);
  }
  h.dpdu = m.d(B - A);
  h.dpdv = m.d(C - A);
  return true;
}
static bool cache(V o, V d, f tmax, f temps = 0) {
  RTCRay r = {o.x, o.y, o.z, 1e-3f, d.x, d.y, d.z, temps, tmax, 1u, 0, 0};
  rtcOccluded1(S, &r);
  return r.tfar < 0;
}

struct Surf {
  V alb, n;
  f rug, metal, coat, coatR, spec;
  V emis;
  int type;
};
static void matiere(const Hit& h, f emp, Surf& s) {  // emp : taille d'un pixel sur la surface, en mètres
  const Groupe& g = G[h.g];
  const Tri& q = g.T[h.tri];
  const Mat& m = mats[q.m];
  s.type = m.type;
  s.alb = V(m.col[0], m.col[1], m.col[2]);
  s.rug = 0.5f * (m.r0 + m.r1);
  s.metal = m.metal;
  s.coat = m.coat;
  s.coatR = m.coatR;
  s.spec = m.spec;
  s.emis = V(m.emis[0], m.emis[1], m.emis[2]) * (m.gl == 1 ? pE[0] : m.gl == 2 ? pE[1] : V(1));
  s.n = h.n;
  auto gradient = [&](f du, f dv, const f* uv0, const f* uv1, const f* uv2) {  // gradient de surface d'une hauteur donnée en (u, v)
    f a = uv1[0] - uv0[0], b = uv1[1] - uv0[1], c = uv2[0] - uv0[0], d = uv2[1] - uv0[1], det = a * d - b * c;
    if (fabsf(det) < 1e-14f) return V(0);
    V Pu = (h.dpdu * d - h.dpdv * b) / det, Pv = (h.dpdv * a - h.dpdu * c) / det;
    V nn = h.ng;
    V gu = cross(Pv, nn), gv = cross(nn, Pu);
    f e = dot(Pu, gu);
    if (fabsf(e) < 1e-14f) return V(0);
    return gu * (du / e) + gv * (dv / dot(Pv, gv));
  };
  if (m.k > 0) {
    int i = q.axe == 0 ? 1 : 0, j = q.axe == 2 ? 1 : 2;
    f u = h.o[i] * m.k, v = h.o[j] * m.k;
    const Tex& t = tex[0];
    f L = log2f(max(1e-6f, emp * m.k * t.w[0]));
    int l = max(0, (int)floorf(L + 0.3f));
    f a[3];
    t.lire(u, v, l, a);
    s.rug = m.r0 + (m.r1 - m.r0) * lin(a[0], 0.2f, 0.8f);
    f sl = m.sale * lin(a[0], 0.42f, 0.88f);
    s.alb = mix(s.alb, V(m.scol[0], m.scol[1], m.scol[2]), sl);
    if (m.bandes) {
      f d = (h.o.x * m.bax[0] + h.o.y * m.bax[1] + h.o.z * m.bax[2]) * m.bpas;
      d -= floorf(d);
      s.alb = d > 0.5f ? V(m.bcol[0], m.bcol[1], m.bcol[2]) : V(m.col[0], m.col[1], m.col[2]);
      f e = lin(a[0], 0.66f, 0.70f);
      s.alb = mix(s.alb, V(0.13f, 0.12f, 0.115f), e);
      s.metal = e * 0.8f;
    }
    if (m.coul > 0) {
      f b[3];
      t.lire(h.o[i] * 0.75f, h.o[j] * (j == 2 ? 0.022f : 0.75f), max(0, (int)(log2f(max(1e-6f, emp * 0.75f * t.w[0])))), b);
      s.alb = mix(s.alb, V(m.ccol[0], m.ccol[1], m.ccol[2]), m.coul * lin(b[0], 0.46f, 0.85f));
    }
    if (m.relief > 0 && L < 5) {
      f e = exp2f(max(0.f, (f)l)) / t.w[0];
      f b[3], c[3];
      t.lire(u + e, v, l, b);
      t.lire(u, v + e, l, c);
      V o0 = g.O[q.v[0]], o1 = g.O[q.v[1]], o2 = g.O[q.v[2]];
      f A[2] = {o0[i] * m.k, o0[j] * m.k}, B[2] = {o1[i] * m.k, o1[j] * m.k}, C[2] = {o2[i] * m.k, o2[j] * m.k};
      V gr = gradient((b[1] - a[1]) / e, (c[1] - a[1]) / e, A, B, C) * m.relief;
      f gl = len(gr);
      if (gl > 0.7f) gr = gr * (0.7f / gl);
      s.n = norm(s.n - gr);
    }
  }
  if (m.tc >= 0) {
    const Tex& t = tex[m.tc];
    f mu = max(1e-9f, len(h.dpdu));
    f du = 0;
    {
      const f *a = &g.U[q.v[0] * 2], *b = &g.U[q.v[1] * 2], *c = &g.U[q.v[2] * 2];
      f det = fabsf((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
      f ar = len(cross(h.dpdu, h.dpdv));
      du = ar > 0 ? sqrtf(det / ar) : 1;
    }
    (void)mu;
    f nt = sqrtf((f)t.w[0] * t.h[0]);
    int l = max(0, (int)floorf(log2f(max(1e-6f, emp * du * nt)) + 0.3f));
    f a[3];
    t.lire(h.u, 1 - h.v, l, a);
    for (int k = 0; k < 3; k++) {
      f c = a[k];
      s.alb[k] = c <= 0.04045f ? c / 12.92f : powf((c + 0.055f) / 1.055f, 2.4f);
    }
    f r[3];
    tex[m.tr].lire(h.u, 1 - h.v, l, r);
    s.rug = r[0];
    if (m.th >= 0 && l < 5) {
      const Tex& H = tex[m.th];
      f eu = (1 << l) / (f)H.w[0], ev = (1 << l) / (f)H.h[0];
      f p[3], b[3], c[3];
      p[0] = 0;
      f b2[3], c2[3];
      H.lire(h.u + eu, 1 - h.v, l, b);
      H.lire(h.u - eu, 1 - h.v, l, b2);
      H.lire(h.u, 1 - h.v - ev, l, c);
      H.lire(h.u, 1 - h.v + ev, l, c2);
      V gr = gradient((b[0] - b2[0]) / (2 * eu), (c[0] - c2[0]) / (2 * ev), &g.U[q.v[0] * 2], &g.U[q.v[1] * 2], &g.U[q.v[2] * 2]) * m.hd;
      f gl = len(gr);
      if (gl > 0.5f) gr = gr * (0.5f / gl);
      s.n = norm(s.n - gr);
    }
  }
  s.rug = max(0.05f, s.rug);
}

static void base(V n, V& t, V& b) {
  f s = n.z >= 0 ? 1 : -1, a = -1 / (s + n.z), c = n.x * n.y * a;
  t = V(1 + s * n.x * n.x * a, s * c, -s * n.x);
  b = V(c, s + n.y * n.y * a, -n.y);
}
static V cosinus(V n, f a, f b) {
  f r = sqrtf(a), p = 2 * PI * b;
  V t, q;
  base(n, t, q);
  return t * (r * cosf(p)) + q * (r * sinf(p)) + n * sqrtf(max(0.f, 1 - a));
}
static inline f D_ggx(f nh, f a) {
  f a2 = a * a, d = nh * nh * (a2 - 1) + 1;
  return a2 / (PI * d * d + 1e-12f);
}
static inline f V_ggx(f nv, f nl, f a) {
  f a2 = a * a;
  return 0.5f / (nl * sqrtf(nv * nv * (1 - a2) + a2) + nv * sqrtf(nl * nl * (1 - a2) + a2) + 1e-7f);
}
static inline f schlick(f c) {
  f x = sat(1 - c);
  return x * x * x * x * x;
}
static V brdf(const Surf& s, V v, V l) {  // diffus + vernis + reflet, multiplié par cos
  f nl = dot(s.n, l), nv = max(1e-3f, dot(s.n, v));
  if (nl <= 0) return V(0);
  V h = norm(v + l);
  f nh = sat(dot(s.n, h)), vh = sat(dot(v, h));
  V F0 = mix(V(0.08f * s.spec), s.alb, s.metal);
  f k = schlick(vh);
  V F = F0 + (V(1) - F0) * k;
  f a = s.rug * s.rug;
  V r = F * (D_ggx(nh, a) * V_ggx(nv, nl, a));
  V d = s.alb * ((1 - s.metal) / PI) * (V(1) - F);
  f c = 0;
  if (s.coat > 0) {
    f ac = max(0.002f, s.coatR * s.coatR), Fc = (0.04f + 0.96f * k) * s.coat;
    c = Fc * D_ggx(nh, ac) * V_ggx(nv, nl, ac);
    d = d * (1 - Fc);
  }
  return (d + r + V(c)) * nl;
}

// ---------- lumières mobiles
struct Gyro {
  V p0, p1, a0, a1, I;
  f cosi, cose, halo;
  int groupe;
};
static vector<Gyro> gyros;
struct Flamme {
  V a, b, I;
  f r;
};
static vector<Flamme> flammes;
static struct {
  V dir, E;
  f ang;
} soleil = {V(0, 0, 1), V(0), 0.005f};
static struct {
  f x0, x1, y0, y1, z;
  V L;
} trou = {0, 0, 0, 0, 0, V(0)};
static inline f cone(const Gyro& g, V a, V d) {
  f c = dot(a, d);
  return c <= g.cose ? 0 : powf(lin(c, g.cose, g.cosi), 1.6f);
}
static V directe(const Hit& h, const Surf& s, V v, f temps, Rng& R) {
  V o = h.p + h.ng * 2e-3f, L;
  if (lum(soleil.E) > 0) {
    V t, b;
    base(soleil.dir, t, b);
    f r = sqrtf(R()) * soleil.ang, q = 2 * PI * R();
    V l = norm(soleil.dir + t * (r * cosf(q)) + b * (r * sinf(q)));
    if (dot(l, h.ng) > 0) {
      V c = brdf(s, v, l);
      if (lum(c) > 0 && !cache(o, l, 1e5f, temps)) L += c * soleil.E;
    }
  }
  if (trou.x1 > trou.x0) {
    V q(trou.x0 + (trou.x1 - trou.x0) * R(), trou.y0 + (trou.y1 - trou.y0) * R(), trou.z);
    V l = q - o;
    f d2 = dot(l, l), d = sqrtf(d2);
    l = l / d;
    if (l.z > 0 && dot(l, h.ng) > 0) {
      V c = brdf(s, v, l);
      if (lum(c) > 0 && !cache(o, l, d * 0.999f, temps))
        L += c * trou.L * ((trou.x1 - trou.x0) * (trou.y1 - trou.y0) * l.z / max(d2, 0.5f));
    }
  }
  for (auto& g : gyros) {
    V p = mix(g.p0, g.p1, temps), l = p - o;
    f d2 = dot(l, l);
    if (d2 > 3600) continue;
    f d = sqrtf(d2);
    l = l / d;
    f k = cone(g, norm(mix(g.a0, g.a1, temps)), -l);
    if (k <= 0 || dot(l, h.ng) <= 0) continue;
    V c = brdf(s, v, l);
    if (lum(c) > 0 && !cache(o, l, d - 0.30f, temps)) L += c * g.I * (k / max(d2, 0.05f));
  }
  for (auto& F : flammes) {
    V p = mix(F.a, F.b, R());
    f z = 2 * R() - 1, q = 2 * PI * R(), rr = sqrtf(max(0.f, 1 - z * z));
    p += V(rr * cosf(q), rr * sinf(q), z) * F.r;
    V l = p - o;
    f d2 = dot(l, l), d = sqrtf(d2);
    l = l / d;
    if (dot(l, h.ng) <= 0) continue;
    V c = brdf(s, v, l);
    if (lum(c) > 0 && !cache(o, l, max(0.f, d - F.r * 1.2f), temps)) L += c * F.I * (1 / max(d2, F.r * F.r));
  }
  return L;
}
static V ciel(V d) { return env.lire(d); }
static vector<V> fondim;
static bool fond_on = false;
static V halo_dome(const Hit& h, f temps) {
  for (auto& g : gyros)
    if (dot(h.p - g.p0, h.p - g.p0) < g.halo * g.halo) {
      V a = norm(mix(g.a0, g.a1, temps));
      f c = dot(h.n, a);
      return g.I * (0.05f + 1.6f * powf(sat(c), 6) + 0.25f * sat(c)) * 0.010f;
    }
  return V(0);
}
static V radiance_simple(const Hit& h, f emp) {
  Surf s;
  matiere(h, emp, s);
  if (s.type == 1) return s.emis;
  if (s.type >= 2) return halo_dome(h, 0);
  return s.alb * h.E * (1 / PI);
}

struct Cam {
  V p, r, u, d;
  f tx, ty, foc, ouv;
};
static Cam cam0, cam1;
static int W, H;
static f pix;
static V voir(V o, V d, f temps, Rng& R, f* prof, V* alb0, V* nor0) {
  V L, T(1);
  f dist = 0;
  bool prem = true;
  for (int k = 0; k < 9; k++) {
    Hit h;
    if (!lancer(o, d, 1e6f, temps, h)) {
      if (!(prem && fond_on)) L += T * ciel(d);
      if (prem && prof) *prof = 1e6f;
      if (prem && alb0) *alb0 = V(0);
      break;
    }
    f emp = (dist + h.t) * pix / max(0.12f, fabsf(dot(h.n, d)));
    dist += h.t;
    Surf s;
    matiere(h, emp, s);
    if (s.type == 1) {
      L += T * s.emis;
      if (prem) {
        if (prof) *prof = dist;
        if (alb0) *alb0 = V(1);
        if (nor0) *nor0 = h.n;
      }
      break;
    }
    if (s.type >= 2) {  // plastique ambre : mince (2) ou vrai plastique épais (3)
      L += T * halo_dome(h, temps);
      if (prem) {
        if (prof) *prof = dist;
        if (alb0) *alb0 = V(1, 0.5f, 0.1f);
        if (nor0) *nor0 = h.n;
        prem = false;
      }
      V n = h.n;
      f c = sat(-dot(n, d));
      if (s.type == 2) {
        f F = 0.04f + 0.96f * schlick(c);
        if (R() < F) {
          d = d + n * (2 * c);
          o = h.p + h.ng * 1e-3f;
        } else {
          T = T * V(0.96f, 0.42f, 0.06f);
          o = h.p - h.ng * 1e-3f;
        }
        continue;
      }
      V gn = norm(G[h.g].a.d(cross(G[h.g].P[G[h.g].T[h.tri].v[1]] - G[h.g].P[G[h.g].T[h.tri].v[0]],
                                   G[h.g].P[G[h.g].T[h.tri].v[2]] - G[h.g].P[G[h.g].T[h.tri].v[0]])));
      bool entre = dot(gn, d) < 0;
      f e = entre ? 1 / 1.49f : 1.49f, k2 = 1 - e * e * (1 - c * c);
      f F = 1;
      if (k2 > 0) {
        f ct = sqrtf(k2), rs = (e * c - ct) / (e * c + ct), rp = (c * e * 0 + (c - e * ct)) / (c + e * ct);
        F = 0.5f * (rs * rs + rp * rp);
      }
      if (!entre) {
        V ab(0.6f, 26.f, 170.f);
        T = T * expv(ab * (-h.t));
      }
      if (R() < F) {
        d = norm(d + n * (2 * c));
        o = h.p + h.ng * 2e-4f;
      } else {
        d = norm(d * e + n * (e * c - sqrtf(k2)));
        o = h.p - h.ng * 2e-4f;
      }
      continue;
    }
    V v = -d;
    if (dot(s.n, v) < 0.02f) s.n = norm(s.n + v * (0.03f - dot(s.n, v)));
    if (prem) {
      if (prof) *prof = dist;
      if (alb0) *alb0 = mix(s.alb, V(0.8f), s.metal * 0.3f);
      if (nor0) *nor0 = s.n;
    }
    L += T * (s.alb * (1 - s.metal) * h.E * (0.96f / PI) + directe(h, s, v, temps, R));
    // un reflet tiré au sort (vernis ou matière)
    f nv = sat(dot(s.n, v));
    V F0 = mix(V(0.08f * s.spec), s.alb, s.metal);
    f lisse = 1 - s.rug;
    V F = F0 + (V(max(lisse, F0.x), max(lisse, F0.y), max(lisse, F0.z)) - F0) * schlick(nv);
    f fc = s.coat * (0.04f + 0.96f * schlick(nv)), w1 = lum(F), pc = fc / (fc + w1 + 1e-6f);
    f total = fc + w1, pr = min(1.f, max(0.25f, total));
    if (!prem) pr = total > 0.3f && k < 3 ? 1 : 0;
    if (R() >= pr) break;
    bool cv = R() < pc;
    f a = cv ? max(0.002f, s.coatR * s.coatR) : s.rug * s.rug;
    V poids = cv ? V(fc / pc) : F / (1 - pc);
    T = T * poids / pr;
    V t, b;
    base(s.n, t, b);
    V ve(dot(v, t), dot(v, b), nv);
    V vh = norm(V(a * ve.x, a * ve.y, ve.z));
    f lq = vh.x * vh.x + vh.y * vh.y;
    V T1 = lq > 0 ? V(-vh.y, vh.x, 0) / sqrtf(lq) : V(1, 0, 0), T2 = cross(vh, T1);
    f r = sqrtf(R()), ph = 2 * PI * R(), t1 = r * cosf(ph), t2 = r * sinf(ph), ss = 0.5f * (1 + vh.z);
    t2 = (1 - ss) * sqrtf(max(0.f, 1 - t1 * t1)) + ss * t2;
    V nh = T1 * t1 + T2 * t2 + vh * sqrtf(max(0.f, 1 - t1 * t1 - t2 * t2));
    V hn = norm(V(a * nh.x, a * nh.y, max(1e-6f, nh.z)));
    V m = t * hn.x + b * hn.y + s.n * hn.z;
    V l = m * (2 * dot(v, m)) - v;
    if (dot(l, h.ng) <= 0) break;
    prem = false;
    if (a > 0.02f || k >= 2) {
      Hit g;
      if (!lancer(h.p + h.ng * 2e-3f, l, 1e6f, temps, g)) L += T * ciel(l);
      else L += T * radiance_simple(g, (g.t) * (0.02f + a));
      break;
    }
    o = h.p + h.ng * 2e-3f;
    d = l;
    dist += 0;
  }
  return L;
}

// ---------- lumière fixe pré-calculée aux sommets
static inline uint64_t brasse(uint64_t h, uint64_t v) {
  h ^= v + 0x9e3779b97f4a7c15ull + (h << 6) + (h >> 2);
  h ^= h >> 30;
  h *= 0xbf58476d1ce4e5b9ull;
  h ^= h >> 27;
  h *= 0x94d049bb133111ebull;
  return h ^ (h >> 31);
}
static void cuire(int nr, int reb, f temps) {
  struct Pt {
    V p, n;
    int g, c;
  };
  vector<Pt> pts;
  for (int gi = 0; gi < (int)G.size(); gi++) {
    auto& g = G[gi];
    unordered_map<uint64_t, int> m;
    m.reserve(g.P.size());
    g.cle.assign(g.P.size(), 0);
    int nb = 0;
    for (size_t i = 0; i < g.P.size(); i++) {
      V p = g.P[i], n = g.N[i];
      auto q = [](f x, f s) { return (uint64_t)(int64_t)llroundf(x * s); };
      uint64_t k = 1;
      for (int c = 0; c < 3; c++) k = brasse(k, q(p[c], 400));
      for (int c = 0; c < 3; c++) k = brasse(k, q(n[c], 5));
      auto it = m.find(k);
      if (it == m.end()) {
        m[k] = nb;
        g.cle[i] = nb++;
        pts.push_back({g.a.p(p), norm(g.a.d(n)), gi, nb - 1});
      } else g.cle[i] = it->second;
    }
    g.E.assign(nb, EE());
  }
  fprintf(stderr, "cuisson : %zu points, %zu lampes\n", pts.size(), aires.size());
  vector<EE> dir(pts.size()), E(pts.size());
#pragma omp parallel for schedule(dynamic, 512)
  for (size_t i = 0; i < pts.size(); i++) {
    Rng R{hach(i * 7919u + 13)};
    V o = pts[i].p + pts[i].n * 0.012f;
    EE e;
    for (auto& a : aires) {
      V c = a.c - o;
      f d2 = dot(c, c);
      if (d2 > 1600) continue;
      const int ns = d2 < 9 ? 6 : pts[i].g ? 4 : 2;
      V t;
      for (int s = 0; s < ns; s++) {
        V q = a.c + a.u * (2 * R() - 1) + a.v * (2 * R() - 1), l = q - o;
        f dd = dot(l, l), d = sqrtf(dd);
        l = l / d;
        f cl = dot(l, pts[i].n), ca = -dot(l, a.n);
        if (cl <= 0 || ca <= 0) continue;
        if (!cache(o, l, d - 0.03f)) t += a.L * (cl * ca * 4 * len(a.u) * len(a.v) / max(dd, 0.004f) / ns);
      }
      (a.g > 0 ? e.b : e.a) += t;
    }
    dir[i] = e;
    E[i] = e;
    G[pts[i].g].E[pts[i].c] = e;
  }
  for (int b = 0; b < reb; b++) {
#pragma omp parallel for schedule(dynamic, 512)
    for (size_t i = 0; i < pts.size(); i++) {
      Rng R{hach(i * 7919u + 77 + b * 101)};
      V o = pts[i].p + pts[i].n * 0.012f;
      EE e;
      int n = nr;
      f dec = R();
      for (int s = 0; s < n; s++) {
        f u = (s + R()) / n, v = dec + s * 0.61803399f;
        v -= floorf(v);
        V d = cosinus(pts[i].n, u, v);
        Hit h;
        if (!lancer(o, d, 1e5f, 0, h)) {
          e.a += ciel(d);
          continue;
        }
        const Mat& m = mats[G[h.g].T[h.tri].m];
        if (m.type) continue;
        V al(m.col[0] * (1 - 0.35f * m.sale), m.col[1] * (1 - 0.35f * m.sale), m.col[2] * (1 - 0.35f * m.sale));
        if (m.tc >= 0) al = m.col[0] > 0.3f ? V(0.76f) : V(0.03f);
        e.a += al * h.E2.a * (1 / PI);
        e.b += al * h.E2.b * (1 / PI);
      }
      E[i].a = dir[i].a + e.a * (PI / n);
      E[i].b = dir[i].b + e.b * (PI / n);
    }
#pragma omp parallel for
    for (size_t i = 0; i < pts.size(); i++) G[pts[i].g].E[pts[i].c] = E[i];
  }
}
// ---------- brume : lumière ambiante en volume
static struct {
  int nx = 0, ny, nz;
  V o, s;
  vector<EE> d;
} amb;
static void ambiance(V a, V b, f pas, int nr) {
  amb.o = a;
  amb.nx = max(2, (int)((b.x - a.x) / pas) + 1);
  amb.ny = max(2, (int)((b.y - a.y) / pas) + 1);
  amb.nz = max(2, (int)((b.z - a.z) / pas) + 1);
  amb.s = V((b.x - a.x) / (amb.nx - 1), (b.y - a.y) / (amb.ny - 1), (b.z - a.z) / (amb.nz - 1));
  amb.d.assign((size_t)amb.nx * amb.ny * amb.nz, EE());
#pragma omp parallel for schedule(dynamic, 64)
  for (int i = 0; i < amb.nx * amb.ny * amb.nz; i++) {
    Rng R{hach(i + 991)};
    V p(amb.o.x + (i % amb.nx) * amb.s.x, amb.o.y + (i / amb.nx % amb.ny) * amb.s.y, amb.o.z + (i / amb.nx / amb.ny) * amb.s.z);
    EE e;
    for (auto& q : aires) {
      V l = q.c + q.v * (2 * R() - 1) + q.u * (2 * R() - 1) - p;
      f d2 = dot(l, l);
      if (d2 > 900) continue;
      f d = sqrtf(d2);
      l = l / d;
      f ca = -dot(l, q.n);
      if (ca > 0 && !cache(p, l, d - 0.03f)) (q.g > 0 ? e.b : e.a) += q.L * (ca * 4 * len(q.u) * len(q.v) / max(d2, 0.35f));
    }
    EE k;
    for (int s = 0; s < nr; s++) {
      f z = 1 - 2 * (s + R()) / nr, r = sqrtf(max(0.f, 1 - z * z)), q = 2 * PI * (s * 0.61803399f + R() * 0.1f);
      V d(r * cosf(q), r * sinf(q), z);
      Hit h;
      if (!lancer(p, d, 1e5f, 0, h)) {
        k.a += ciel(d);
        continue;
      }
      const Mat& m = mats[G[h.g].T[h.tri].m];
      if (m.type) continue;
      V al(m.col[0], m.col[1], m.col[2]);
      k.a += al * h.E2.a * (1 / PI);
      k.b += al * h.E2.b * (1 / PI);
    }
    amb.d[i].a = e.a + k.a * (4 * PI / nr);
    amb.d[i].b = e.b + k.b * (4 * PI / nr);
  }
}
static V lire_amb(V p) {
  if (!amb.nx) return V(0);
  f x = min(max((p.x - amb.o.x) / amb.s.x, 0.f), amb.nx - 1.001f), y = min(max((p.y - amb.o.y) / amb.s.y, 0.f), amb.ny - 1.001f),
    z = min(max((p.z - amb.o.z) / amb.s.z, 0.f), amb.nz - 1.001f);
  int X = x, Y = y, Z = z;
  x -= X;
  y -= Y;
  z -= Z;
  V o;
  for (int c = 0; c < 8; c++) {
    f k = ((c & 1) ? x : 1 - x) * ((c & 2) ? y : 1 - y) * ((c & 4) ? z : 1 - z);
    o += melE(amb.d[((size_t)(Z + (c >> 2)) * amb.ny + Y + ((c >> 1) & 1)) * amb.nx + X + (c & 1)]) * k;
  }
  return o;
}

// ---------- vapeur : bruit 3D raccordable + champs simulés
static vector<uint8_t> b3, b3w;
static const int N3 = 128;
static inline f bruit3v(const vector<uint8_t>& b3, V p) {
  p = p * (f)N3;
  f x = p.x - floorf(p.x / N3) * N3, y = p.y - floorf(p.y / N3) * N3, z = p.z - floorf(p.z / N3) * N3;
  int X = x, Y = y, Z = z;
  x -= X;
  y -= Y;
  z -= Z;
  X &= N3 - 1;
  Y &= N3 - 1;
  Z &= N3 - 1;
  int X1 = (X + 1) & (N3 - 1), Y1 = (Y + 1) & (N3 - 1), Z1 = (Z + 1) & (N3 - 1);
  auto g = [&](int a, int b, int c) { return (f)b3[((size_t)c * N3 + b) * N3 + a]; };
  return (((g(X, Y, Z) * (1 - x) + g(X1, Y, Z) * x) * (1 - y) + (g(X, Y1, Z) * (1 - x) + g(X1, Y1, Z) * x) * y) * (1 - z) +
          ((g(X, Y, Z1) * (1 - x) + g(X1, Y, Z1) * x) * (1 - y) + (g(X, Y1, Z1) * (1 - x) + g(X1, Y1, Z1) * x) * y) * z) *
         (1 / 255.f);
}
static inline f bruit3(V p) { return bruit3v(b3, p); }
static inline f boules3(V p) { return bruit3v(b3w, p); }
struct Jet {
  V p, d;
  f r0, ouv, lon, dens, vit, t0;
};
static vector<Jet> jets;
static struct {
  f fond, haut, zh, nappe, tps;
  V vent;
  f colle;
} brume = {0, 0, 0, 0, 0, V(0), 0};
// Fumée simulée : densité fine + coordonnées transportées (détail) + volumes de lumière
struct Champ {
  int nx = 0, ny, nz, cx, cy, cz, lx, ly, lz;
  V o;
  f h;
  vector<uint8_t> d, occ, d2;
  vector<int16_t> w;
  vector<f> ts;
  vector<V> li;
  f sig = 1.6f, amp = 0.9f, fr = 0.35f, seuil = 0.30f, alb = 0.97f;
  bool on = false;
  bool charger(const char* n) {
    FILE* F = fopen(n, "rb");
    if (!F) {
      fprintf(stderr, "pas de %s\n", n);
      on = false;
      return false;
    }
    int e[3];
    f q[4];
    if (fread(e, 4, 3, F) != 3 || fread(q, 4, 4, F) != 4) return false;
    nx = e[0];
    ny = e[1];
    nz = e[2];
    o = V(q[0], q[1], q[2]);
    h = q[3];
    d.resize((size_t)nx * ny * nz);
    if (fread(d.data(), 1, d.size(), F) != d.size()) return false;
    cx = nx / 2;
    cy = ny / 2;
    cz = nz / 2;
    w.resize((size_t)cx * cy * cz * 4);
    if (fread(w.data(), 2, w.size(), F) != w.size()) return false;
    fclose(F);
    on = true;
    {
      vector<uint8_t> t((size_t)cx * cy * cz);
      d2.resize(t.size());
#pragma omp parallel for
      for (int k = 0; k < cz; k++)
        for (int j = 0; j < cy; j++)
          for (int i = 0; i < cx; i++) {
            int v = 4;
            for (int e = 0; e < 8; e++) v += d[((size_t)(2 * k + (e >> 2)) * ny + 2 * j + ((e >> 1) & 1)) * nx + 2 * i + (e & 1)];
            t[((size_t)k * cy + j) * cx + i] = v >> 3;
          }
#pragma omp parallel for
      for (int k = 0; k < cz; k++)
        for (int j = 0; j < cy; j++)
          for (int i = 0; i < cx; i++) {
            if (!i || !j || !k || i == cx - 1 || j == cy - 1 || k == cz - 1) {
              d2[((size_t)k * cy + j) * cx + i] = 0;
              continue;
            }
            const uint8_t* q = &t[((size_t)k * cy + j) * cx + i];
            long a = cx, b = (long)cx * cy;
            int v = 4 * q[0] + 2 * (q[1] + q[-1] + q[a] + q[-a] + q[b] + q[-b]) +
                    (q[1 + a] + q[1 - a] + q[-1 + a] + q[-1 - a] + q[1 + b] + q[1 - b] + q[-1 + b] + q[-1 - b] + q[a + b] + q[a - b] +
                     q[-a + b] + q[-a - b]);
            d2[((size_t)k * cy + j) * cx + i] = (v + 14) / 28;
          }
    }
    int bx = nx / 8, by = ny / 8, bz = nz / 8;
    vector<uint8_t> m((size_t)bx * by * bz, 0);
#pragma omp parallel for
    for (int k = 0; k < bz; k++)
      for (int j = 0; j < by; j++)
        for (int i = 0; i < bx; i++) {
          uint8_t v = 0;
          for (int c = 0; c < 8; c++)
            for (int b = 0; b < 8; b++)
              for (int a = 0; a < 8; a++) v = max(v, d[((size_t)(k * 8 + c) * ny + j * 8 + b) * nx + i * 8 + a]);
          m[((size_t)k * by + j) * bx + i] = v;
        }
    occ.assign(m.size(), 0);
#pragma omp parallel for
    for (int k = 0; k < bz; k++)
      for (int j = 0; j < by; j++)
        for (int i = 0; i < bx; i++) {
          uint8_t v = 0;
          for (int c = max(0, k - 1); c <= min(bz - 1, k + 1); c++)
            for (int b = max(0, j - 1); b <= min(by - 1, j + 1); b++)
              for (int a = max(0, i - 1); a <= min(bx - 1, i + 1); a++) v = max(v, m[((size_t)c * by + b) * bx + a]);
          occ[((size_t)k * by + j) * bx + i] = v > 3;
        }
    return true;
  }
  bool vide(V g) const {
    int i = (int)g.x >> 3, j = (int)g.y >> 3, k = (int)g.z >> 3;
    return !occ[((size_t)k * (ny / 8) + j) * (nx / 8) + i];
  }
  bool dans(V g) const { return g.x >= 0.5f && g.y >= 0.5f && g.z >= 0.5f && g.x < nx - 1.5f && g.y < ny - 1.5f && g.z < nz - 1.5f; }
  f brut(V g) const {
    g = g - V(0.5f);
    int X = g.x, Y = g.y, Z = g.z;
    f x = g.x - X, y = g.y - Y, z = g.z - Z;
    const uint8_t* q = &d[((size_t)Z * ny + Y) * nx + X];
    size_t a = nx, b = (size_t)nx * ny;
    return (((q[0] * (1 - x) + q[1] * x) * (1 - y) + (q[a] * (1 - x) + q[a + 1] * x) * y) * (1 - z) +
            ((q[b] * (1 - x) + q[b + 1] * x) * (1 - y) + (q[a + b] * (1 - x) + q[a + b + 1] * x) * y) * z) *
           (1 / 255.f);
  }
  V coord(V g, f* T) const {
    f x = min(max(g.x * 0.5f - 0.5f, 0.f), cx - 1.001f), y = min(max(g.y * 0.5f - 0.5f, 0.f), cy - 1.001f),
      z = min(max(g.z * 0.5f - 0.5f, 0.f), cz - 1.001f);
    int X = x, Y = y, Z = z;
    x -= X;
    y -= Y;
    z -= Z;
    f o4[4] = {0, 0, 0, 0};
    for (int c = 0; c < 8; c++) {
      f k = ((c & 1) ? x : 1 - x) * ((c & 2) ? y : 1 - y) * ((c & 4) ? z : 1 - z);
      const int16_t* q = &w[(((size_t)(Z + (c >> 2)) * cy + Y + ((c >> 1) & 1)) * cx + X + (c & 1)) * 4];
      for (int e = 0; e < 4; e++) o4[e] += q[e] * k;
    }
    if (T) *T = o4[3] / 32000;
    return V(o4[0], o4[1], o4[2]) * (1 / 256.f);
  }
  f doux(V g) const {
    f x = min(max(g.x * 0.5f - 0.5f, 0.f), cx - 1.001f), y = min(max(g.y * 0.5f - 0.5f, 0.f), cy - 1.001f),
      z = min(max(g.z * 0.5f - 0.5f, 0.f), cz - 1.001f);
    int X = x, Y = y, Z = z;
    x -= X;
    y -= Y;
    z -= Z;
    const uint8_t* q = &d2[((size_t)Z * cy + Y) * cx + X];
    size_t a = cx, b = (size_t)cx * cy;
    return (((q[0] * (1 - x) + q[1] * x) * (1 - y) + (q[a] * (1 - x) + q[a + 1] * x) * y) * (1 - z) +
            ((q[b] * (1 - x) + q[b + 1] * x) * (1 - y) + (q[a + b] * (1 - x) + q[a + b + 1] * x) * y) * z) *
           (1 / 255.f);
  }
  // la surface de la fumée est bosselée : boules de plusieurs tailles posées sur la forme simulée
  f dense(V p, V g, int oct, f* T = nullptr, f* creux = nullptr) const {
    f b = doux(g);
    if (b < 0.015f) return 0;
    V q = (p + coord(g, T)) * fr;
    f n = boules3(q) * 0.56f, tot = 0.56f;
    if (oct > 1) {
      n += boules3(q * 2.63f + V(0.37f, 0.11f, 0.83f)) * 0.27f;
      tot += 0.27f;
    }
    if (oct > 2) {
      n += boules3(q * 6.9f + V(0.71f, 0.53f, 0.19f)) * 0.17f;
      tot += 0.17f;
    }
    n /= tot;
    if (creux) *creux = n;
    f e = b + (n - 0.5f) * amp * (1.15f - b);
    f c = sm(seuil, seuil + 0.16f, e);
    f fin = brut(g);
    return sig * (c * (0.55f + 0.45f * b) + (1 - c) * 0.10f * sm(0.03f, 0.5f, fin) * sm(0.35f, 0.8f, n));
  }
  f lum_ts(V g) const {
    f x = min(max(g.x / 2 - 0.5f, 0.f), lx - 1.001f), y = min(max(g.y / 2 - 0.5f, 0.f), ly - 1.001f),
      z = min(max(g.z / 2 - 0.5f, 0.f), lz - 1.001f);
    int X = x, Y = y, Z = z;
    x -= X;
    y -= Y;
    z -= Z;
    const f* q = &ts[((size_t)Z * ly + Y) * lx + X];
    size_t a = lx, b = (size_t)lx * ly;
    return ((q[0] * (1 - x) + q[1] * x) * (1 - y) + (q[a] * (1 - x) + q[a + 1] * x) * y) * (1 - z) +
           ((q[b] * (1 - x) + q[b + 1] * x) * (1 - y) + (q[a + b] * (1 - x) + q[a + b + 1] * x) * y) * z;
  }
  V lum_li(V g) const {
    int qx = lx / 2, qy = ly / 2, qz = lz / 2;
    f x = min(max(g.x / 4 - 0.5f, 0.f), qx - 1.001f), y = min(max(g.y / 4 - 0.5f, 0.f), qy - 1.001f),
      z = min(max(g.z / 4 - 0.5f, 0.f), qz - 1.001f);
    int X = x, Y = y, Z = z;
    x -= X;
    y -= Y;
    z -= Z;
    V r;
    for (int c = 0; c < 8; c++)
      r += li[((size_t)(Z + (c >> 2)) * qy + Y + ((c >> 1) & 1)) * qx + X + (c & 1)] *
           (((c & 1) ? x : 1 - x) * ((c & 2) ? y : 1 - y) * ((c & 4) ? z : 1 - z));
    return r;
  }
  f tau(V p, V l, f dist, f pas) const {
    f t = 0;
    for (f s = pas * 0.5f; s < dist; s += pas) {
      V g = (p + l * s - o) / h;
      if (!dans(g)) {
        if (s > pas * 3) break;
        continue;
      }
      if (vide(g)) continue;
      f b = brut(g);
      t += sig * sm(seuil * 0.55f, seuil + 0.45f, b * 1.05f + 0.02f) * (0.35f + 0.65f * b) * pas;
      if (t > 14) break;
    }
    return t;
  }
  void eclairer();
};
static vector<Champ> champs;
static f densite(V p) {  // vapeur du silo : brume de fond, nappes, jets
  f s = brume.fond;
  if (brume.haut > 0) s += brume.haut * sm(brume.zh, brume.zh + 14, p.z);
  if (brume.nappe > 0) {
    V q = p * 0.045f + brume.vent * brume.tps;
    f a = bruit3(q), b = bruit3(q * 2.7f + V(0.3f, 0.7f, brume.tps * 0.02f));
    f n = a * 0.68f + b * 0.32f;
    s += brume.nappe * lin(n, 0.50f, 0.78f);
  }
  if (brume.colle > 0) {
    f r = sqrtf(p.x * p.x + p.y * p.y);
    f e = r - (p.z > -17.8f ? 2.62f : 1.85f);
    if (e > 0 && e < 1.6f) {
      V q(atan2f(p.y, p.x) * 0.55f, e * 0.10f, p.z * 0.035f + brume.tps * 0.10f);
      f n = bruit3(q) * 0.62f + bruit3(q * V(2, 3, 3.1f)) * 0.38f;
      s += brume.colle * lin(n, 0.52f, 0.80f) * expf(-e * 2.4f);
    }
  }
  for (auto& j : jets) {
    V d = p - j.p;
    f x = dot(d, j.d);
    if (x < 0 || x > j.lon) continue;
    f age = brume.tps - j.t0;
    if (age <= 0) continue;
    f front = j.vit * age / (1 + 0.10f * j.vit * age / j.lon);
    f r = len(d - j.d * x), R = j.r0 + x * j.ouv;
    if (r > R * 1.7f || x > front * 1.15f) continue;
    V q = (p - j.d * (j.vit * brume.tps * 0.55f)) * (0.16f / max(0.35f, R));
    f n = bruit3(q) * 0.6f + bruit3(q * 2.3f) * 0.28f + bruit3(q * 5.1f) * 0.12f;
    f e = r / R + (0.5f - n) * 1.7f;
    s += j.dens * (1 - sm(0.25f, 1.0f, e)) * (j.r0 / R) * (1 - sm(0.55f, 1.f, x / j.lon)) * (1 - sm(0.8f, 1.15f, x / max(front, 0.01f)));
  }
  return s;
}
// ---------- flammes des neuf moteurs, en volume
static struct {
  f z = -1e9f, lon = 0, force = 0, tps = 0;
  V p;
} feu;
static bool feudoux = false;  // flamme en altitude : elle s'éteint peu à peu au lieu de s'arrêter
static inline f feu_lire(V p, V& em, f& k) {
  em = V(0);
  k = 0;
  f q = feu.z - p.z;
  if (feu.force <= 0 || q < -0.05f || q > feu.lon) return 0;
  f x = p.x - feu.p.x, y = p.y - feu.p.y, r = sqrtf(x * x + y * y);
  f u = q / feu.lon;
  f R = 1.72f + 1.15f * sm(0, 0.35f, u) - 0.9f * sm(0.55f, 1.f, u);
  if (r > R * 1.6f) return 0;
  V a(x * 0.11f, y * 0.11f, (p.z + 150.f * feu.tps) * 0.030f);
  f n = bruit3(a) * 0.55f + bruit3(a * V(2.3f, 2.3f, 2.1f) + V(0.3f)) * 0.30f + bruit3(a * 4.9f) * 0.15f;
  f bord = r / R + (0.5f - n) * (0.35f + (feudoux ? 2.6f : 1.7f) * u) + (feudoux ? 0.55f * sm(0.45f, 1.f, u) : 0.f);
  f c = 1 - sm(0.45f, 1.02f, bord);
  if (c <= 0) return 0;
  if (q < 2.6f) {
    f m = 1e9f;
    for (int i = 0; i < 9; i++) {
      f A = i * PI / 4 + PI / 8, ex = i == 8 ? 0 : 1.27f * cosf(A), ey = i == 8 ? 0 : 1.27f * sinf(A);
      f e = (x - ex) * (x - ex) + (y - ey) * (y - ey);
      m = min(m, e);
    }
    m = sqrtf(m);
    f j = 1 - sm(0.30f + 0.18f * q, 0.46f + 0.30f * q, m);
    c *= j + (1 - j) * sm(0.9f, 2.6f, q);
  }
  f chaud = c * (1 - 0.62f * u);
  f I = feu.force * chaud * (0.55f + 0.45f * sm(0.2f, 1.6f, q)) * powf(1 - u, 0.35f) * (1 - 0.93f * sm(0.42f, 0.97f, u));
  em = V(1.0f, 0.30f + 0.36f * chaud, 0.045f + 0.20f * chaud * chaud) * I;
  k = 0.16f * c * (1 - sm(0.6f, 1.f, u));
  if (feudoux) {
    f v = max(0.f, u - 0.14f) / 0.86f, ch = expf(-7.6f * powf(v, 1.5f));
    I = feu.force * chaud * (0.55f + 0.45f * sm(0.2f, 1.6f, q)) * ch;
    f t = chaud * (0.35f + 0.65f * sqrtf(sqrtf(ch)));
    em = V(1.0f, 0.27f + 0.39f * t, 0.035f + 0.21f * t * t) * I;
    k = 0.16f * c * sqrtf(ch);
  }
  return c;
}
static inline f hg(f c, f g) {
  f g2 = g * g, q = 1 + g2 - 2 * g * c;
  return (1 - g2) / (4 * PI * q * sqrtf(q));
}
static void brumer(V o, V d, f tmax, f temps, int n, Rng& R, V& Li, f& Tr) {
  Li = V(0);
  Tr = 1;
  f far = min(tmax, 95.f);
  f pw = 1.5f;
  f u0 = R();
  f prev = 0;
  for (int i = 0; i < n; i++) {
    f t1 = far * powf((i + 1.f) / n, pw), dt = t1 - prev, t = prev + dt * u0;
    prev = t1;
    V p = o + d * t;
    f s = densite(p);
    if (s < 1e-6f) continue;
    V L = lire_amb(p) * (0.85f / (4 * PI));
    if (lum(soleil.E) > 0 && !cache(p, soleil.dir, 1e5f, temps))
      L += soleil.E * (0.55f * hg(dot(d, soleil.dir), 0.62f) + 0.45f * hg(dot(d, soleil.dir), 0.05f));
    if (trou.x1 > trou.x0) {
      V q(trou.x0 + (trou.x1 - trou.x0) * R(), trou.y0 + (trou.y1 - trou.y0) * R(), trou.z);
      V l = q - p;
      f d2 = dot(l, l), dd = sqrtf(d2);
      l = l / dd;
      if (l.z > 0 && !cache(p, l, dd * 0.999f, temps))
        L += trou.L * ((trou.x1 - trou.x0) * (trou.y1 - trou.y0) * l.z / max(d2, 2.f) * (0.6f * hg(dot(d, l), 0.45f) + 0.4f / (4 * PI)));
    }
    for (auto& g : gyros) {
      V q = mix(g.p0, g.p1, temps), l = q - p;
      f d2 = dot(l, l);
      if (d2 > 1600) continue;
      f dd = sqrtf(d2);
      l = l / dd;
      f k = cone(g, norm(mix(g.a0, g.a1, temps)), -l);
      if (k <= 0) continue;
      if (dd > 0.35f && cache(p, l, dd - 0.30f, temps)) continue;
      L += g.I * (k / max(d2, 0.10f) * (0.7f * hg(dot(d, l), 0.6f) + 0.3f / (4 * PI)));
    }
    for (auto& F : flammes) {
      V q = mix(F.a, F.b, R()), l = q - p;
      f d2 = dot(l, l), dd = sqrtf(d2);
      l = l / dd;
      if (cache(p, l, max(0.f, dd - F.r * 1.2f), temps)) continue;
      L += F.I * (hg(dot(d, l), 0.45f) / max(d2, F.r * F.r));
    }
    f a = expf(-s * dt);
    Li += L * (Tr * (1 - a) * 0.98f);
    Tr *= a;
    if (Tr < 0.004f) break;
  }
}

static f phase2(f c, f k) { return 0.62f * hg(c, 0.72f * k) + 0.38f * hg(c, -0.18f * k); }
void Champ::eclairer() {
  lx = nx / 2;
  ly = ny / 2;
  lz = nz / 2;
  ts.assign((size_t)lx * ly * lz, 0);
  V sd = soleil.dir;
  if (lum(soleil.E) > 0) {
#pragma omp parallel for schedule(dynamic, 2)
    for (int k = 0; k < lz; k++)
      for (int j = 0; j < ly; j++)
        for (int i = 0; i < lx; i++) {
          V g((i + .5f) * 2, (j + .5f) * 2, (k + .5f) * 2);
          if (vide(g)) {
            ts[((size_t)k * ly + j) * lx + i] = 0;
            continue;
          }
          V p = o + g * h;
          f t = tau(p + sd * (h * 3.5f), sd, 60, h * 2.2f);
          if (cache(p, sd, 200)) t += 12;
          ts[((size_t)k * ly + j) * lx + i] = t;
        }
  }
  int qx = lx / 2, qy = ly / 2, qz = lz / 2;
  li.assign((size_t)qx * qy * qz, V(0));
  V dirs[7] = {V(0, 0, 1),
               norm(V(1, 0, 0.55f)),
               norm(V(-0.5f, 0.87f, 0.55f)),
               norm(V(-0.5f, -0.87f, 0.55f)),
               norm(V(0.5f, 0.87f, 0.05f)),
               norm(V(0.5f, -0.87f, 0.05f)),
               V(-1, 0, 0.05f)},
    cd[7];
  for (int e = 0; e < 7; e++) {
    V s;
    for (int q = 0; q < 64; q++) {
      Rng R{hach(q * 77 + e)};
      s += ciel(norm(dirs[e] + V(R() - .5f, R() - .5f, R() * .5f) * 0.9f));
    }
    cd[e] = s / 64;
  }
#pragma omp parallel for schedule(dynamic, 1)
  for (int k = 0; k < qz; k++)
    for (int j = 0; j < qy; j++)
      for (int i = 0; i < qx; i++) {
        V g((i + .5f) * 4, (j + .5f) * 4, (k + .5f) * 4);
        if (vide(g)) continue;
        V p = o + g * h, L;
        for (int e = 0; e < 7; e++) {
          f t = tau(p + dirs[e] * (h * 1.5f), dirs[e], 26, h * 5);
          L += cd[e] * (expf(-t * 0.55f) * (e ? 0.125f : 0.25f));
        }
        L += V(0.26f, 0.235f, 0.205f) * 0.5f * lum(cd[0]) * expf(-max(0.f, p.z) * 0.12f);
        for (auto& F : flammes)
          for (int e = 0; e < 3; e++) {
            V q = mix(F.a, F.b, (e + 0.5f) / 3), l = q - p;
            f d2 = dot(l, l), d = sqrtf(d2);
            l = l / d;
            if (d > F.r && cache(p, l, d - F.r, 0)) continue;
            f t = tau(p, l, max(0.f, d - F.r), h * 5);
            L += F.I * ((0.55f * expf(-t * 0.55f) + 0.45f * expf(-t * 0.16f)) / (3 * max(d2, F.r * F.r * 1.5f)) / (4 * PI));
          }
        li[((size_t)k * qy + j) * qx + i] = L;
      }
}
// marche dans la fumée et le feu : lumière ajoutée, transmission, profondeur moyenne
static void fumer(V o, V d, f tmax, Rng& R, V& Li, f& Tr, f qual) {
  Li = V(0);
  Tr = 1;
  f t0 = 1e9f, t1 = -1e9f;
  auto bte = [&](V a, V b) {
    f u = 0, v = tmax;
    for (int c = 0; c < 3; c++) {
      f q = fabsf(d[c]) < 1e-8f ? 1e-8f : d[c];
      f x = (a[c] - o[c]) / q, y = (b[c] - o[c]) / q;
      if (x > y) swap(x, y);
      u = max(u, x);
      v = min(v, y);
    }
    if (v > u) {
      t0 = min(t0, u);
      t1 = max(t1, v);
    }
  };
  f pas = 1e9f;
  for (auto& c : champs)
    if (c.on) {
      bte(c.o, c.o + V(c.nx, c.ny, c.nz) * c.h);
      pas = min(pas, c.h);
    }
  if (feu.force > 0) {
    bte(V(feu.p.x - 5, feu.p.y - 5, feu.z - feu.lon), V(feu.p.x + 5, feu.p.y + 5, feu.z));
    pas = min(pas, 0.4f);
  }
  if (t1 <= t0) return;
  f cs = dot(d, soleil.dir);
  f ph0 = phase2(cs, 1), ph1 = phase2(cs, 0.5f), ph2 = phase2(cs, 0.2f);
  f t = t0 + R() * pas;
  int garde = 0;
  while (t < t1 && garde++ < 900) {
    V p = o + d * t;
    f dt = pas * qual * (1 + t * 0.004f);
    f s = 0;
    V J;
    bool plein = false;
    for (auto& c : champs) {
      if (!c.on) continue;
      V g = (p - c.o) / c.h;
      if (!c.dans(g) || c.vide(g)) continue;
      plein = true;
      f cr = 0.5f;
      f k = c.dense(p, g, t < 45 ? 3 : 2, nullptr, &cr);
      if (k <= 0.002f) continue;
      f cav = 0.42f + 0.95f * sm(0.18f, 0.80f, cr);
      V L;
      if (lum(soleil.E) > 0) {
        f ta = c.lum_ts(g);
        f tl = 0;
        {
          f ea = 0;
          for (f e : {1.0f, 3.2f, 7.0f}) {
            V p2 = p + soleil.dir * (c.h * e);
            V g2 = (p2 - c.o) / c.h;
            if (c.dans(g2)) tl += c.dense(p2, g2, 3) * c.h * (e - ea) * 1.1f;
            ea = e;
          }
        }
        ta += tl;
        L += soleil.E * (ph0 * expf(-ta) + 0.62f * ph1 * expf(-ta * 0.42f) + 0.38f * ph2 * expf(-ta * 0.15f));
      }
      L += c.lum_li(g) * cav;
      for (auto& y : gyros) {
        V l = y.p0 - p;
        f d2 = dot(l, l);
        if (d2 > 900) continue;
        f dd = sqrtf(d2);
        l = l / dd;
        f q = cone(y, y.a0, -l);
        if (q <= 0) continue;
        f ta = c.tau(p, l, dd, max(c.h * 2, dd / 9));
        L += y.I * (q / max(d2, 0.10f) * expf(-ta * 0.6f) * (0.6f * hg(dot(d, l), 0.5f) + 0.4f / (4 * PI)));
      }
      J += L * (k * c.alb);
      s += k;
    }
    V em;
    f kf;
    if (feu.force > 0 && feu_lire(p, em, kf) > 0) {
      J += em;
      s += kf;
      plein = true;
      dt = min(dt, 0.28f);
    }
    if (!plein) {
      t += pas * (champs.empty() || !champs[0].on ? 1.f : 3.f);
      continue;
    }
    if (s > 0.0001f) {
      f a = expf(-s * dt);
      Li += J * (Tr * (1 - a) / s);
      Tr *= a;
      if (Tr < 0.004f) {
        Tr = 0;
        break;
      }
    }
    t += dt;
  }
}

// ---------- lecture de la scène
struct Lec {
  FILE* F;
  int i() {
    int a = 0;
    if (fread(&a, 4, 1, F) != 1) {
      fprintf(stderr, "fichier court\n");
      exit(1);
    }
    return a;
  }
  f r() {
    f a = 0;
    if (fread(&a, 4, 1, F) != 1) exit(1);
    return a;
  }
  void b(void* p, size_t n) {
    if (n && fread(p, 1, n, F) != n) {
      fprintf(stderr, "fichier court\n");
      exit(1);
    }
  }
  V v() {
    V a;
    a.x = r();
    a.y = r();
    a.z = r();
    return a;
  }
};
static void decouper(Groupe& g) {  // triangles trop longs coupés en deux, pour une lumière fixe précise
  for (size_t k = 0; k < g.T.size();) {
    Tri t = g.T[k];
    f best = 0;
    int e = 0;
    for (int i = 0; i < 3; i++) {
      f l = len(g.P[t.v[i]] - g.P[t.v[(i + 1) % 3]]);
      if (l > best) {
        best = l;
        e = i;
      }
    }
    f ar = len(cross(g.P[t.v[1]] - g.P[t.v[0]], g.P[t.v[2]] - g.P[t.v[0]]));
    V mi = (g.P[t.v[0]] + g.P[t.v[1]] + g.P[t.v[2]]) / 3;
    f rr = sqrtf(mi.x * mi.x + mi.y * mi.y);
    f lim = rr < 24 ? Lmax : rr > 60 ? 1e9f : Lmax * (1 + (rr - 24) * 0.25f);
    if (best <= lim || (ar / best < 0.012f && best < 1.3f)) {
      k++;
      continue;
    }
    int a = t.v[e], b = t.v[(e + 1) % 3], c = t.v[(e + 2) % 3], m = g.P.size();
    g.P.push_back((g.P[a] + g.P[b]) * 0.5f);
    g.N.push_back(norm(g.N[a] + g.N[b]));
    g.O.push_back((g.O[a] + g.O[b]) * 0.5f);
    g.U.push_back((g.U[a * 2] + g.U[b * 2]) * 0.5f);
    g.U.push_back((g.U[a * 2 + 1] + g.U[b * 2 + 1]) * 0.5f);
    Tri x = t, y = t;
    x.v[0] = a;
    x.v[1] = m;
    x.v[2] = c;
    y.v[0] = m;
    y.v[1] = b;
    y.v[2] = c;
    g.T[k] = x;
    g.T.push_back(y);
  }
}
static void charger(const char* nom) {
  Lec L{fopen(nom, "rb")};
  if (!L.F) {
    perror(nom);
    exit(1);
  }
  if (L.i() != 0x48474732) exit(2);
  int n = L.i();
  for (int i = 0; i < n; i++) {
    int w = L.i(), h = L.i(), c = L.i(), rep = L.i();
    vector<uint16_t> d((size_t)w * h * c);
    L.b(d.data(), d.size() * 2);
    tex.emplace_back();
    tex.back().rep = rep;
    tex.back().charger(w, h, c, d.data());
  }
  n = L.i();
  mats.resize(n);
  if (L.i() != (int)sizeof(Mat)) {
    fprintf(stderr, "taille Mat %zu\n", sizeof(Mat));
    exit(3);
  }
  L.b(mats.data(), n * sizeof(Mat));
  n = L.i();
  G.resize(n);
  for (auto& g : G) {
    char s[32];
    L.b(s, 32);
    g.nom = s;
    g.fixe = L.i();
    int nv = L.i(), nt = L.i();
    g.P.resize(nv);
    g.N.resize(nv);
    g.O.resize(nv);
    g.U.resize(nv * 2);
    g.T.resize(nt);
    L.b(g.P.data(), nv * 12);
    L.b(g.N.data(), nv * 12);
    L.b(g.O.data(), nv * 12);
    L.b(g.U.data(), nv * 8);
    L.b(g.T.data(), nt * sizeof(Tri));
    g.a = g.b = ident();
  }
  n = L.i();
  aires.resize(n);
  L.b(aires.data(), n * sizeof(Aire));
  env.w = L.i();
  env.h = L.i();
  env.d.resize((size_t)env.w * env.h * 3);
  L.b(env.d.data(), env.d.size() * 4);
  fclose(L.F);
}
static void construire() {
  S = rtcNewScene(dev);
  rtcSetSceneFlags(S, RTC_SCENE_FLAG_DYNAMIC);
  size_t nt = 0;
  for (size_t i = 0; i < G.size(); i++) {
    auto& g = G[i];
    decouper(g);
    nt += g.T.size();
    g.sc = rtcNewScene(dev);
    rtcSetSceneBuildQuality(g.sc, RTC_BUILD_QUALITY_HIGH);
    RTCGeometry q = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_TRIANGLE);
    f* p = (f*)rtcSetNewGeometryBuffer(q, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, 12, g.P.size());
    memcpy(p, g.P.data(), g.P.size() * 12);
    unsigned* t = (unsigned*)rtcSetNewGeometryBuffer(q, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, 12, g.T.size());
    for (size_t k = 0; k < g.T.size(); k++)
      for (int e = 0; e < 3; e++) t[k * 3 + e] = g.T[k].v[e];
    rtcCommitGeometry(q);
    rtcAttachGeometry(g.sc, q);
    rtcReleaseGeometry(q);
    rtcCommitScene(g.sc);
    g.inst = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_INSTANCE);
    rtcSetGeometryInstancedScene(g.inst, g.sc);
    rtcSetGeometryTimeStepCount(g.inst, 2);
    rtcAttachGeometryByID(S, g.inst, i);
  }
  fprintf(stderr, "%zu triangles\n", nt);
}
static void placer() {
  for (auto& g : G) {
    rtcSetGeometryTransform(g.inst, 0, RTC_FORMAT_FLOAT3X4_ROW_MAJOR, g.a.m);
    rtcSetGeometryTransform(g.inst, 1, RTC_FORMAT_FLOAT3X4_ROW_MAJOR, g.b.m);
    rtcCommitGeometry(g.inst);
  }
  rtcCommitScene(S);
}
static void sauver_cuisson(const char* n) {
  FILE* F = fopen(n, "wb");
  for (auto& g : G) {
    int a = g.cle.size(), b = g.E.size();
    fwrite(&a, 4, 1, F);
    fwrite(&b, 4, 1, F);
    fwrite(g.cle.data(), 4, a, F);
    fwrite(g.E.data(), 24, b, F);
  }
  int q[3] = {amb.nx, amb.ny, amb.nz};
  fwrite(q, 4, 3, F);
  fwrite(&amb.o, 12, 1, F);
  fwrite(&amb.s, 12, 1, F);
  fwrite(amb.d.data(), 24, amb.d.size(), F);
  fclose(F);
}
static bool lire_cuisson(const char* n) {
  FILE* F = fopen(n, "rb");
  if (!F) return false;
  Lec L{F};
  for (auto& g : G) {
    int a = L.i(), b = L.i();
    if (a != (int)g.P.size()) {
      fprintf(stderr, "cuisson perimee\n");
      fclose(F);
      return false;
    }
    g.cle.resize(a);
    g.E.resize(b);
    L.b(g.cle.data(), a * 4);
    L.b(g.E.data(), b * 24);
  }
  amb.nx = L.i();
  amb.ny = L.i();
  amb.nz = L.i();
  amb.o = L.v();
  amb.s = L.v();
  amb.d.resize((size_t)amb.nx * amb.ny * amb.nz);
  L.b(amb.d.data(), amb.d.size() * 24);
  fclose(F);
  return true;
}
static void boules_init() {
  b3w.resize((size_t)N3 * N3 * N3);
  auto w = [&](f x, f y, f z, int n, int s) {
    f X = x * n, Y = y * n, Z = z * n;
    int i = X, j = Y, k = Z;
    f m = 9;
    for (int c = -1; c <= 1; c++)
      for (int b = -1; b <= 1; b++)
        for (int a = -1; a <= 1; a++) {
          int I = i + a, J = j + b, K = k + c;
          uint32_t q = hach(((I + n) % n) * 73856093u ^ ((J + n) % n) * 19349663u ^ ((K + n) % n) * 83492791u ^ s * 2654435761u);
          f p1 = I + (q & 1023) / 1023.f - X, p2 = J + ((q >> 10) & 1023) / 1023.f - Y, p3 = K + ((q >> 20) & 1023) / 1023.f - Z;
          m = min(m, p1 * p1 + p2 * p2 + p3 * p3);
        }
    return 1 - min(1.f, m * 1.15f);
  };
#pragma omp parallel for
  for (int z = 0; z < N3; z++)
    for (int y = 0; y < N3; y++)
      for (int x = 0; x < N3; x++) {
        f u = (x + .5f) / N3, v = (y + .5f) / N3, t = (z + .5f) / N3;
        f a = 0.60f * w(u, v, t, 5, 1) + 0.27f * w(u, v, t, 11, 2) + 0.13f * w(u, v, t, 23, 3);
        b3w[((size_t)z * N3 + y) * N3 + x] = (uint8_t)(sat((a - 0.62f) * 1.55f + 0.5f) * 255);
      }
}
static void bruit_init() {
  boules_init();
  b3.resize((size_t)N3 * N3 * N3);
  vector<f> a((size_t)N3 * N3 * N3, 0);
  f amp = 1;
  for (int o = 0; o < 5; o++) {
    int n = 5 << o;
    vector<V> g((size_t)n * n * n);
    for (size_t i = 0; i < g.size(); i++) {
      Rng R{hach(i * 31 + o * 977 + 5)};
      f z = 2 * R() - 1, p = 2 * PI * R(), r = sqrtf(1 - z * z);
      g[i] = V(r * cosf(p), r * sinf(p), z);
    }
#pragma omp parallel for
    for (int z = 0; z < N3; z++)
      for (int y = 0; y < N3; y++)
        for (int x = 0; x < N3; x++) {
          f X = (f)x * n / N3, Y = (f)y * n / N3, Z = (f)z * n / N3;
          int i = X, j = Y, k = Z;
          f u = X - i, v = Y - j, w = Z - k;
          auto q = [](f t) { return t * t * t * (t * (t * 6 - 15) + 10); };
          f s = 0;
          for (int c = 0; c < 8; c++) {
            int a1 = c & 1, a2 = (c >> 1) & 1, a3 = c >> 2;
            V d(u - a1, v - a2, w - a3);
            s += dot(g[(((size_t)(k + a3) % n) * n + (j + a2) % n) * n + (i + a1) % n], d) * (a1 ? q(u) : 1 - q(u)) *
                 (a2 ? q(v) : 1 - q(v)) * (a3 ? q(w) : 1 - q(w));
          }
          a[((size_t)z * N3 + y) * N3 + x] += amp * s;
        }
    amp *= 0.52f;
  }
  double m = 0, e = 0;
  for (f x : a) m += x;
  m /= a.size();
  for (f x : a) e += (x - m) * (x - m);
  e = sqrt(e / a.size());
  for (size_t i = 0; i < a.size(); i++) b3[i] = (uint8_t)(sat((a[i] - m) / e * 0.17f + 0.5f) * 255);
}

static f qualf = 1.1f;
static int sppf = 1;
static bool netf = false, demif = false;
static inline f jt0(size_t i, int e, uint32_t g) { return (hach(i * 7u + e * 131u + g * 977u) & 0xffff) / 65535.f; }
static void rendre(const char* sortie, int spp, int pasb, int nb, bool debruit, uint32_t graine) {
  size_t n = (size_t)W * H;
  vector<V> C(n), A(n), N(n);
  vector<f> Z(n), K(n, 1.f);
  fond_on = fondim.size() == n;
  pix = 2 * cam0.ty / H;
  double t0 = omp_get_wtime();
  auto rayon = [&](f x, f y, f temps, Rng& R, V& o, V& d) {
    V p = mix(cam0.p, cam1.p, temps), r = mix(cam0.r, cam1.r, temps), u = mix(cam0.u, cam1.u, temps), a = mix(cam0.d, cam1.d, temps);
    f X = (2 * x / W - 1) * cam0.tx, Y = (1 - 2 * y / H) * cam0.ty;
    d = norm(a + r * X + u * Y);
    o = p;
    if (cam0.ouv > 0) {
      f fo = cam0.foc * (1 - temps) + cam1.foc * temps;
      V pt = p + (a + r * X + u * Y) * fo;
      f q = sqrtf(R()) * cam0.ouv, s = 2 * PI * R();
      o = p + r * (q * cosf(s)) + u * (q * sinf(s));
      d = norm(pt - o);
    }
  };
#pragma omp parallel for schedule(dynamic, 1) collapse(2)
  for (int by = 0; by < (H + 15) / 16; by++)
    for (int bx = 0; bx < (W + 15) / 16; bx++)
      for (int y = by * 16; y < min(H, by * 16 + 16); y++)
        for (int x = bx * 16; x < min(W, bx * 16 + 16); x++) {
          size_t i = (size_t)y * W + x;
          Rng R{hach(i * 1973u + graine * 9277u)};
          V c, a, nn;
          f z = 0, zm = 1e9f;
          int touche = 0;
          f j0 = R(), j1 = R(), j2 = R();
          for (int s = 0; s < spp; s++) {
            f jx = j0 + s * 0.7548776662f, jy = j1 + s * 0.5698402910f, jt = j2 + s * 0.61803399f;
            jx -= floorf(jx);
            jy -= floorf(jy);
            jt -= floorf(jt);
            V o, d;
            rayon(x + jx, y + jy, jt, R, o, d);
            f p = 0;
            V al(0), no(0);
            V q = voir(o, d, jt, R, &p, &al, &no);
            f m = max(q.x, max(q.y, q.z));
            if (!(m >= 0)) q = V(0);
            else if (m > 400) q = q * (400 / m);
            c += q;
            a += al;
            nn += no;
            z += min(p, 1e4f);
            zm = min(zm, p);
            touche += p < 9e5f;
          }
          K[i] = (f)touche / spp;
          C[i] = c / spp;
          A[i] = a / spp;
          N[i] = nn / spp;
          Z[i] = z / spp;
        }
  double t1 = omp_get_wtime();
  if (debruit) {
    static OIDNDevice od = nullptr;
    static OIDNFilter fl = nullptr;
    static size_t taille = 0;
    static vector<V> O;
    if (!od) {
      od = oidnNewDevice(OIDN_DEVICE_TYPE_CPU);
      oidnSetDeviceInt(od, "numThreads", omp_get_max_threads());
      oidnCommitDevice(od);
    }
    if (!fl || taille != n) {
      fl = oidnNewFilter(od, "RT");
      taille = n;
    }
    O.resize(n);
    oidnSetSharedFilterImage(fl, "color", C.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0);
    oidnSetSharedFilterImage(fl, "albedo", A.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0);
    oidnSetSharedFilterImage(fl, "normal", N.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0);
    oidnSetSharedFilterImage(fl, "output", O.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0);
    oidnSetFilterBool(fl, "hdr", true);
    oidnSetFilterInt(fl, "quality", OIDN_QUALITY_BALANCED);
    oidnCommitFilter(fl);
    oidnExecuteFilter(fl);
    const char* e;
    if (oidnGetDeviceError(od, &e) != OIDN_ERROR_NONE) fprintf(stderr, "oidn: %s\n", e);
    C = O;
  }
  if (fond_on) {
#pragma omp parallel for
    for (size_t i = 0; i < n; i++) C[i] = C[i] + fondim[i] * (1 - K[i]);
  }
  bool fum = feu.force > 0;
  for (auto& c : champs)
    if (c.on) {
      c.eclairer();
      fum = true;
    }
  double t15 = omp_get_wtime();
  if (fum && demif) {  // la fumée est calculée un point sur quatre puis agrandie en respectant les contours
    int w = (W + 1) / 2, h = (H + 1) / 2;
    size_t m = (size_t)w * h;
    vector<V> L(m), Q(m), O(m), P(m);
    vector<f> D(m);
#pragma omp parallel for schedule(dynamic, 1) collapse(2)
    for (int by = 0; by < (h + 15) / 16; by++)
      for (int bx = 0; bx < (w + 15) / 16; bx++)
        for (int y = by * 16; y < min(h, by * 16 + 16); y++)
          for (int x = bx * 16; x < min(w, bx * 16 + 16); x++) {
            size_t i = (size_t)y * w + x;
            Rng R{hach(i * 3571u + graine * 7331u + 3)};
            int sx = min(W - 1, 2 * x + (R() < .5f)), sy = min(H - 1, 2 * y + (R() < .5f));
            D[i] = Z[(size_t)sy * W + sx];
            f j0 = (hach(i * 7u + graine * 977u) & 0xffff) / 65535.f;
            V Ls;
            f Ts = 0;
            for (int e = 0; e < sppf; e++) {
              V l, o, d;
              f t, tq = j0 + e * 0.61803399f;
              tq -= floorf(tq);
              rayon(sx + .5f, sy + .5f, tq, R, o, d);
              fumer(o, d, D[i], R, l, t, qualf);
              Ls += l;
              Ts += t;
            }
            L[i] = Ls / sppf;
            P[i] = V(Ts / sppf);
            Q[i] = V(1 - Ts / sppf);
          }
    static OIDNDevice od = nullptr;
    static OIDNFilter fl = nullptr;
    if (!od) {
      od = oidnNewDevice(OIDN_DEVICE_TYPE_CPU);
      oidnSetDeviceInt(od, "numThreads", omp_get_max_threads());
      oidnCommitDevice(od);
    }
    for (auto* I : {&L, &P}) {
      if (fl) oidnReleaseFilter(fl);
      fl = oidnNewFilter(od, "RT");
      oidnSetSharedFilterImage(fl, "color", I->data(), OIDN_FORMAT_FLOAT3, w, h, 0, 0, 0);
      oidnSetSharedFilterImage(fl, "albedo", Q.data(), OIDN_FORMAT_FLOAT3, w, h, 0, 0, 0);
      oidnSetSharedFilterImage(fl, "output", O.data(), OIDN_FORMAT_FLOAT3, w, h, 0, 0, 0);
      oidnSetFilterBool(fl, "hdr", true);
      oidnSetFilterInt(fl, "quality", OIDN_QUALITY_BALANCED);
      oidnCommitFilter(fl);
      oidnExecuteFilter(fl);
      if (I == &L) L = O;
      else P = O;
    }
#pragma omp parallel for
    for (int y = 0; y < H; y++)
      for (int x = 0; x < W; x++) {
        size_t i = (size_t)y * W + x;
        f u = (x + 0.5f) / 2 - 0.5f, v = (y + 0.5f) / 2 - 0.5f;
        int X = lroundf(u), Y = lroundf(v);
        V s, tt;
        f k = 0;
        for (int b = -1; b <= 1; b++)
          for (int a = -1; a <= 1; a++) {
            int p = min(max(X + a, 0), w - 1), q = min(max(Y + b, 0), h - 1);
            size_t j = (size_t)q * w + p;
            f dx = X + a - u, dy = Y + b - v;
            f g = expf(-(dx * dx + dy * dy) * 1.5f) * (2e-5f + expf(-fabsf(D[j] - Z[i]) / (0.03f * Z[i] + 0.15f)));
            s += L[j] * g;
            tt += P[j] * g;
            k += g;
          }
        C[i] = C[i] * sat(tt.x / k) + s * (1 / k);
      }
  } else if (fum) {
    vector<V> L(n), Q(n);
    vector<f> T(n);
#pragma omp parallel for schedule(dynamic, 1) collapse(2)
    for (int by = 0; by < (H + 15) / 16; by++)
      for (int bx = 0; bx < (W + 15) / 16; bx++)
        for (int y = by * 16; y < min(H, by * 16 + 16); y++)
          for (int x = bx * 16; x < min(W, bx * 16 + 16); x++) {
            size_t i = (size_t)y * W + x;
            Rng R{hach(i * 3571u + graine * 7331u + 3)};
            V o, d;
            f ov = cam0.ouv;
            f X = (2 * (x + .5f) / W - 1) * cam0.tx, Y = (1 - 2 * (y + .5f) / H) * cam0.ty;
            f tp = 0.5f;
            o = mix(cam0.p, cam1.p, tp);
            d = norm(mix(cam0.d, cam1.d, tp) + mix(cam0.r, cam1.r, tp) * X + mix(cam0.u, cam1.u, tp) * Y);
            (void)ov;
            V Ls;
            f Ts = 0;
            f j0 = (hach(i * 7u + graine * 977u) & 0xffff) / 65535.f;
            for (int e = 0; e < sppf; e++) {
              V l;
              f t;
              f jx = .5f, jy = .5f, tq = j0 + e * 0.61803399f;
              tq -= floorf(tq);
              if (sppf > 1) {
                jx = (e + 0.5f) / sppf;
                jy = e * 0.61803399f + 0.25f;
                jy -= floorf(jy);
              }
              rayon(x + jx, y + jy, tq, R, o, d);
              fumer(o, d, Z[i], R, l, t, qualf);
              Ls += l;
              Ts += t;
            }
            L[i] = Ls / sppf;
            T[i] = Ts / sppf;
            Q[i] = V(1 - T[i]);
          }
    static OIDNDevice od = nullptr;
    static OIDNFilter fl = nullptr;
    static vector<V> O;
    if (!od) {
      od = oidnNewDevice(OIDN_DEVICE_TYPE_CPU);
      oidnSetDeviceInt(od, "numThreads", omp_get_max_threads());
      oidnCommitDevice(od);
      fl = oidnNewFilter(od, "RT");
    }
    if (debruit && !netf) {
      O.resize(n);
      oidnSetSharedFilterImage(fl, "color", L.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0);
      oidnSetSharedFilterImage(fl, "albedo", Q.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0);
      oidnSetSharedFilterImage(fl, "output", O.data(), OIDN_FORMAT_FLOAT3, W, H, 0, 0, 0);
      oidnSetFilterBool(fl, "hdr", true);
      oidnSetFilterInt(fl, "quality", OIDN_QUALITY_BALANCED);
      oidnCommitFilter(fl);
      oidnExecuteFilter(fl);
      L = O;
    }
#pragma omp parallel for
    for (size_t i = 0; i < n; i++) C[i] = C[i] * T[i] + L[i];
  }
  double t2 = omp_get_wtime();
  fprintf(stderr, "fumee : lumiere %.1f marche %.1f\n", t15 - t1, t2 - t15);
  if (nb > 0) {
    int w = (W + pasb - 1) / pasb, h = (H + pasb - 1) / pasb;
    vector<V> L(w * h);
    vector<f> T(w * h), D(w * h);
#pragma omp parallel for schedule(dynamic, 2)
    for (int y = 0; y < h; y++)
      for (int x = 0; x < w; x++) {
        int i = y * w + x;
        Rng R{hach(i * 2671u + graine * 6151u + 7)};
        V o, d;
        f temps = R();
        f sx = (x + 0.5f) * pasb, sy = (y + 0.5f) * pasb;
        Cam s0 = cam0, s1 = cam1;
        (void)s0;
        (void)s1;
        f X = (2 * sx / W - 1) * cam0.tx, Y = (1 - 2 * sy / H) * cam0.ty;
        V a = mix(cam0.d, cam1.d, temps), r = mix(cam0.r, cam1.r, temps), u = mix(cam0.u, cam1.u, temps);
        o = mix(cam0.p, cam1.p, temps);
        d = norm(a + r * X + u * Y);
        f z = Z[min(H - 1, y * pasb + pasb / 2) * (size_t)W + min(W - 1, x * pasb + pasb / 2)];
        D[i] = z;
        brumer(o, d, z, temps, nb, R, L[i], T[i]);
      }
    {
      static OIDNDevice od = nullptr;
      static OIDNFilter fl = nullptr;
      static vector<V> O, Q;
      if (!od) {
        od = oidnNewDevice(OIDN_DEVICE_TYPE_CPU);
        oidnSetDeviceInt(od, "numThreads", omp_get_max_threads());
        oidnCommitDevice(od);
        fl = oidnNewFilter(od, "RT");
      }
      O.resize(w * h);
      Q.resize(w * h);
      for (int i = 0; i < w * h; i++) {
        f q = 1 / (1 + D[i] * 0.05f);
        Q[i] = V(q);
      }
      oidnSetSharedFilterImage(fl, "color", L.data(), OIDN_FORMAT_FLOAT3, w, h, 0, 0, 0);
      oidnSetSharedFilterImage(fl, "albedo", Q.data(), OIDN_FORMAT_FLOAT3, w, h, 0, 0, 0);
      oidnSetSharedFilterImage(fl, "output", O.data(), OIDN_FORMAT_FLOAT3, w, h, 0, 0, 0);
      oidnSetFilterBool(fl, "hdr", true);
      oidnCommitFilter(fl);
      oidnExecuteFilter(fl);
      L = O;
    }
    vector<V> L2(w * h);
    vector<f> T2(w * h);
    for (int pass = 0; pass < 1; pass++) {
      int e = 1 << pass;
#pragma omp parallel for
      for (int y = 0; y < h; y++)
        for (int x = 0; x < w; x++) {
          int i = y * w + x;
          V s;
          f t = 0, k = 0;
          for (int b = -2; b <= 2; b++)
            for (int a = -2; a <= 2; a++) {
              int X = min(max(x + a * e, 0), w - 1), Y = min(max(y + b * e, 0), h - 1), q = Y * w + X;
              f p = expf(-(a * a + b * b) * 0.35f - fabsf(D[q] - D[i]) / (0.06f * D[i] + 0.1f));
              s += L[q] * p;
              t += T[q] * p;
              k += p;
            }
          L2[i] = s / k;
          T2[i] = t / k;
        }
      swap(L, L2);
      swap(T, T2);
    }
#pragma omp parallel for
    for (int y = 0; y < H; y++)
      for (int x = 0; x < W; x++) {
        size_t i = (size_t)y * W + x;
        f u = (x + 0.5f) / pasb - 0.5f, v = (y + 0.5f) / pasb - 0.5f;
        int X = floorf(u), Y = floorf(v);
        f a = u - X, b = v - Y;
        V s;
        f t = 0, k = 0;
        for (int c = 0; c < 4; c++) {
          int q = min(max(Y + (c >> 1), 0), h - 1) * w + min(max(X + (c & 1), 0), w - 1);
          f p = ((c & 1) ? a : 1 - a) * ((c >> 1) ? b : 1 - b) * (1e-3f + expf(-fabsf(D[q] - Z[i]) / (0.05f * Z[i] + 0.1f)));
          s += L[q] * p;
          t += T[q] * p;
          k += p;
        }
        C[i] = C[i] * (t / k) + s / k;
      }
  }
  double t3 = omp_get_wtime();
  FILE* F = fopen(sortie, "wb");
  int e[2] = {W, H};
  fwrite(e, 4, 2, F);
  fwrite(C.data(), 12, n, F);
  fwrite(Z.data(), 4, n, F);
  fclose(F);
  fprintf(stderr, "%s : image %.1f  debruitage %.1f  brume %.1f\n", sortie, t1 - t0, t2 - t1, t3 - t2);
}

int main(int c, char** v) {
  _MM_SET_FLUSH_ZERO_MODE(_MM_FLUSH_ZERO_ON);
  _MM_SET_DENORMALS_ZERO_MODE(_MM_DENORMALS_ZERO_ON);
#pragma omp parallel
  {
    _MM_SET_FLUSH_ZERO_MODE(_MM_FLUSH_ZERO_ON);
    _MM_SET_DENORMALS_ZERO_MODE(_MM_DENORMALS_ZERO_ON);
  }
  dev = rtcNewDevice("threads=4");
  map<string, f> par;
  charger(v[1]);
  construire();
  bruit_init();
  char mot[64];
  int spp = 4, pasb = 2, nb = 0, deb = 1;
  uint32_t graine = 1;
  placer();
  auto R = []() {
    f a = 0;
    if (scanf("%f", &a) != 1) exit(0);
    return a;
  };
  auto RV = [&]() {
    V a;
    a.x = R();
    a.y = R();
    a.z = R();
    return a;
  };
  while (scanf("%63s", mot) == 1) {
    string s = mot;
    if (s == "taille") {
      W = R();
      H = R();
    } else if (s == "qualite") {
      spp = R();
      pasb = R();
      nb = R();
      deb = R();
    } else if (s == "champ") {
      int i = R();
      char n[256];
      if (scanf("%255s", n) != 1) return 0;
      if ((int)champs.size() <= i) champs.resize(i + 1);
      if (!strcmp(n, "-")) champs[i].on = false;
      else champs[i].charger(n);
      champs[i].sig = R();
      champs[i].amp = R();
      champs[i].fr = R();
      champs[i].seuil = R();
    } else if (s == "feu") {
      feu.p = RV();
      feu.z = feu.p.z;
      feu.lon = R();
      feu.force = R();
      feu.tps = R();
    } else if (s == "qualfum") qualf = R();
    else if (s == "tournerciel") {
      f a = R();
      int k = (int)lroundf(a / 360 * env.w);
      k = ((k % env.w) + env.w) % env.w;
      vector<f> q(env.d.size());
      for (int y = 0; y < env.h; y++)
        for (int x = 0; x < env.w; x++)
          for (int c = 0; c < 3; c++) q[((size_t)y * env.w + (x + k) % env.w) * 3 + c] = env.d[((size_t)y * env.w + x) * 3 + c];
      env.d = q;
    } else if (s == "demifumee") demif = R() > 0;
    else if (s == "feudoux") feudoux = R() > 0;
    else if (s == "fumeefine") {
      sppf = max(1, (int)R());
      netf = R() > 0;
    } else if (s == "ciel" || s == "fond") {
      char nf[256];
      if (scanf("%255s", nf) != 1) return 0;
      if (!strcmp(nf, "-")) {
        fondim.clear();
        continue;
      }
      FILE* F = fopen(nf, "rb");
      int e[2];
      if (!F || fread(e, 4, 2, F) != 2) {
        fprintf(stderr, "pas de %s\n", nf);
        return 1;
      }
      vector<V> t((size_t)e[0] * e[1]);
      if (fread(t.data(), 12, t.size(), F) != t.size()) return 1;
      fclose(F);
      if (s == "fond") {
        if (e[0] != W || e[1] != H) {
          fprintf(stderr, "fond : mauvaise taille\n");
          return 1;
        }
        fondim = t;
      } else {
        env.w = e[0];
        env.h = e[1];
        env.d.assign((f*)t.data(), (f*)t.data() + t.size() * 3);
      }
    } else if (s == "exterieur") {
      sol_dir = norm(RV());
      sol_E = RV();
      projeter_ciel(RV());
    } else if (s == "forceciel") {
      V k = RV();
      for (size_t i = 0; i < env.d.size(); i++) env.d[i] *= k[i % 3];
    } else if (s == "graine") graine = R();
    else if (s == "lampes") {
      pE[0] = RV();
      pE[1] = RV();
    } else if (s == "groupe") {
      char n[64];
      if (scanf("%63s", n) != 1) return 0;
      M34 a, b;
      for (f& x : a.m) x = R();
      for (f& x : b.m) x = R();
      for (auto& g : G)
        if (g.nom == n) {
          g.a = a;
          g.b = b;
        }
    } else if (s == "camera") {
      for (Cam* k : {&cam0, &cam1}) {
        k->p = RV();
        k->r = RV();
        k->u = RV();
        k->d = RV();
        k->tx = R();
        k->ty = R();
        k->foc = R();
        k->ouv = R();
      }
    } else if (s == "soleil") {
      soleil.dir = norm(RV());
      soleil.E = RV();
      soleil.ang = R();
    } else if (s == "trou") {
      trou.x0 = R();
      trou.x1 = R();
      trou.y0 = R();
      trou.y1 = R();
      trou.z = R();
      trou.L = RV();
    } else if (s == "gyros") {
      int n = R();
      gyros.resize(n);
      for (auto& g : gyros) {
        g.p0 = RV();
        g.p1 = RV();
        g.a0 = RV();
        g.a1 = RV();
        g.I = RV();
        g.cosi = cosf(R());
        g.cose = cosf(R());
        g.halo = R();
      }
    } else if (s == "flammes") {
      int n = R();
      flammes.resize(n);
      for (auto& g : flammes) {
        g.a = RV();
        g.b = RV();
        g.I = RV();
        g.r = R();
      }
    } else if (s == "brume") {
      brume.fond = R();
      brume.haut = R();
      brume.zh = R();
      brume.nappe = R();
      brume.vent = RV();
      brume.tps = R();
      brume.colle = R();
    } else if (s == "jets") {
      int n = R();
      jets.resize(n);
      for (auto& j : jets) {
        j.p = RV();
        j.d = norm(RV());
        j.r0 = R();
        j.ouv = R();
        j.lon = R();
        j.dens = R();
        j.vit = R();
        j.t0 = R();
      }
    } else if (s == "cuire") {
      char n[256];
      if (scanf("%255s", n) != 1) return 0;
      int nr = R(), reb = R();
      V a = RV(), b = RV();
      f pas = R();
      placer();
      if (!lire_cuisson(n)) {
        double t = omp_get_wtime();
        cuire(nr, reb, 0);
        ambiance(a, b, pas, 48);
        sauver_cuisson(n);
        fprintf(stderr, "cuisson %.1f s\n", omp_get_wtime() - t);
      }
    } else if (s == "image") {
      char n[256];
      if (scanf("%255s", n) != 1) return 0;
      placer();
      rendre(n, spp, pasb, nb, deb, graine++);
      fprintf(stdout, "%s\n", n);
      fflush(stdout);
    } else {
      fprintf(stderr, "mot inconnu %s\n", mot);
      return 1;
    }
  }
  return 0;
}
