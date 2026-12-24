// Vue d'altitude : Terre (vraie image satellite), atmosphère physique, mer de nuages en volume.
// Unités : mètres. Repère local : z vers le haut, sol à z = 0 au pas de tir, courbure de la Terre comprise.
#include <omp.h>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <cstdlib>
#include <string>
#include <vector>
#include <algorithm>
using namespace std;
typedef float f;
typedef double D;
const f PI = 3.14159265f;
const D RT = 6371000.0;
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
static inline V& operator+=(V& a, V b) {
  a = a + b;
  return a;
}
static inline f dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline f len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) { return a * (1 / len(a)); }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline V expv(V a) { return {expf(a.x), expf(a.y), expf(a.z)}; }
static inline f sat(f x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline f lin(f x, f a, f b) { return sat((x - a) / (b - a)); }
static inline f sm(f a, f b, f x) {
  f t = lin(x, a, b);
  return t * t * (3 - 2 * t);
}
static inline V mix(V a, V b, f t) { return a * (1 - t) + b * t; }
static inline f mx(f a, f b, f t) { return a + (b - a) * t; }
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

// ---------- bruits 3D raccordables (128³) : R = Perlin-Worley (formes), G = Worley (chou-fleur)
static const int N = 128;
static vector<uint8_t> BP, BW, BD;
static f hs(int x, int y, int z, int s) {
  return (hach(x * 73856093u ^ y * 19349663u ^ z * 83492791u ^ s * 2654435761u) & 0xffffff) / 16777215.f;
}
static f worley(f x, f y, f z, int n, int s) {
  f X = x * n, Y = y * n, Z = z * n;
  int i = floorf(X), j = floorf(Y), k = floorf(Z);
  f m = 9;
  for (int c = -1; c <= 1; c++)
    for (int b = -1; b <= 1; b++)
      for (int a = -1; a <= 1; a++) {
        int I = i + a, J = j + b, K = k + c, u = (I % n + n) % n, v = (J % n + n) % n, w = (K % n + n) % n;
        f p = I + hs(u, v, w, s) - X, q = J + hs(u, v, w, s + 1) - Y, r = K + hs(u, v, w, s + 2) - Z;
        m = min(m, p * p + q * q + r * r);
      }
  return 1 - min(1.f, sqrtf(m));
}
static f perlin(f x, f y, f z, int n, int s) {
  f X = x * n, Y = y * n, Z = z * n;
  int i = floorf(X), j = floorf(Y), k = floorf(Z);
  f a = X - i, b = Y - j, c = Z - k;
  auto q = [](f t) { return t * t * t * (t * (t * 6 - 15) + 10); };
  f o = 0;
  for (int e = 0; e < 8; e++) {
    int I = i + (e & 1), J = j + ((e >> 1) & 1), K = k + (e >> 2);
    int u = (I % n + n) % n, v = (J % n + n) % n, w = (K % n + n) % n;
    f z1 = 2 * hs(u, v, w, s) - 1, p = 2 * PI * hs(u, v, w, s + 5), r = sqrtf(1 - z1 * z1);
    f g = r * cosf(p) * (X - I) + r * sinf(p) * (Y - J) + z1 * (Z - K);
    o += g * ((e & 1) ? q(a) : 1 - q(a)) * ((e & 2) ? q(b) : 1 - q(b)) * ((e & 4) ? q(c) : 1 - q(c));
  }
  return o;
}
static void bruits() {
  BP.resize(N * N * N);
  BW = BP;
  BD = BP;
#pragma omp parallel for
  for (int z = 0; z < N; z++)
    for (int y = 0; y < N; y++)
      for (int x = 0; x < N; x++) {
        f u = (x + .5f) / N, v = (y + .5f) / N, w = (z + .5f) / N;
        f p = perlin(u, v, w, 4, 1) + 0.5f * perlin(u, v, w, 8, 11) + 0.25f * perlin(u, v, w, 16, 21) + 0.125f * perlin(u, v, w, 32, 31);
        p = sat(p * 0.75f + 0.5f);
        f a = 0.62f * worley(u, v, w, 4, 41) + 0.26f * worley(u, v, w, 8, 51) + 0.12f * worley(u, v, w, 16, 61);
        f d = 0.55f * worley(u, v, w, 9, 71) + 0.30f * worley(u, v, w, 18, 81) + 0.15f * worley(u, v, w, 36, 91);
        size_t i = ((size_t)z * N + y) * N + x;
        BP[i] = p * 255;
        BW[i] = sat(a) * 255;
        BD[i] = sat(d) * 255;
      }
}
static inline f lire3(const vector<uint8_t>& B, f x, f y, f z) {
  x = x * N - .5f;
  y = y * N - .5f;
  z = z * N - .5f;
  f X = floorf(x), Y = floorf(y), Z = floorf(z);
  f a = x - X, b = y - Y, c = z - Z;
  int i = (int)X & (N - 1), j = (int)Y & (N - 1), k = (int)Z & (N - 1), i1 = (i + 1) & (N - 1), j1 = (j + 1) & (N - 1),
      k1 = (k + 1) & (N - 1);
  auto g = [&](int p, int q, int r) { return (f)B[((size_t)r * N + q) * N + p]; };
  return (((g(i, j, k) * (1 - a) + g(i1, j, k) * a) * (1 - b) + (g(i, j1, k) * (1 - a) + g(i1, j1, k) * a) * b) * (1 - c) +
          ((g(i, j, k1) * (1 - a) + g(i1, j, k1) * a) * (1 - b) + (g(i, j1, k1) * (1 - a) + g(i1, j1, k1) * a) * b) * c) *
         (1 / 255.f);
}

// ---------- la Terre : images satellite
struct Im {
  int w = 0, h = 0;
  vector<vector<V>> l;
  vector<int> W, H;
  D x0, y1, pas;
};
static vector<Im> sols;
static f capc = 1, caps = 0;
static void charger_sol(const char* n, D x0, D y1, D pas) {
  FILE* F = fopen(n, "rb");
  if (!F) {
    perror(n);
    exit(1);
  }
  int e[2];
  if (fread(e, 4, 2, F) != 2) exit(1);
  vector<uint16_t> d((size_t)e[0] * e[1] * 3);
  if (fread(d.data(), 2, d.size(), F) != d.size()) exit(1);
  fclose(F);
  Im m;
  m.w = e[0];
  m.h = e[1];
  m.x0 = x0;
  m.y1 = y1;
  m.pas = pas;
  vector<V> a((size_t)m.w * m.h);
  for (size_t i = 0; i < a.size(); i++) a[i] = V(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]) * 1e-4f;
  m.l.push_back(a);
  m.W.push_back(m.w);
  m.H.push_back(m.h);
  while (m.W.back() > 4) {
    int w = m.W.back() / 2, h = m.H.back() / 2, pw = m.W.back();
    vector<V> b((size_t)w * h);
    auto& p = m.l.back();
#pragma omp parallel for
    for (int y = 0; y < h; y++)
      for (int x = 0; x < w; x++) {
        V s;
        f k = 0;
        for (int q = 0; q < 4; q++) {
          V v = p[(size_t)(2 * y + (q >> 1)) * pw + 2 * x + (q & 1)];
          if (v.x + v.y + v.z > 1e-4f) {
            s += v;
            k++;
          }
        }
        b[(size_t)y * w + x] = k ? s * (1 / k) : V(0);
      }
    m.l.push_back(b);
    m.W.push_back(w);
    m.H.push_back(h);
  }
  sols.push_back(move(m));
}
static inline f cub(f x) {
  x = fabsf(x);
  return x < 1 ? (1.5f * x - 2.5f) * x * x + 1 : x < 2 ? ((-0.5f * x + 2.5f) * x - 4) * x + 2 : 0;
}
static bool lire_sol(const Im& m, D x, D y, f emp, V& o) {
  f L = log2f(max(1e-3f, (f)(emp / m.pas)));
  int l = min(max(0, (int)floorf(L + 0.35f)), (int)m.l.size() - 1);
  f u = (x - m.x0) / m.pas / (1 << l) - .5f, v = (m.y1 - y) / m.pas / (1 << l) - .5f;
  int w = m.W[l], h = m.H[l];
  int i = floorf(u), j = floorf(v);
  if (i < 2 || j < 2 || i >= w - 3 || j >= h - 3) return false;
  f a = u - i, b = v - j;
  V s;
  f k = 0;
  const auto& p = m.l[l];
  for (int q = -1; q <= 2; q++)
    for (int r = -1; r <= 2; r++) {
      V c = p[(size_t)(j + q) * w + i + r];
      if (c.x + c.y + c.z < 1e-4f) return false;
      f e = cub(r - a) * cub(q - b);
      s += c * e;
      k += e;
    }
  o = s * (1 / k);
  return true;
}
static V sol(D x, D y, f emp, f& eau) {
  D X = x * capc - y * caps, Y = x * caps + y * capc;
  V c;
  bool ok = false;
  for (auto& m : sols)
    if (lire_sol(m, X, Y, emp, c)) {
      ok = true;
      break;
    }
  if (!ok) c = V(0.028f, 0.040f, 0.052f);
  f ve = c.y - c.x;
  eau = sm(0.050f, 0.030f, c.x) * sm(-0.01f, 0.01f, c.z - c.x + 0.006f);
  (void)ve;
  f k = lire3(BD, x / 340.0 - floor(x / 340.0), y / 340.0 - floor(y / 340.0), 0.3f),
    k2 = lire3(BP, x / 97.0 - floor(x / 97.0), y / 97.0 - floor(y / 97.0), 0.7f);
  c = c * (1 + (1 - eau * 0.6f) * ((k - 0.42f) * 0.55f + (k2 - 0.5f) * 0.45f) * sm(16.f, 3.f, emp));
  return V(max(c.x, 0.f), max(c.y, 0.f), max(c.z, 0.f));
}

// ---------- atmosphère
static const V bR(5.8e-6f, 13.5e-6f, 33.1e-6f);
static f bM = 5.0e-6f;
static const f HR = 8000, HM = 1250;
static V SD = norm(V(0.5f, -0.5f, 0.6f)), SE(20, 19, 17.5f);
static f amb_ciel = 1;
static inline V tau_soleil(f z) {
  f m = 1 / (SD.z + 0.15f * powf(93.885f - acosf(min(1.f, SD.z)) * 57.2958f, -1.253f));
  f r = expf(-max(z, 0.f) / HR) * HR, a = expf(-max(z, 0.f) / HM) * HM;
  return expv((bR * r + V(bM * 1.1f * a)) * -m);
}
static inline f phR(f c) { return 3 / (16 * PI) * (1 + c * c); }
static inline f hg(f c, f g) {
  f g2 = g * g, q = 1 + g2 - 2 * g * c;
  return (1 - g2) / (4 * PI * q * sqrtf(q));
}
// intègre l'air entre deux distances ; renvoie lumière ajoutée et transmission
static void air(V o, V d, f t0, f t1, V& L, V& T, int n) {
  f c = dot(d, SD);
  f pr = phR(c), pm = 0.85f * hg(c, 0.78f) + 0.15f * hg(c, -0.1f);
  f a = t0;
  for (int i = 0; i < n; i++) {
    f u = (i + 1.f) / n;
    f b = t0 + (t1 - t0) * u * u;
    f dt = b - a, t = a + dt * 0.5f;
    a = b;
    D x = o.x + (D)d.x * t, y = o.y + (D)d.y * t, z = o.z + (D)d.z * t;
    f h = z + (x * x + y * y) / (2 * RT);
    f r = expf(-max(h, 0.f) / HR), m = expf(-max(h, 0.f) / HM) * bM;
    V ext = bR * r + V(m * 1.1f);
    V s = SE * tau_soleil(h);
    V j = s * (bR * (r * pr) + V(m * pm)) + (bR * r + V(m)) * SE * V(0.030f, 0.038f, 0.050f) * amb_ciel;
    V e = expv(ext * -dt);
    V q;
    for (int k = 0; k < 3; k++) q[k] = ext[k] > 1e-12f ? j[k] * (1 - e[k]) / ext[k] : j[k] * dt;
    L += T * q;
    T = T * e;
  }
}

// ---------- nuages
static f BASE = 1250;
static const f HAUTM = 2600, TUILE = 65536;
static f couv_a = 0.42f, couv_b = 0.95f, couv_y0 = 1500, couv_y1 = 7000;
static f SIG = 0.055f, DUR = 1.9f;
static const int GX = 1024, GZ = 52;
static vector<uint8_t> Gd;
static vector<uint8_t> Gt;  // densité grossière, épaisseur vers le soleil
static inline f fr(D x) { return x - floor(x); }
static f couverture(D x, D y) {
  f a = lire3(BP, fr(x / TUILE * 2), fr(y / TUILE * 2), 0.13f), b = lire3(BP, fr(x / TUILE * 5), fr(y / TUILE * 5), 0.61f);
  f n = sat((a * 0.6f + b * 0.4f - 0.5f) * 1.9f + 0.5f);
  f c = mx(couv_a, couv_b, sm(couv_y0, couv_y1, y));
  return sat(c + (n - 0.5f) * 0.75f * (1.25f - c));
}
// densité sans le détail fin ; h : hauteur au-dessus du sol courbe
// banc de nuages autour des lettres : leur pied s'y enfonce (AMH : hauteur du dessus du banc, 0 = pas de banc)
static f AMH = 0, AMX = 0, AMY = 0, AMSX = 1, AMSY = 1;
static inline f amas(D x, D y) {
  if (AMH <= 0) return 0;
  f X = fabsf((f)(x - TUILE * floor(x / TUILE + 0.5)) - AMX) - AMSX, Y = (f)(y - TUILE * floor(y / TUILE + 0.25)) - AMY;
  X = max(X, 0.f) / 420;
  Y /= AMSY;
  f q = X * X + Y * Y;
  return q > 6 ? 0 : expf(-0.5f * q * q * 0.5f - 0.35f * q);
}
static f nuage(D x, D y, f h, f cv, f& hn, f emp = 99) {
  hn = (h - BASE) / HAUTM;
  if (hn <= 0 || hn >= 1) return 0;
  f am = amas(x, y);
  cv = mx(cv, 0.97f, am);
  if (cv <= 0.02f) return 0;
  f a = lire3(BP, fr(x / TUILE * 9), fr(y / TUILE * 9), h / 6200.f),
    w = lire3(BW, fr(x / TUILE * 13 + 0.02 * a), fr(y / TUILE * 13), h / 4300.f),
    w2 = lire3(BW, fr(x / TUILE * 31 + 0.03 * w), fr(y / TUILE * 31), h / 2000.f + 0.3f),
    w3 = lire3(BW, fr(x / TUILE * 73), fr(y / TUILE * 73), h / 860.f);
  f forme = (a - 0.5f) * 0.55f + (w - 0.55f) * 0.62f + (w2 - 0.55f) * 0.34f + (w3 - 0.55f) * 0.19f;
  if (emp < 5) {
    f p4 = sm(5.f, 1.2f, emp);
    forme += (lire3(BW, fr(x / 331 + 0.12 * w3), fr(y / 331), h / 331.f) - 0.55f) * 0.115f * p4;
    if (emp < 1.2f) forme += (lire3(BW, fr(x / 127 + 0.2 * w3), fr(y / 127), h / 127.f) - 0.55f) * 0.050f * sm(1.2f, 0.35f, emp);
  }  // bosses en trois dimensions, de 2 km à 50 m
  if (am > 0) forme += am * ((w2 - 0.55f) * 0.20f + (w3 - 0.55f) * 0.34f);
  f gn = lire3(BP, fr(x / TUILE * 5), fr(y / TUILE * 5), 0.37f);
  f top = mx(0.25f, 1.05f, sm(0.1f, 1.0f, cv) * (0.25f + 0.85f * sm(0.30f, 0.72f, gn)));
  top = mx(top, 1.3f, am);
  f s = mx(0.24f, -0.16f, cv) + 0.42f * powf(hn / top, 1.6f) + 0.30f * (1 - sm(0, 0.06f, hn));
  if (am > 0) {
    f hc = AMH + 0.13f * (w2 - 0.55f) + 0.07f * (w3 - 0.55f);
    s += am * (0.95f * sm(hc - 0.12f, hc + 0.12f, hn) - 0.20f);
  }
  return (forme - s) * 3.6f;
}
static f detail(D x, D y, f h, f d, f hn, f emp, f* creux = nullptr) {
  if (creux) *creux = 0.5f;
  if (d <= 0) return 0;
  if (d > (creux ? 1.15f : 0.75f)) return min(1.f, d);
  f a = lire3(BD, fr(x / 1024), fr(y / 1024), h / 1024.f), b = emp < 26 ? lire3(BD, fr(x / 331), fr(y / 331), h / 331.f) : 0.45f,
    c = emp < 9 ? lire3(BD, fr(x / 113), fr(y / 113), h / 113.f) : 0.45f;
  f pr = sm(5.f, 0.5f, emp);
  f g = pr > 0 && creux ? lire3(BD, fr(x / 41), fr(y / 41), h / 41.f) : 0.45f;
  f n = a * (0.55f - 0.13f * pr) + b * (0.29f + 0.02f * pr) + c * (0.16f + 0.03f * pr) + g * 0.08f * pr;
  if (creux) {
    *creux = a * 0.25f + b * 0.30f + c * 0.28f + g * 0.17f;
    if (d > 0.75f) return min(1.f, d);
  }
  f e = (1 - n) * mx(0.62f, 0.44f, sat(hn * 2));
  return sat((d - e * (0.75f - d) * 0.95f) * DUR);
}
static f lire_g(const vector<uint8_t>& G, D x, D y, f h) {
  f u = fr(x / TUILE) * GX - .5f, v = fr(y / TUILE) * GX - .5f, w = (h - BASE) / HAUTM * GZ - .5f;
  if (w <= -1 || w >= GZ) return 0;
  f U = floorf(u), VV = floorf(v), WW = floorf(w);
  f a = u - U, b = v - VV, c = w - WW;
  int i = (int)U & (GX - 1), j = (int)VV & (GX - 1), k = max(0, min(GZ - 1, (int)WW)), k1 = max(0, min(GZ - 1, (int)WW + 1)),
      i1 = (i + 1) & (GX - 1), j1 = (j + 1) & (GX - 1);
  auto g = [&](int p, int q, int r) { return (f)G[((size_t)r * GX + q) * GX + p]; };
  return ((g(i, j, k) * (1 - a) + g(i1, j, k) * a) * (1 - b) + (g(i, j1, k) * (1 - a) + g(i1, j1, k) * a) * b) * (1 - c) +
         ((g(i, j, k1) * (1 - a) + g(i1, j, k1) * a) * (1 - b) + (g(i, j1, k1) * (1 - a) + g(i1, j1, k1) * a) * b) * c;
}
static void grilles() {
  Gd.assign((size_t)GX * GX * GZ, 0);
  Gt = Gd;
  vector<f> cv((size_t)GX * GX);
  const f p = TUILE / GX, pz = HAUTM / GZ;
#pragma omp parallel for
  for (int j = 0; j < GX; j++)
    for (int i = 0; i < GX; i++) {
      D x = (i + .5) * p, y = (j + .5) * p;
      if (x > TUILE / 2) x -= TUILE;
      if (y > TUILE * 0.75) y -= TUILE;
      cv[(size_t)j * GX + i] = couverture(x, y);
    }
#pragma omp parallel for schedule(dynamic, 1)
  for (int k = 0; k < GZ; k++)
    for (int j = 0; j < GX; j++)
      for (int i = 0; i < GX; i++) {
        f hn;
        f h = BASE + (k + .5f) * pz;
        D x = (i + .5) * p, y = (j + .5) * p;
        f d = nuage(x, y, h, cv[(size_t)j * GX + i], hn);
        d = d > 0 ? sat(d * 1.15f) : 0;
        Gd[((size_t)k * GX + j) * GX + i] = d * 255;
      }
#pragma omp parallel for schedule(dynamic, 1)
  for (int k = 0; k < GZ; k++)
    for (int j = 0; j < GX; j++)
      for (int i = 0; i < GX; i++) {
        D x = (i + .5) * p, y = (j + .5) * p;
        f h = BASE + (k + .5f) * pz;
        f t = 0, s = 55, e = 30;
        for (int q = 0; q < 14; q++) {
          f z = h + SD.z * e;
          if (z > BASE + HAUTM) break;
          t += lire_g(Gd, x + SD.x * e, y + SD.y * e, z) / 255 * s;
          s *= 1.22f;
          e += s;
        }
        Gt[((size_t)k * GX + j) * GX + i] = (uint8_t)min(255.f, t * SIG * 14);
      }
}
static vector<f> CV;
static f couv_l(D x, D y) {
  f u = fr(x / TUILE) * GX - .5f, v = fr(y / TUILE) * GX - .5f;
  int i = floorf(u), j = floorf(v);
  f a = u - i, b = v - j;
  i &= GX - 1;
  j &= GX - 1;
  int i1 = (i + 1) & (GX - 1), j1 = (j + 1) & (GX - 1);
  return (CV[(size_t)j * GX + i] * (1 - a) + CV[(size_t)j * GX + i1] * a) * (1 - b) +
         (CV[(size_t)j1 * GX + i] * (1 - a) + CV[(size_t)j1 * GX + i1] * a) * b;
}
static void prep_couv() {
  CV.resize((size_t)GX * GX);
  const f p = TUILE / GX;
#pragma omp parallel for
  for (int j = 0; j < GX; j++)
    for (int i = 0; i < GX; i++) {
      D x = (i + .5) * p, y = (j + .5) * p;
      if (x > TUILE / 2) x -= TUILE;
      if (y > TUILE * 0.75) y -= TUILE;
      CV[(size_t)j * GX + i] = couverture(x, y);
    }
}

// ---------- les lettres géantes : masque (distance signée) extrudé, pour l'ombre portée sur les nuages
static f ARR = 0, OMBRE = 1;  // arrondi des arêtes en mètres ; force de l'ombre portée (le verre laisse passer la lumière)
static struct {
  int w = 0, h = 0;
  vector<f> d;
  V o, u, v, n;
  f lu, lv, ep;
} let;
// masque : distance signée au contour en mètres, positive dans la lettre
static f masque(f a, f b) {
  f x = a / let.lu * let.w - .5f, y = (1 - b / let.lv) * let.h - .5f;
  f ex = 0;
  f X = min(max(x, 0.f), let.w - 1.01f), Y = min(max(y, 0.f), let.h - 1.01f);
  if (X != x || Y != y) ex = sqrtf((X - x) * (X - x) + (Y - y) * (Y - y)) * let.lu / let.w;
  int i = X, j = Y;
  f s = X - i, t = Y - j;
  if (ARR > 0) {
    auto p = [](f u, f* k) {
      f v = 1 - u;
      k[0] = v * v * v / 6;
      k[1] = (3 * u * u * u - 6 * u * u + 4) / 6;
      k[2] = (-3 * u * u * u + 3 * u * u + 3 * u + 1) / 6;
      k[3] = u * u * u / 6;
    };
    f kx[4], ky[4], o = 0;
    p(s, kx);
    p(t, ky);
    for (int c = 0; c < 4; c++) {
      int J = min(max(j + c - 1, 0), let.h - 1);
      f l = 0;
      for (int b = 0; b < 4; b++) l += kx[b] * let.d[(size_t)J * let.w + min(max(i + b - 1, 0), let.w - 1)];
      o += ky[c] * l;
    }
    return o - ex;
  }  // verre : surface parfaitement lisse
  const f* q = &let.d[(size_t)j * let.w + i];
  return (q[0] * (1 - s) + q[1] * s) * (1 - t) + (q[let.w] * (1 - s) + q[let.w + 1] * s) * t - ex;
}
static f sdf_lettres(V p) {
  V q = p - let.o;
  f d2 = -masque(dot(q, let.u), dot(q, let.v)), d1 = fabsf(dot(q, let.n)) - let.ep * 0.5f;
  f r = ARR > 0 ? ARR : let.ep * 0.045f;
  d2 += r;
  d1 += r;
  return min(max(d2, d1), 0.f) + sqrtf(max(d2, 0.f) * max(d2, 0.f) + max(d1, 0.f) * max(d1, 0.f)) - r;
}
// tranche [t0, t1] où un rayon traverse la boîte des lettres élargie de m
static bool boite_lettres(V o, V d, f m, f& t0, f& t1) {
  V q = o - let.o;
  f P[3] = {dot(q, let.u), dot(q, let.v), dot(q, let.n)}, D[3] = {dot(d, let.u), dot(d, let.v), dot(d, let.n)},
    A[3] = {-m, -m, -let.ep * 0.5f - m}, B[3] = {let.lu + m, let.lv + m, let.ep * 0.5f + m};
  for (int c = 0; c < 3; c++) {
    f k = fabsf(D[c]) < 1e-9f ? 1e-9f : D[c];
    f a = (A[c] - P[c]) / k, b = (B[c] - P[c]) / k;
    if (a > b) swap(a, b);
    t0 = max(t0, a);
    t1 = min(t1, b);
  }
  return t1 > t0;
}
static f tracer_lettres(V o, V d, f tmax, f ouv) {
  if (!let.w) return -1;
  f t0 = 0, t1 = tmax;
  if (!boite_lettres(o, d, let.ep * 0.1f, t0, t1)) return -1;
  f t = t0;
  for (int e = 0; e < 160 && t < t1; e++) {
    f s = sdf_lettres(o + d * t);
    if (s < max(0.02f, t * ouv * 0.5f)) return t;
    t += max(s * 0.92f, 0.05f);
  }
  return -1;
}
static f ombre_lettres(V p) {
  if (!let.w) return 1;
  f R = 1.6f * let.lv / max(0.15f, SD.z), t = 0, t1 = R, v = 1;
  if (!boite_lettres(p, SD, 21, t, t1)) return 1;
  for (int e = 0; e < 60 && t < t1; e++) {
    f s = sdf_lettres(p + SD * t);
    v = min(v, 0.5f + 0.5f * s / (0.008f * t + 3.0f));
    if (v <= 0) return 1 - OMBRE;
    t += max(s * 0.8f, 6.f);
  }
  return 1 - OMBRE * (1 - sat(v));
}
static V teinte_lettres(V p, V d, f temps);
static f BRUME = 1, TRANCHE = 3;  // part de la brume gardée devant les lettres (le logo reste franc de loin) ; clarté des tranches
static V MATE(-1, 0, 0);
static f SATIN = 0.5f, ARETE = 0.045f;  // lettres unies et mates (couleur), force du reflet, arrondi des arêtes (part de l'épaisseur)
static int FINESSE = 0;                 // caméra très rapide : rayons par pixel partout où passent les lettres pendant la pose
static f VERRE = 0, IOR = 1.42f, VOILE = 0.0f;
static V ABS(0.0009f, 0.0004f, 0.0003f);
static thread_local int prof = 0;  // lettres en verre massif : indice, voile laiteux, couleur absorbée par mètre
static V verre(V p, V d, Rng& R, f emp0);
struct Cam {
  V p, r, u, d;
} c0, c1;
static f tx, ty;
static int W, H;
static f pas_n = 1.0f;
// traînée de la fusée : colonne de fumée blanche sous le point (tx,ty,tz)
static struct {
  bool on = false;
  V p;
  f r0, r1, lon, dens;
} tr;
static f trainee(V p, f emp) {
  if (!tr.on) return 0;
  f q = tr.p.z - p.z;
  if (q < 0 || q > tr.lon) return 0;
  f u = q / tr.lon;
  f R = mx(tr.r0, tr.r1, powf(u, 0.7f));
  V b = tr.p;
  f dx = p.x - b.x - 60 * sinf(q * 0.0021f) * u, dy = p.y - b.y - 50 * sinf(q * 0.0016f + 1) * u;
  f r = sqrtf(dx * dx + dy * dy);
  if (r > R * 1.5f) return 0;
  f n = lire3(BD, fr(dx / (R * 6)), fr(dy / (R * 6)), fr(p.z / (R * 6))) * 0.6f +
        lire3(BD, fr(dx / (R * 2.1f)), fr(dy / (R * 2.1f)), fr(p.z / (R * 2.1f))) * 0.4f;
  (void)emp;
  return tr.dens * sm(0.f, 0.35f, 1.0f - r / R + (n - 0.5f) * 1.1f) * sm(0.f, 60.f, q);
}

static f epaisseur_soleil(V p) {
  D x = p.x, y = p.y;
  f h = p.z + (x * x + y * y) / (2 * RT);
  return h > BASE + HAUTM ? 0 : lire_g(Gt, x, y, h) / 14;
}
static V teinte_lettres(V p, V d, f ouv) {
  V n;
  {
    const f e = 2.2f;
    f c = sdf_lettres(p);
    n = norm(V(sdf_lettres(p + V(e, 0, 0)) - c, sdf_lettres(p + V(0, e, 0)) - c, sdf_lettres(p + V(0, 0, e)) - c));
  }
  V q = p - let.o;
  f a = dot(q, let.u), b = dot(q, let.v);
  f gr = lire3(BP, fr(a / 190.f), fr(b / 190.f), 0.31f), g2 = lire3(BD, fr(a / 41.f), fr(b / 260.f), 0.62f);
  V alb = V(0.83f, 0.83f, 0.825f) * (1 - 0.06f * gr - 0.05f * g2);
  // anneaux assemblés les uns sur les autres, comme une coque de fusée : des joints très fins, un blanc à peine différent d'un anneau à
  // l'autre
  if (MATE.x < 0) {
    const f PH = 520.f / 7;
    f y = (b - let.lv * 0.5f) / PH + 0.5f, j0 = floorf(y), dy = min(y - j0, 1 - (y - j0)) * PH;
    uint32_t q1 = (uint32_t)((int)j0 * 19349663 + 77);
    q1 ^= q1 >> 13;
    q1 *= 0x5bd1e995u;
    q1 ^= q1 >> 15;
    alb = alb * ((1 - 0.17f * (1 - sm(0.5f, 2.1f, dy))) * (0.975f + 0.04f * ((q1 & 1023) / 1023.f)));
  }
  if (MATE.x >= 0) alb = MATE * (1 + (TRANCHE - 1) * sm(0.75f, 0.35f, fabsf(dot(n, let.n))));
  f ta = epaisseur_soleil(p + n * 4);
  f nl = dot(n, SD);
  V L;
  V sun = SE * tau_soleil(3000);
  f vis = nl > 0 ? ombre_lettres(p + n * 5.f) * expf(-ta * 0.8f) : 0;
  L += alb * sun * (max(0.f, nl) * vis / PI);
  f hn = sat((p.z - (BASE + HAUTM * 0.35f)) / 700);
  V hautc = V(0.30f, 0.47f, 0.80f) * (0.62f * (SE.x + SE.y + SE.z) / 3 * 0.32f),
    basc = V(1.0f, 0.985f, 0.97f) * (0.215f * (SE.x + SE.y + SE.z) / 3);
  f oc = 1;
  for (int e = 1; e <= 3; e++) {
    f w = e * let.ep * 0.16f;
    oc -= 0.22f * sat(1 - max(0.f, sdf_lettres(p + n * w)) / w);
  }
  L += alb * (hautc * (0.5f + 0.5f * n.z) * (0.45f + 0.55f * hn) + basc * (0.55f - 0.45f * n.z)) * (oc / PI) * expf(-ta * 0.10f);
  V v = d * -1.f, hv = norm(SD + v);
  f nh = max(0.f, dot(n, hv)), nv = max(0.02f, dot(n, v));
  f k = powf(1 - max(0.f, dot(v, hv)), 5.f);
  const f rs = MATE.x < 0 ? 1.f : SATIN;
  L += sun * (rs * vis * max(0.f, nl) * (0.04f + 0.96f * k) * (34.f / (8 * PI)) * powf(nh, 32.f));
  f fr0 = 0.03f + 0.35f * powf(1 - nv, 5.f);
  V r = d - n * (2 * dot(d, n));
  V cr = mix(V(0.95f, 0.95f, 0.95f) * 4.2f, V(0.35f, 0.55f, 0.95f) * 3.0f, sm(-0.05f, 0.25f, r.z));
  L += cr * (rs * fr0 * oc * 0.7f);
  return L;
}
static f PLAN = 0;  // plan vertical y = PLAN : la seconde sortie devient ce que les nuages placés devant lui laissent passer (pour y poser
                    // un logo à plat)
static V pixel(V o, V d, f zobj, V cobj, bool obj, Rng& R, f emp0, f* Tn) {
  bool lettre = false;
  if (prof < 3) {
    f tl = tracer_lettres(o, d, zobj, emp0);
    if (tl > 0) {
      lettre = true;
      zobj = tl;
      obj = true;
      cobj = VERRE > 0 ? verre(o + d * tl, d, R, emp0) : teinte_lettres(o + d * tl, d, emp0);
    }
  }
  // sol
  D b = (D)d.z * (o.z + RT), cc = (D)o.z * (o.z + 2 * RT);
  D disc = b * b - cc;
  f tsol = 1e9f;
  if (disc > 0 && b < 0) {
    tsol = (f)(-b - sqrt(disc));
    if (tsol < 0) tsol = 1e9f;
  }
  f tfin = min(tsol, zobj);
  bool espace = tfin > 9e8f;
  f tair = espace ? 0 : tfin;
  if (espace) {
    D top = 70000;
    D c2 = (D)o.z * (o.z + 2 * RT) - top * (top + 2 * RT);
    tair = (f)(-b + sqrt(max(0.0, b * b - c2)));
    if (o.z > top) tair = 0;
  }
  // couche de nuages : intervalle à parcourir
  auto coupe = [&](D h, D& t0, D& t1) {
    D c = (D)(o.z - h) * (o.z + h + 2 * RT);
    D q = b * b - c;
    if (q < 0) return false;
    q = sqrt(q);
    t0 = -b - q;
    t1 = -b + q;
    return true;
  };
  D a0, a1, b0, b1;
  f n0 = 1, n1 = 0;
  f Hh = BASE + HAUTM;
  if (coupe(Hh, a0, a1) && a1 > 0) {
    n0 = max(0.0, a0);
    n1 = min((D)tfin, a1);
    if (o.z < BASE) {
      if (coupe(BASE, b0, b1)) n0 = max((D)n0, b1);
    } else if (coupe(BASE, b0, b1) && b0 > 0) n1 = min((D)n1, b0);
  }
  n1 = min(n1, n0 + 260000.f);
  V L, T(1);
  f c = dot(d, SD);
  f p0 = 0.7f * hg(c, 0.80f) + 0.3f * hg(c, -0.22f), p1 = 0.7f * hg(c, 0.42f) + 0.3f * hg(c, -0.10f), p2 = 1 / (4 * PI);
  V Ln;
  f Tr = 1, Tp = 1;
  const f tplan = PLAN > 0 && d.y > 1e-4f ? (PLAN - o.y) / d.y : 1e9f;
  f tm = 0, wm = 0;
  V La;
  if (n1 > n0) {
    f t = n0;
    f pas = pas_n * (24 + n0 * 0.0016f);
    t += R() * pas * 2;
    bool fin = false;
    int g = 0;
    V sun = SE * tau_soleil(2500);
    V cz = V(0.30f, 0.47f, 0.80f) * (0.115f * (SE.x + SE.y + SE.z) / 3) * amb_ciel,
      cs = V(0.52f, 0.55f, 0.60f) * (0.050f * (SE.x + SE.y + SE.z) / 3) * amb_ciel;
    while (t < n1 && g++ < 700) {
      f dt = pas_n * (24 + t * 0.0021f);
      D x = o.x + (D)d.x * t, y = o.y + (D)d.y * t;
      f h = o.z + (D)d.z * t + (x * x + y * y) / (2 * RT);
      f gd = lire_g(Gd, x, y, h);
      if (gd < 1.5f && !tr.on) {
        t += dt * 3.0f;
        fin = false;
        continue;
      }
      if (!fin && !tr.on) {
        t = max(n0, t - dt * 2.2f);
        fin = true;
        continue;
      }
      f emp = t * emp0;
      f hn;
      f dn = nuage(x, y, h, couv_l(x, y), hn, emp);
      f crx;
      f k = detail(x, y, h, dn, hn, emp, &crx);
      f cvt = sm(0.30f, 0.60f, crx);
      f kt = tr.on ? trainee(V(x, y, h), emp) : 0;
      f s = k * SIG + kt;
      if (s > 1e-5f) {
        f ta = lire_g(Gt, x, y, h) / 14;
        {
          f hn2;
          f l1 = 26, l2 = 70;
          D X = x + SD.x * l1, Y = y + SD.y * l1;
          f z = h + SD.z * l1;
          f e = detail(X, Y, z, nuage(X, Y, z, couv_l(X, Y), hn2, emp), hn2, 20);
          X = x + SD.x * l2;
          Y = y + SD.y * l2;
          z = h + SD.z * l2;
          f e2 = nuage(X, Y, z, couv_l(X, Y), hn2);
          ta += (e * 34 + sat(e2) * 50) * SIG * 0.62f;
        }
        f om = ombre_lettres(V(x, y, h));
        V sl = sun * om;
        f poudre = 1 - 0.55f * expf(-s * 34);
        V J = sl * ((p0 * expf(-ta) + 0.80f * p1 * expf(-ta * 0.38f) + 0.80f * p2 * expf(-ta * 0.13f)) * poudre * (1.24f + 0.32f * cvt));
        f ho = sat(hn);
        J += (cz * (0.20f + 0.80f * ho) * (1 - 0.45f * k) + cs * (1 - 0.45f * ho)) * (0.50f + 0.20f * cvt);
        f a = 1 - expf(-s * dt);
        Ln += J * (Tr * a);
        tm += t * Tr * a;
        wm += Tr * a;
        Tr *= 1 - a;
        if (Tr < 0.004f) Tr = 0;
        if (t < tplan) Tp = Tr;
        if (Tr == 0) break;
      }
      t += dt;
    }
  }
  if (Tn) *Tn = PLAN > 0 ? Tp : Tr;
  // air devant les nuages, puis nuages, puis air derrière et fond
  int na = espace ? 14 : 12;
  const f hz = lettre ? 1 + (BRUME - 1) * Tr : 1;
  auto voile = [&](f a, f b, int n) {
    if (hz == 1) {
      air(o, d, a, b, L, T, n);
      return;
    }
    V l, q(1);
    air(o, d, a, b, l, q, n);
    L += T * l * hz;
    T = T * (V(1) - (V(1) - q) * hz);
  };
  if (wm > 0) {
    f tc = tm / wm;
    voile(0, tc, 10);
    L += T * Ln;
    T = T * Tr;
    if (Tr > 0) voile(tc, max(tc, tair), 8);
  } else voile(0, tair, na);
  if (T.y > 0.002f) {
    if (obj && zobj <= tsol) L += T * cobj;
    else if (tsol < 1e8f) {
      D x = o.x + (D)d.x * tsol, y = o.y + (D)d.y * tsol;
      f eau;
      V a = sol(x, y, tsol * emp0, eau);
      f so = 1;
      {
        f q = BASE / max(0.2f, SD.z);
        f t2 = 0;
        for (int e = 0; e < 5; e++) {
          f z = BASE + HAUTM * (e + .5f) / 5;
          q = z / max(0.2f, SD.z);
          t2 += lire_g(Gd, x + SD.x * q, y + SD.y * q, z) / 255;
        }
        so = expf(-t2 * HAUTM / 5 * SIG * 0.35f);
        so = 0.12f + 0.88f * so;
      }
      V nn(0, 0, 1);
      {
        f e = 3.0f;
        f h1 = lire3(BP, fr(x / 211), fr(y / 211), 0.2f), h2 = lire3(BP, fr((x + e) / 211), fr(y / 211), 0.2f),
          h3 = lire3(BP, fr(x / 211), fr((y + e) / 211), 0.2f);
        nn = norm(V((h1 - h2) * 1.6f, (h1 - h3) * 1.6f, 1));
      }
      V hv = norm(SD - d);
      f nh = max(0.f, dot(nn, hv));
      f sp = 0;
      {
        f em = tsol * emp0, ex = mx(260.f, 46.f, sm(0.5f, 4.f, em));
        nn = norm(mix(nn, V(0, 0, 1), sm(0.8f, 5.f, em) * 0.85f));
        nh = max(0.f, dot(nn, hv));
        sp = powf(nh, ex) * (ex + 2) / 26.f * eau * 0.05f;
      }
      V E = SE * tau_soleil(0) * (SD.z * so) + V(0.30f, 0.47f, 0.80f) * (0.55f * amb_ciel * (0.5f + 0.5f * so));
      L += T * (a * E * (1 / PI) + SE * tau_soleil(0) * (sp * so));
    }
  }
  return L;
}

// Verre massif aux arêtes arrondies : le rayon entre, se réfléchit au besoin à l'intérieur, ressort et voit les vrais nuages derrière
static V normale_lettres(V p) {
  const f e = 1.6f;
  f c = sdf_lettres(p);
  return norm(V(sdf_lettres(p + V(e, 0, 0)) - c, sdf_lettres(p + V(0, e, 0)) - c, sdf_lettres(p + V(0, 0, e)) - c));
}
static bool refracte(V d, V n, f eta, V& o) {
  f c = -dot(d, n), k = 1 - eta * eta * (1 - c * c);
  if (k < 0) return false;
  o = norm(d * eta + n * (eta * c - sqrtf(k)));
  return true;
}
static inline f fresnel(f c, f f0) { return f0 + (1 - f0) * powf(1 - sat(c), 5.f); }
static V verre(V p, V d, Rng& R, f emp0) {
  prof++;
  f al;
  const f f0 = (IOR - 1) * (IOR - 1) / ((IOR + 1) * (IOR + 1));
  V n = normale_lettres(p);
  if (dot(n, d) > -0.01f) n = norm(n - d * (dot(n, d) + 0.02f));
  f c = -dot(d, n), c0 = c, F = fresnel(c, f0);
  V L, sun = SE * tau_soleil(3000);
  f vis = expf(-epaisseur_soleil(p + n * 6) * 0.8f);
  {
    V r = d + n * (2 * c);
    L += prof == 1 ? pixel(p + n * 3.f, r, 1e9f, V(0), false, R, max(emp0 * 3, 0.004f), &al) * F
                   : mix(V(0.95f, 0.95f, 0.95f) * 4.2f, V(0.35f, 0.55f, 0.95f) * 3.0f, sm(-0.05f, 0.25f, r.z)) * F;
  }
  {
    V h = norm(SD - d);
    f nh = max(0.f, dot(n, h));
    L += sun * (fresnel(max(0.f, -dot(d, h)), f0) * vis * (dot(n, SD) > 0 ? 1 : 0) *
                ((908.f / (8 * PI)) * powf(nh, 900.f) * 0.6f + (128.f / (8 * PI)) * powf(nh, 120.f) * 0.8f));
  }
  V s, T(1 - F);
  f lon = 0;
  bool sorti = false;
  refracte(d, n, 1 / IOR, s);
  V q = p - n * 1.2f;
  for (int b = 0; b < 7 && !sorti; b++) {
    f u = 0;
    for (int e = 0; e < 80; e++) {
      f D = -sdf_lettres(q + s * u);
      if (D < 0.06f) break;
      u += max(D * 0.96f, 0.2f);
      if (u > 1500) break;
    }
    q = q + s * u;
    lon += u;
    V m = normale_lettres(q) * -1.f;
    if (dot(m, s) > -0.005f) {
      q = q + m * 0.8f;
      if (dot(m, s) > 0.2f) {
        sorti = true;
        q = q - m * 2.f;
        break;
      }
      continue;
    }
    V o;
    if (refracte(s, m, IOR, o)) {
      T = T * (1 - fresnel(-dot(o, m), f0));
      s = o;
      q = q - m * 1.6f;
      sorti = true;
    } else {
      s = norm(s - m * (2 * dot(s, m)));
      q = q + m * 1.2f;
    }
  }
  T = T * expv(ABS * -lon);
  V E = sorti ? pixel(q, s, 1e9f, V(0), false, R, emp0 * (3.f + 16.f * sat(1 - c0 * fabsf(dot(s, d)))), &al) : V(0.55f, 0.68f, 0.9f) * 3.f;
  if (sorti) {
    f cs = max(0.f, dot(s, SD));
    E += sun * (min(6.f, 48.f * powf(cs, 300.f)) * vis);
  }
  L += E * T;
  if (VOILE > 0) {
    f v = VOILE * (1 - expf(-lon / 260.f));
    L = L * (1 - v) + V(0.97f, 0.985f, 1.0f) * (v * 0.30f * (sun.x + sun.y + sun.z) / 3);
  }
  prof--;
  return L;
}

int main() {
  setvbuf(stdout, nullptr, _IOLBF, 0);
  D q0 = omp_get_wtime();
  bruits();
  fprintf(stderr, "bruits %.1f s\n", omp_get_wtime() - q0);
  char mot[64];
  auto R = [&]() {
    double a = 0;
    if (scanf("%lf", &a) != 1) exit(0);
    return (f)a;
  };
  auto RV = [&]() {
    V a;
    a.x = R();
    a.y = R();
    a.z = R();
    return a;
  };
  auto MOT = [&]() {
    static char s[512];
    if (scanf("%511s", s) != 1) exit(0);
    return string(s);
  };
  uint32_t graine = 1;
  int spp = 1;
  vector<V> oc;
  vector<f> oz;
  bool grille = false;
  while (scanf("%63s", mot) == 1) {
    string s = mot;
    if (s == "taille") {
      W = R();
      H = R();
      oc.clear();
      oz.clear();
    } else if (s == "sol") {
      string n = MOT();
      f a = R(), b = R(), c = R();
      charger_sol(n.c_str(), a, b, c);
    } else if (s == "cap") {
      f a = R() * PI / 180;
      capc = cosf(a);
      caps = sinf(a);
    } else if (s == "soleil") {
      SD = norm(RV());
      SE = RV();
      grille = false;
    } else if (s == "couverture") {
      couv_a = R();
      couv_b = R();
      couv_y0 = R();
      couv_y1 = R();
      grille = false;
    } else if (s == "epais") {
      SIG = R();
      DUR = R();
      grille = false;
    } else if (s == "verre") {
      VERRE = R();
      IOR = R();
      ARR = R();
      VOILE = R();
      ABS = RV();
      OMBRE = R();
    } else if (s == "mat") {
      MATE = RV();
      SATIN = R();
      BRUME = R();
      TRANCHE = R();
    } else if (s == "etage") {
      BASE = R();
      grille = false;
    } else if (s == "amas") {
      AMH = R();
      AMX = R();
      AMY = R();
      AMSX = R();
      AMSY = R();
      grille = false;
    } else if (s == "air") {
      bM = R();
      amb_ciel = R();
    } else if (s == "camera") {
      for (Cam* c : {&c0, &c1}) {
        c->p = RV();
        c->r = RV();
        c->u = RV();
        c->d = RV();
        tx = R();
        ty = R();
      }
    } else if (s == "graine") graine = R();
    else if (s == "finesse") FINESSE = R();
    else if (s == "spp") spp = R();
    else if (s == "pas") pas_n = R();
    else if (s == "trainee") {
      tr.on = R() > 0;
      tr.p = RV();
      tr.r0 = R();
      tr.r1 = R();
      tr.lon = R();
      tr.dens = R();
    } else if (s == "lettres") {
      string n = MOT();
      let.o = RV();
      let.u = norm(RV());
      let.v = norm(RV());
      let.n = norm(RV());
      let.lu = R();
      let.lv = R();
      let.ep = R();
      FILE* F = fopen(n.c_str(), "rb");
      int e[2];
      if (!F || fread(e, 4, 2, F) != 2) exit(1);
      let.w = e[0];
      let.h = e[1];
      let.d.resize((size_t)e[0] * e[1]);
      if (fread(let.d.data(), 4, let.d.size(), F) != let.d.size()) exit(1);
      fclose(F);
    } else if (s == "plan") PLAN = R();
    else if (s == "objets") {
      string n = MOT();
      if (n == "-") {
        oc.clear();
        oz.clear();
        continue;
      }
      FILE* F = fopen(n.c_str(), "rb");
      int e[2];
      if (!F || fread(e, 4, 2, F) != 2 || e[0] != W || e[1] != H) {
        fprintf(stderr, "objets ?\n");
        exit(1);
      }
      oc.resize((size_t)W * H);
      oz.resize((size_t)W * H);
      if (fread(oc.data(), 12, oc.size(), F) != oc.size() || fread(oz.data(), 4, oz.size(), F) != oz.size()) exit(1);
      fclose(F);
    } else if (s == "image" || s == "panorama") {
      string n = MOT();
      D t0 = omp_get_wtime();
      if (!grille) {
        prep_couv();
        grilles();
        grille = true;
        fprintf(stderr, "grilles %.1f s\n", omp_get_wtime() - t0);
        t0 = omp_get_wtime();
      }
      vector<V> C((size_t)W * H);
      vector<f> A((size_t)W * H);
      f emp0 = 2 * tx / W;
      bool pano = s == "panorama";
#pragma omp parallel for schedule(dynamic, 1) collapse(2)
      for (int by = 0; by < (H + 15) / 16; by++)
        for (int bx = 0; bx < (W + 15) / 16; bx++)
          for (int y = by * 16; y < min(H, by * 16 + 16); y++)
            for (int x = bx * 16; x < min(W, bx * 16 + 16); x++) {
              size_t i = (size_t)y * W + x;
              Rng R{hach(i * 1973u + graine * 9277u)};
              V S;
              f al = 0;
              int sp = spp;
              if (let.w && !pano) {
                f t0 = 0;
                for (int e = 0; e < 5 && sp == spp; e++) {
                  f ox = e == 4 ? 0 : (e & 1) ? 0.75f : -0.75f, oy = e == 4 ? 0 : (e & 2) ? 0.75f : -0.75f;
                  V d = norm(mix(c0.d, c1.d, .5f) + mix(c0.r, c1.r, .5f) * ((2 * (x + .5f + ox) / W - 1) * tx) +
                             mix(c0.u, c1.u, .5f) * ((1 - 2 * (y + .5f + oy) / H) * ty));
                  f t = tracer_lettres(mix(c0.p, c1.p, .5f), d, 1e6f, emp0);
                  if (e && ((t > 0) != (t0 > 0) || fabsf(t - t0) > 14)) sp = max(spp, 10);
                  t0 = t;
                }
                if (sp == spp && t0 > 0) sp = max(spp, 5);
                if (FINESSE) {
                  bool v = false;
                  for (int e = 0; e < 5 && !v; e++) {
                    f tp = e / 4.f;
                    v = tracer_lettres(mix(c0.p, c1.p, tp),
                                       norm(mix(c0.d, c1.d, tp) + mix(c0.r, c1.r, tp) * ((2 * (x + .5f) / W - 1) * tx) +
                                            mix(c0.u, c1.u, tp) * ((1 - 2 * (y + .5f) / H) * ty)),
                                       1e6f, emp0) > 0;
                  }
                  if (v) sp = FINESSE;
                }
              }
              for (int e = 0; e < sp; e++) {
                f jx = sp > 1 ? R() : .5f, jy = sp > 1 ? R() : .5f, tp = sp > 1 ? (e + R()) / sp : R();
                V o = mix(c0.p, c1.p, tp), d;
                if (pano) {
                  f ph = ((x + .5f) / W - .5f) * 2 * PI, th = (y + .5f) / H * PI;
                  d = V(sinf(th) * cosf(ph), sinf(th) * sinf(ph), cosf(th));
                } else
                  d = norm(mix(c0.d, c1.d, tp) + mix(c0.r, c1.r, tp) * ((2 * (x + jx) / W - 1) * tx) +
                           mix(c0.u, c1.u, tp) * ((1 - 2 * (y + jy) / H) * ty));
                f z = 1e9f;
                V co;
                bool ob = false;
                if (!oz.empty() && oz[i] < 9e5f) {
                  z = oz[i];
                  co = oc[i];
                  ob = true;
                }
                f a;
                S += pixel(o, d, z, co, ob, R, pano ? 0.01f : emp0, &a);
                al += a;
              }
              C[i] = S * (1.f / sp);
              A[i] = al / sp;
            }
      FILE* F = fopen(n.c_str(), "wb");
      int e[2] = {W, H};
      fwrite(e, 4, 2, F);
      fwrite(C.data(), 12, C.size(), F);
      fwrite(A.data(), 4, A.size(), F);
      fclose(F);
      fprintf(stderr, "%s %.1f s\n", n.c_str(), omp_get_wtime() - t0);
      puts(n.c_str());
    }
  }
}
