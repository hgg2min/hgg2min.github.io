// Simulation de fumée (fluide incompressible, grille 3D) : vapeur des portes (1) et décollage (2)
#include <immintrin.h>
#include <omp.h>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cstring>
#include <vector>
#include <algorithm>
using namespace std;
typedef float f;
const f PI = 3.14159265f;
static int nx, ny, nz;
static f h;
static f ox, oy, oz;
static size_t N;
typedef __m256 Q;  // u v w densité température X Y Z (coordonnées transportées, pour le détail)
static vector<Q> A, B, C;
static inline size_t id(int i, int j, int k) { return ((size_t)k * ny + j) * nx + i; }
static inline Q lire(const vector<Q>& F, f x, f y, f z) {
  x = min(max(x, 0.f), nx - 1.001f);
  y = min(max(y, 0.f), ny - 1.001f);
  z = min(max(z, 0.f), nz - 1.001f);
  int i = x, j = y, k = z;
  f a = x - i, b = y - j, c = z - k;
  const Q* p = &F[id(i, j, k)];
  size_t s = nx, t = (size_t)nx * ny;
  Q va = _mm256_set1_ps(a), vb = _mm256_set1_ps(b), vc = _mm256_set1_ps(c);
  auto l = [](Q p, Q q, Q t) { return _mm256_fmadd_ps(t, _mm256_sub_ps(q, p), p); };
  return l(l(l(p[0], p[1], va), l(p[s], p[s + 1], va), vb), l(l(p[t], p[t + 1], va), l(p[t + s], p[t + s + 1], va), vb), vc);
}
struct Niv {
  int x, y, z;
  vector<f> p, q, b, ic;
  vector<uint8_t> s;
  size_t i(int a, int c, int d) const { return ((size_t)(d + 1) * (y + 2) + c + 1) * (x + 2) + a + 1; }
};
static vector<Niv> L;
static void compter(Niv& n) {
#pragma omp parallel for
  for (int k = 0; k < n.z; k++)
    for (int j = 0; j < n.y; j++)
      for (int i = 0; i < n.x; i++) {
        size_t c = n.i(i, j, k);
        if (n.s[c]) {
          n.ic[c] = 0;
          continue;
        }
        int m = 0;
        size_t a = n.x + 2, b = a * (n.y + 2);
        for (size_t v : {c - 1, c + 1, c - a, c + a, c - b, c + b}) m += !n.s[v];
        if (m) m += (i == 0) + (i == n.x - 1) + (j == 0) + (j == n.y - 1) + (k == n.z - 1);
        n.ic[c] = m ? 1.f / m : 0;
      }
}
// bords ouverts : pression nulle exactement sur la face du bord, à tous les niveaux
static void bords(Niv& n) {
  for (int k = 0; k < n.z; k++) {
    for (int j = 0; j < n.y; j++) {
      n.p[n.i(-1, j, k)] = -n.p[n.i(0, j, k)];
      n.p[n.i(n.x, j, k)] = -n.p[n.i(n.x - 1, j, k)];
    }
    for (int i = -1; i <= n.x; i++) {
      n.p[n.i(i, -1, k)] = -n.p[n.i(i, 0, k)];
      n.p[n.i(i, n.y, k)] = -n.p[n.i(i, n.y - 1, k)];
    }
  }
  for (int j = -1; j <= n.y; j++)
    for (int i = -1; i <= n.x; i++) n.p[n.i(i, j, n.z)] = -n.p[n.i(i, j, n.z - 1)];
}
static void sansbords(Niv& n) {
  for (int k = -1; k <= n.z; k++)
    for (int j = -1; j <= n.y; j++)
      for (int i = -1; i <= n.x; i++)
        if (i < 0 || j < 0 || k < 0 || i == n.x || j == n.y || k == n.z) n.p[n.i(i, j, k)] = 0;
        else if (i == 0 && n.x > 1) i = n.x - 1;
}
static void lisser(Niv& n, int it) {
  size_t a = n.x + 2, b = a * (n.y + 2);
  for (int t = 0; t < it; t++) {
#pragma omp parallel for
    for (int k = 0; k < n.z; k++)
      for (int j = 0; j < n.y; j++) {
        size_t c = n.i(0, j, k);
        const f *p = &n.p[c], *B = &n.b[c], *ic = &n.ic[c];
        f* q = &n.q[c];
#pragma omp simd
        for (int i = 0; i < n.x; i++) {
          f s = (p[i - 1] + p[i + 1] + p[i - (long)a] + p[i + (long)a] + p[i - (long)b] + p[i + (long)b] - B[i]) * ic[i];
          q[i] = (ic[i] > 0 ? p[i] + 0.86f * (s - p[i]) : 0.f);
        }
      }
    swap(n.p, n.q);
  }
}
static void cycle(int l) {
  Niv& n = L[l];
  if (l == (int)L.size() - 1) {
    lisser(n, 40);
    return;
  }
  lisser(n, 3);
  Niv& m = L[l + 1];
  size_t a = n.x + 2, b = a * (n.y + 2);
  fill(m.p.begin(), m.p.end(), 0.f);
#pragma omp parallel for
  for (int k = 0; k < m.z; k++)
    for (int j = 0; j < m.y; j++)
      for (int i = 0; i < m.x; i++) {
        f s = 0;
        for (int e = 0; e < 8; e++) {
          size_t c = n.i(2 * i + (e & 1), 2 * j + ((e >> 1) & 1), 2 * k + (e >> 2));
          if (n.ic[c] > 0) s += n.b[c] - (n.p[c - 1] + n.p[c + 1] + n.p[c - a] + n.p[c + a] + n.p[c - b] + n.p[c + b] - n.p[c] / n.ic[c]);
        }
        m.b[m.i(i, j, k)] = s * 0.5f;
      }
  cycle(l + 1);
  bords(m);
#pragma omp parallel for
  for (int k = 0; k < n.z; k++)
    for (int j = 0; j < n.y; j++)
      for (int i = 0; i < n.x; i++) {
        size_t c = n.i(i, j, k);
        if (n.ic[c] <= 0) continue;
        int X = i >> 1, Y = j >> 1, Z = k >> 1, dx = (i & 1) ? 1 : -1, dy = (j & 1) ? 1 : -1, dz = (k & 1) ? 1 : -1;
        f v = 0, w = 0;
        for (int e = 0; e < 8; e++) {
          size_t q = m.i(X + ((e & 1) ? dx : 0), Y + ((e & 2) ? dy : 0), Z + ((e & 4) ? dz : 0));
          f g = ((e & 1) ? 0.25f : 0.75f) * ((e & 2) ? 0.25f : 0.75f) * ((e & 4) ? 0.25f : 0.75f);
          if (m.s[q]) continue;
          v += g * m.p[q];
          w += g;
        }
        n.p[c] += w > 0 ? v / w : 0;
      }
  lisser(n, 3);
}

// gradient conjugué préconditionné par le multigrille (converge même près des parois minces)
static vector<f> PX, PR, PD, PQ;
static double som(const vector<f>& a, const vector<f>& b) {
  double s = 0;
#pragma omp parallel for reduction(+ : s)
  for (size_t i = 0; i < a.size(); i++) s += (double)a[i] * b[i];
  return s;
}
static void appl(Niv& n, const vector<f>& p, vector<f>& q) {
  size_t a = n.x + 2, b = a * (n.y + 2);
#pragma omp parallel for
  for (int k = 0; k < n.z; k++)
    for (int j = 0; j < n.y; j++) {
      size_t c0 = n.i(0, j, k);
      for (int i = 0; i < n.x; i++) {
        size_t c = c0 + i;
        q[c] = n.ic[c] > 0 ? p[c - 1] + p[c + 1] + p[c - a] + p[c + a] + p[c - b] + p[c + b] - p[c] / n.ic[c] : 0;
      }
    }
}
static void resoudre(Niv& n, int it) {
  size_t S = n.p.size();
  if (PX.size() != S) {
    PX.assign(S, 0);
    PR.assign(S, 0);
    PD.assign(S, 0);
    PQ.assign(S, 0);
  }
#pragma omp parallel for
  for (size_t i = 0; i < S; i++)
    if (n.ic[i] <= 0) {
      PX[i] = 0;
      n.b[i] = 0;
    }
  appl(n, PX, PQ);
#pragma omp parallel for
  for (size_t i = 0; i < S; i++) {
    PR[i] = n.b[i] - PQ[i];
    n.b[i] = PR[i];
    n.p[i] = 0;
  }
  cycle(0);
  PD = n.p;
  double rz = som(PR, n.p);
  for (int t = 0; t < it; t++) {
    appl(n, PD, PQ);
    double dq = som(PD, PQ);
    if (fabs(dq) < 1e-20) break;
    f al = rz / dq;
#pragma omp parallel for
    for (size_t i = 0; i < S; i++) {
      PX[i] += al * PD[i];
      PR[i] -= al * PQ[i];
    }
    if (t == it - 1) break;
#pragma omp parallel for
    for (size_t i = 0; i < S; i++) {
      n.b[i] = PR[i];
      n.p[i] = 0;
    }
    cycle(0);
    double num = 0, nrz = 0;
#pragma omp parallel for reduction(+ : num, nrz)
    for (size_t i = 0; i < S; i++) {
      num += -(double)n.p[i] * al * PQ[i];
      nrz += (double)n.p[i] * PR[i];
    }
    f be = num / rz;
    if (be < 0) be = 0;
    rz = nrz;
#pragma omp parallel for
    for (size_t i = 0; i < S; i++) PD[i] = n.p[i] + be * PD[i];
  }
  n.p = PX;
}
static uint32_t gr = 1;
static inline f al() {
  gr = gr * 747796405u + 2891336453u;
  uint32_t w = ((gr >> ((gr >> 28) + 4)) ^ gr) * 277803737u;
  w = (w >> 22) ^ w;
  return (w >> 8) * (1.f / 16777216.f);
}
static inline uint32_t hc(uint32_t a) {
  a ^= a >> 16;
  a *= 0x7feb352du;
  a ^= a >> 15;
  a *= 0x846ca68bu;
  a ^= a >> 16;
  return a;
}
static f bv(int i, int j, int k, int s) { return (hc(i * 73856093 ^ j * 19349663 ^ k * 83492791 ^ s * 961748927) & 0xffff) / 32767.5f - 1; }
static f bruit(f x, f y, f z, int s) {
  int i = floorf(x), j = floorf(y), k = floorf(z);
  f a = x - i, b = y - j, c = z - k;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  c = c * c * (3 - 2 * c);
  f o = 0;
  for (int e = 0; e < 8; e++)
    o += bv(i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2), s) * ((e & 1) ? a : 1 - a) * ((e & 2) ? b : 1 - b) * ((e & 4) ? c : 1 - c);
  return o;
}
static inline f sm(f a, f b, f x) {
  x = min(max((x - a) / (b - a), 0.f), 1.f);
  return x * x * (3 - 2 * x);
}
// ---- mouvement imposé
static int scen;
static f angle(f t) {
  if (scen == 1) {
    f x = min(max((t + 0.15f) / 3.4f, 0.f), 1.f);
    return 62 * x * x * (1.9f - 0.9f * x);
  }
  return 97;
}
static f zfus(f t) { return scen == 2 ? -75 + (t > 0 ? 0.5f * 21.0f * t * t : 0) : -75; }  // base des tuyères
static f vfus(f t) { return scen == 2 && t > 0 ? 21.0f * t : 0; }
static inline f sat01(f x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
struct Src {
  bool on;
  f u, v, w, d, T, e;
};
static bool solide(f x, f y, f z, f t, f& sw) {
  sw = 0;
  f r = sqrtf(x * x + y * y);
  if (z < 0 && (r > 7.6f)) return true;
  f zb = zfus(t);
  if (z > zb + 1.2f && z < zb + 70) {
    f q = z - zb, R = q < 57 ? (q < 11 ? 2.3f : 1.85f) : q < 64.5f ? 2.62f : 2.62f * sqrtf(max(0.f, 1 - (q - 64.5f) / 5.6f));
    if (r < R) {
      sw = 0.12f * vfus(t);
      return true;
    }
  }
  f a = angle(t) * PI / 180;
  for (int s = -1; s <= 1; s += 2) {
    f X = (x * s + 0) - 8.9f, Z = z + 0.35f;
    X = -X;
    f c = cosf(a), n = sinf(a);
    f u = X * c + Z * n, v = -X * n + Z * c;
    if (u > -0.1f && u < 8.95f && v < 0.05f && v > -2.0f && fabsf(y) < 8.85f) return true;
  }
  return false;
}
static Src source(f x, f y, f z, f t) {
  Src s = {false};
  f r = sqrtf(x * x + y * y);
  if (scen == 1) {  // vapeur froide : sous les portes, puis par les joints tout autour
    if (z < -1.6f && z > -3.4f && r < 7.4f) {
      f n = 0.6f + 0.55f * bruit(x * 0.9f, y * 0.9f, t * 2.2f, 3);
      s = {
          true, 1.6f * bruit(x * 0.8f, y * 0.8f, t * 2, 4), 1.6f * bruit(x * 0.8f, y * 0.8f, t * 2, 5), 4.0f + 4.0f * n, max(0.f, n), 0.45f,
          0.f};
      return s;
    }
    f mx = max(fabsf(x), fabsf(y)), q = fabsf(mx - 9.55f);
    f p = sm(-0.75f, -0.1f, t);
    if (p > 0 && q < 0.36f && z > 0 && z < 0.75f) {
      bool X = fabsf(x) > fabsf(y);
      f a = X ? y : x;
      f n = 0.35f + 1.0f * bruit(a * 0.75f, X ? (x > 0 ? 3.f : 8.f) : (y > 0 ? 13.f : 19.f), t * 1.4f, 11) +
            0.4f * bruit(a * 2.3f, X ? 5.f : 9.f, t * 4.f, 12);
      if (n > 0.05f) {
        f o = 5.5f * n + 1.5f;
        f sx = x > 0 ? 1 : -1, sy = y > 0 ? 1 : -1;
        s = {true,
             X ? sx * o : 1.5f * bruit(a, 2, t * 3, 14),
             X ? 1.5f * bruit(a, 4, t * 3, 15) : sy * o,
             3.2f * n + 0.6f,
             min(1.f, 1.2f * n) * p,
             0.35f,
             0.3f * p};
      }
    }
    return s;
  }
  f zb = zfus(t);
  f p = sm(-0.05f, 0.35f, t);
  if (zb < 1.5f && z < -1.0f && z > -3.6f && r < 7.5f && r > 1.7f && p > 0) {
    f n = 0.75f + 0.5f * bruit(x * 0.6f, y * 0.6f, t * 6, 3);
    f an = atan2f(y, x);
    f lob = 1 + 0.35f * bruit(cosf(an) * 1.8f, sinf(an) * 1.8f, t * 3.0f, 9);
    f m = 1 + 0.5f * bruit(x * 0.9f, y * 0.9f, t * 11, 31) + 0.35f * bruit(x * 1.9f, y * 1.9f, t * 17, 32);
    s = {true,
         9 * bruit(x * 0.5f, y * 0.5f, t * 5, 4) + 7 * bruit(x * 1.4f, y * 1.4f, t * 13, 33),
         9 * bruit(x * 0.5f, y * 0.5f, t * 5, 5) + 7 * bruit(x * 1.4f, y * 1.4f, t * 13, 34),
         p * (13 + 20 * sm(0.3f, 1.8f, t)) * n * lob * m,
         sat01(0.35f + 0.8f * m),
         m,
         2.0f * p};
    return s;
  }
  // carneaux : les gaz sont chassés au ras du sol, entre les deux portes levées
  {
    f q = sm(0.10f, 0.9f, t) * (1 + 0.45f * sm(2.45f, 2.9f, t)) * (1 - 0.6f * sm(3.5f, 4.3f, t));
    f Y = fabsf(y);
    if (q > 0 && fabsf(x) < 8.2f && Y > 8.2f && Y < 11.2f && z > 0 && z < 3.3f) {
      f k = y > 0 ? 1 : -1, n = 0.8f + 0.45f * bruit(x * 0.35f, k * 7, t * 4, 21) + 0.35f * bruit(x * 0.9f, z * 0.9f + k * 9, t * 9, 22);
      f m = 1 + 0.55f * bruit(x * 0.8f, z * 0.8f + k * 4, t * 11, 25) + 0.35f * bruit(x * 1.7f, z * 1.7f, t * 17 + k, 26);
      s = {true,
           12 * bruit(x * 0.4f, z * 0.5f + k * 5, t * 5, 23) + 8 * bruit(x * 1.2f, z * 1.2f + k * 5, t * 13, 27) + x * 0.6f,
           k * q * 27 * n * m,
           q * (4.5f + 9 * bruit(x * 0.5f, k * 3, t * 5, 24) + 7 * bruit(x * 1.3f, z + k * 3, t * 12, 28)),
           sat01(0.35f + 0.8f * m),
           0.75f * m,
           2.2f * q};
      return s;
    }
  }
  if (zb > -8) {
    f q = zb - z;
    f R = 1.7f + 0.075f * max(q, 0.f);
    if (q > 0.2f && q < min(zb + 12.f, 40.f) && r < R * 1.15f && (z > 0 || r < 7.4f)) {
      f k = expf(-q / 45.f);
      s = {true,
           9 * bruit(x * 0.6f, y * 0.6f, z * 0.3f + t * 30, 6),
           9 * bruit(x * 0.6f, y * 0.6f, z * 0.3f + t * 30, 7),
           -78 * k + vfus(t) * 0.2f,
           0.85f * sm(6.f, 30.f, q + max(0.f, 14.f - zb)),
           1,
           5.f};
    }
  }
  return s;
}

static inline void rot(f x, f y, f z, f t, f fq, int s, f* o) {
  const f e = 0.25f;
  auto A = [&](f a, f b, f c, int k) { return bruit(a, b, c, s + k); };
  x *= fq;
  y *= fq;
  z *= fq;
  f w = t;
  f a1 = A(x, y + e, z + w, 2) - A(x, y - e, z + w, 2), a2 = A(x, y, z + e + w, 1) - A(x, y, z - e + w, 1),
    b1 = A(x, y, z + e + w, 0) - A(x, y, z - e + w, 0), b2 = A(x + e, y, z + w, 2) - A(x - e, y, z + w, 2),
    c1 = A(x + e, y, z + w, 1) - A(x - e, y, z + w, 1), c2 = A(x, y + e, z + w, 0) - A(x, y - e, z + w, 0);
  o[0] += (a1 - a2);
  o[1] += (b1 - b2);
  o[2] += (c1 - c2);
}
int main(int c, char** v) {
  scen = atoi(v[1]);
  const char* dos = v[2];
  f taille = atof(v[3]);
  f t0 = atof(v[4]), t1 = atof(v[5]);
  int fps = 30, sous = atoi(v[6]);
  if (scen == 1) {
    ox = -13;
    oy = -13;
    oz = -4;
    nx = 26 / taille;
    ny = nx;
    nz = 20 / taille;
  } else {
    ox = -42;
    oy = -42;
    oz = -4.5f;
    nx = 84 / taille;
    ny = nx;
    nz = 54 / taille;
  }
  const int m = 32;
  nx = (nx + m - 1) / m * m;
  ny = (ny + m - 1) / m * m;
  nz = (nz + m / 2 - 1) / (m / 2) * (m / 2);
  h = taille;
  N = (size_t)nx * ny * nz;
  ox = -nx * h / 2;
  oy = -ny * h / 2;
  A.resize(N);
  B.resize(N);
  C.resize(N);
  fprintf(stderr, "%d x %d x %d = %.1f M\n", nx, ny, nz, N / 1e6);
  for (int a = nx, b = ny, d = nz; a >= 4 && b >= 4 && d >= 4 && L.size() < 5; a /= 2, b /= 2, d /= 2) {
    Niv n;
    n.x = a;
    n.y = b;
    n.z = d;
    size_t s = (size_t)(a + 2) * (b + 2) * (d + 2);
    n.p.assign(s, 0);
    n.q.assign(s, 0);
    n.b.assign(s, 0);
    n.ic.assign(s, 0);
    n.s.assign(s, 0);
    L.push_back(move(n));
  }
#pragma omp parallel for
  for (int k = 0; k < nz; k++)
    for (int j = 0; j < ny; j++)
      for (int i = 0; i < nx; i++)
        A[id(i, j, k)] = _mm256_setr_ps(0, 0, 0, 0, 0, ox + (i + .5f) * h, oy + (j + .5f) * h, oz + (k + .5f) * h);
  f dt = 1.f / fps / sous;
  vector<f> sv(N), fond((size_t)nx * ny);
  vector<uint8_t> so(N);
  vector<Src> src;
  int img = 0;
  double T0 = omp_get_wtime();
  vector<f> fu((size_t)(nx + 1) * ny * nz), fv((size_t)nx * (ny + 1) * nz), fw((size_t)nx * ny * (nz + 1)), du = fu, dv = fv, dw = fw,
                                                                                                            om(N);
  auto iu = [&](int i, int j, int k) { return ((size_t)k * ny + j) * (nx + 1) + i; };
  auto iv = [&](int i, int j, int k) { return ((size_t)k * (ny + 1) + j) * nx + i; };
  auto iw = [&](int i, int j, int k) { return ((size_t)k * ny + j) * nx + i; };
  int etapes = lroundf((t1 - t0) / dt);
  for (int e = 0; e <= etapes; e++) {
    f t = t0 + e * dt;
    f vx = scen == 1 ? 1.5f : 2.0f, vy = scen == 1 ? 0.8f : 1.0f;
    // solides et sources
    Niv& n = L[0];
    fill(n.b.begin(), n.b.end(), 0.f);
#pragma omp parallel for schedule(dynamic, 2)
    for (int k = 0; k < nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++) {
          f x = ox + (i + .5f) * h, y = oy + (j + .5f) * h, z = oz + (k + .5f) * h;
          size_t q = id(i, j, k);
          f sw;
          bool s = solide(x, y, z, t, sw);
          so[q] = s;
          sv[q] = sw;
          n.s[n.i(i, j, k)] = s;
          f* a = (f*)&A[q];
          if (s) {
            a[0] = a[1] = 0;
            a[2] = sw;
            a[3] = 0;
            a[4] = 0;
          } else {
            Src r = source(x, y, z, t);
            if (r.on) {
              f m = min(1.f, dt * 40);
              a[0] += (r.u - a[0]) * m;
              a[1] += (r.v - a[1]) * m;
              a[2] += (r.w - a[2]) * m;
              a[3] = max(a[3], r.d);
              a[4] = max(a[4], r.T);
              a[5] = x;
              a[6] = y;
              a[7] = z - 0.25f * r.w * dt;
              n.b[n.i(i, j, k)] = -r.e * h * h / 1.f;
            }
          }
        }
#pragma omp parallel for
    for (int j = 0; j < ny; j++)
      for (int i = 0; i < nx; i++) {
        f x = ox + (i + .5f) * h, y = oy + (j + .5f) * h;
        Src r = source(x, y, scen == 1 ? -2.5f : -2.3f, t);
        fond[(size_t)j * nx + i] = r.on ? max(r.w, 0.f) : 0.f;
      }
    // poussée d'Archimède, tourbillons entretenus
#pragma omp parallel for
    for (int k = 0; k < nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++) {
          size_t q = id(i, j, k);
          if (!i || !j || !k || i == nx - 1 || j == ny - 1 || k == nz - 1) {
            om[q] = 0;
            continue;
          }
          const f *a = (f*)&A[q - 1], *b = (f*)&A[q + 1], *c = (f*)&A[q - nx], *d = (f*)&A[q + nx], *u = (f*)&A[q - (size_t)nx * ny],
                  *w = (f*)&A[q + (size_t)nx * ny];
          f X = (d[2] - c[2]) - (w[1] - u[1]), Y = (w[0] - u[0]) - (b[2] - a[2]), Z = (b[1] - a[1]) - (d[0] - c[0]);
          om[q] = sqrtf(X * X + Y * Y + Z * Z) * 0.5f / h;
        }
    f eps = scen == 1 ? 0.45f : 0.75f;
    if (getenv("EPS")) eps = atof(getenv("EPS"));
#pragma omp parallel for
    for (int k = 0; k < nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++) {
          size_t q = id(i, j, k);
          B[q] = _mm256_setzero_ps();
          if (so[q] || !i || !j || !k || i == nx - 1 || j == ny - 1 || k == nz - 1) continue;
          f* p = (f*)&A[q];
          f de = p[3];
          if (de < 0.002f && om[q] < 0.05f) continue;
          size_t s = nx, r = (size_t)nx * ny;
          f gx = om[q + 1] - om[q - 1], gy = om[q + s] - om[q - s], gz = om[q + r] - om[q - r];
          f l = sqrtf(gx * gx + gy * gy + gz * gz) + 1e-6f;
          gx /= l;
          gy /= l;
          gz /= l;
          const f *a = (f*)&A[q - 1], *b = (f*)&A[q + 1], *c = (f*)&A[q - s], *d = (f*)&A[q + s], *u = (f*)&A[q - r], *w = (f*)&A[q + r];
          f X = ((d[2] - c[2]) - (w[1] - u[1])) * .5f / h, Y = ((w[0] - u[0]) - (b[2] - a[2])) * .5f / h,
            Z = ((b[1] - a[1]) - (d[0] - c[0])) * .5f / h;
          f kf = dt * eps * h * min(1.f, de * 3 + 0.1f) * 3;
          f nu = (gy * Z - gz * Y) * kf, nv = (gz * X - gx * Z) * kf, nw = (gx * Y - gy * X) * kf;
          f li = 6;
          nu = min(max(nu, -li), li);
          nv = min(max(nv, -li), li);
          nw = min(max(nw, -li), li);
          ((f*)&B[q])[0] = nu;
          ((f*)&B[q])[1] = nv;
          ((f*)&B[q])[2] = nw;
        }
#pragma omp parallel for
    for (size_t q = 0; q < N; q++) {
      f* p = (f*)&A[q];
      if (so[q]) continue;
      f* b = (f*)&B[q];
      if (p[3] > 0.04f) {
        int i = q % nx, j = (q / nx) % ny, k = q / ((size_t)nx * ny);
        f X = ox + i * h, Y = oy + j * h, Z = oz + k * h;
        f o1[3] = {0, 0, 0}, o2[3] = {0, 0, 0};
        rot(X, Y, Z, t * 2.0f, scen == 1 ? 0.9f : 0.30f, 40, o1);
        rot(X, Y, Z, t * 3.5f, scen == 1 ? 1.9f : 0.62f, 50, o2);
        static const f TU = getenv("TU") ? atof(getenv("TU")) : 1.0f;
        f am = dt * (scen == 1 ? 7.f : 30.f) * TU * min(1.f, p[3] * 2.5f);
        for (int e = 0; e < 3; e++) p[e] += am * (o1[e] + 0.9f * o2[e]);
      }
      p[0] += b[0];
      p[1] += b[1];
      p[2] += b[2];
      p[2] += dt * (scen == 1 ? 3.2f * p[4] - 1.5f * p[3] : 7.0f * p[4] - 4.5f * p[3]);
      p[4] *= 1 - dt * 0.55f;
      p[3] *= 1 - dt * (scen == 1 ? 0.22f : 0.05f);
      f m = dt * 0.12f;
      p[0] += (vx - p[0]) * m;
      p[1] += (vy - p[1]) * m;
      int i = q % nx, j = (q / nx) % ny, k = q / ((size_t)nx * ny);
      f re = dt * (scen == 1 ? 3.0f : 4.0f);
      p[5] += (ox + (i + .5f) * h - p[5]) * re;
      p[6] += (oy + (j + .5f) * h - p[6]) * re;
      p[7] += (oz + (k + .5f) * h - p[7]) * re;
    }
    // projection : vitesse sans compression, bords ouverts sauf le sol
    auto F = [&](size_t q, int c) { return ((f*)&A[q])[c]; };
#pragma omp parallel for
    for (int k = 0; k < nz; k++) {
      for (int j = 0; j < ny; j++)
        for (int i = 0; i <= nx; i++) {
          size_t a = iu(i, j, k);
          f x;
          if (i == 0) x = F(id(0, j, k), 0);
          else if (i == nx) x = F(id(nx - 1, j, k), 0);
          else {
            size_t q = id(i, j, k);
            bool S = so[q], T = so[q - 1];
            if (S || T) {
              fu[a] = 0;
              du[a] = S && T ? 0 : F(S ? q - 1 : q, 0);
              continue;
            }
            x = .5f * (F(q, 0) + F(q - 1, 0));
          }
          fu[a] = x;
          du[a] = x;
        }
      for (int j = 0; j <= ny; j++)
        for (int i = 0; i < nx; i++) {
          size_t a = iv(i, j, k);
          f x;
          if (j == 0) x = F(id(i, 0, k), 1);
          else if (j == ny) x = F(id(i, ny - 1, k), 1);
          else {
            size_t q = id(i, j, k);
            bool S = so[q], T = so[q - nx];
            if (S || T) {
              fv[a] = 0;
              dv[a] = S && T ? 0 : F(S ? q - nx : q, 1);
              continue;
            }
            x = .5f * (F(q, 1) + F(q - nx, 1));
          }
          fv[a] = x;
          dv[a] = x;
        }
    }
    size_t r = (size_t)nx * ny;
#pragma omp parallel for
    for (int k = 0; k <= nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++) {
          size_t a = iw(i, j, k);
          f x;
          if (k == 0) {
            size_t q = id(i, j, 0);
            fw[a] = so[q] ? 0 : fond[(size_t)j * nx + i];
            dw[a] = so[q] ? 0 : F(q, 2);
            continue;
          } else if (k == nz) x = F(id(i, j, nz - 1), 2);
          else {
            size_t q = id(i, j, k);
            bool S = so[q], T = so[q - r];
            if (S || T) {
              fw[a] = S ? sv[q] : sv[q - r];
              dw[a] = S && T ? fw[a] : F(S ? q - r : q, 2);
              continue;
            }
            x = .5f * (F(q, 2) + F(q - r, 2));
          }
          fw[a] = x;
          dw[a] = x;
        }
#pragma omp parallel for
    for (int j = 0; j < ny; j++)
      for (int i = 0; i < nx; i++) n.s[n.i(i, j, -1)] = 1;
#pragma omp parallel for
    for (int k = 0; k < nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++) {
          size_t q = n.i(i, j, k);
          if (n.s[q]) {
            n.b[q] = 0;
            n.p[q] = 0;
            continue;
          }
          n.b[q] +=
              h * (fu[iu(i + 1, j, k)] - fu[iu(i, j, k)] + fv[iv(i, j + 1, k)] - fv[iv(i, j, k)] + fw[iw(i, j, k + 1)] - fw[iw(i, j, k)]);
        }
    compter(n);
    for (size_t l = 1; l < L.size(); l++) {
      Niv &g = L[l - 1], &m = L[l];
      fill(m.s.begin(), m.s.end(), 0);
#pragma omp parallel for
      for (int k = 0; k < m.z; k++)
        for (int j = 0; j < m.y; j++)
          for (int i = 0; i < m.x; i++) {
            int s = 0;
            for (int e = 0; e < 8; e++) s += g.s[g.i(2 * i + (e & 1), 2 * j + ((e >> 1) & 1), 2 * k + (e >> 2))];
            m.s[m.i(i, j, k)] = s >= 5;
          }
      for (int j = 0; j < m.y; j++)
        for (int i = 0; i < m.x; i++) m.s[m.i(i, j, -1)] = 1;
      compter(m);
    }
    auto res = [&]() {
      double x = 0, mx = 0;
      size_t a = nx + 2, b = a * (ny + 2);
      for (int k = 0; k < nz; k++)
        for (int j = 0; j < ny; j++)
          for (int i = 0; i < nx; i++) {
            size_t c = n.i(i, j, k);
            if (n.ic[c] <= 0) continue;
            double r = n.b[c] - (n.p[c - 1] + n.p[c + 1] + n.p[c - a] + n.p[c + a] + n.p[c - b] + n.p[c + b] - n.p[c] / n.ic[c]);
            x += r * r;
            mx = max(mx, fabs(r));
          }
      fprintf(stderr, "%.3g(%.2g) ", sqrt(x / N), mx);
    };
    bool deb = getenv("DEB") && e % 12 == 0;
    if (deb) res();
    static vector<f> bs;
    if (deb) bs = n.b;
    resoudre(n, 4);
    if (deb) {
      n.b = bs;
      res();
    }
    bords(n);
#pragma omp parallel for
    for (int k = 0; k < nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i <= nx; i++) {
          size_t q = n.i(i, j, k);
          if ((i < nx && n.s[q]) || (i > 0 && n.s[q - 1])) continue;
          fu[iu(i, j, k)] -= (n.p[q] - n.p[q - 1]) / h;
        }
    {
      size_t a = nx + 2;
#pragma omp parallel for
      for (int k = 0; k < nz; k++)
        for (int j = 0; j <= ny; j++)
          for (int i = 0; i < nx; i++) {
            size_t q = n.i(i, j, k);
            if ((j < ny && n.s[q]) || (j > 0 && n.s[q - a])) continue;
            fv[iv(i, j, k)] -= (n.p[q] - n.p[q - a]) / h;
          }
      size_t b = a * (ny + 2);
#pragma omp parallel for
      for (int k = 0; k <= nz; k++)
        for (int j = 0; j < ny; j++)
          for (int i = 0; i < nx; i++) {
            size_t q = n.i(i, j, k);
            if ((k < nz && n.s[q]) || n.s[q - b]) continue;
            fw[iw(i, j, k)] -= (n.p[q] - n.p[q - b]) / h;
          }
    }
    sansbords(n);
#pragma omp parallel for
    for (int k = 0; k < nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++) {
          size_t q = id(i, j, k);
          if (so[q]) continue;
          f* a = (f*)&A[q];
          size_t x = iu(i, j, k), y = iv(i, j, k), y1 = iv(i, j + 1, k), z = iw(i, j, k), z1 = iw(i, j, k + 1);
          static const f m = getenv("FL") ? atof(getenv("FL")) : 0.97f;
          a[0] = m * (a[0] + .5f * (fu[x] - du[x] + fu[x + 1] - du[x + 1])) + (1 - m) * .5f * (fu[x] + fu[x + 1]);
          a[1] = m * (a[1] + .5f * (fv[y] - dv[y] + fv[y1] - dv[y1])) + (1 - m) * .5f * (fv[y] + fv[y1]);
          a[2] = m * (a[2] + .5f * (fw[z] - dw[z] + fw[z1] - dw[z1])) + (1 - m) * .5f * (fw[z] + fw[z1]);
        }
    if (getenv("DEB") && e % 12 == 0) {
      double mx = 0, dv0 = 0, dv1 = 0;
      for (int k = 0; k < nz; k++)
        for (int j = 0; j < ny; j++)
          for (int i = 0; i < nx; i++) {
            size_t q = id(i, j, k);
            f* a = (f*)&A[q];
            if (so[q]) continue;
            mx = max(mx, (double)sqrtf(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]));
            double x = (du[iu(i + 1, j, k)] - du[iu(i, j, k)] + dv[iv(i, j + 1, k)] - dv[iv(i, j, k)] + dw[iw(i, j, k + 1)] -
                        dw[iw(i, j, k)]) /
                       h,
                   y = (fu[iu(i + 1, j, k)] - fu[iu(i, j, k)] + fv[iv(i, j + 1, k)] - fv[iv(i, j, k)] + fw[iw(i, j, k + 1)] -
                        fw[iw(i, j, k)]) /
                       h;
            dv0 += x * x;
            dv1 += y * y;
          }
      fprintf(stderr, "e%d t%.3f vmax %.1f div avant %.3f apres %.3f\n", e, t, mx, sqrt(dv0 / N), sqrt(dv1 / N));
    }
    // sortie
    if (e % sous == 0) {
      char nom[256];
      snprintf(nom, 256, "%s/f%03d.vol", dos, img++);
      FILE* o = fopen(nom, "wb");
      int en[3] = {nx, ny, nz};
      f fl[4] = {ox, oy, oz, h};
      fwrite(en, 4, 3, o);
      fwrite(fl, 4, 4, o);
      vector<uint8_t> d(N);
#pragma omp parallel for
      for (size_t q = 0; q < N; q++) d[q] = (uint8_t)(min(1.f, max(0.f, ((f*)&A[q])[3])) * 255 + 0.5f);
      fwrite(d.data(), 1, N, o);
      int a = nx / 2, b = ny / 2, g = nz / 2;
      vector<int16_t> w((size_t)a * b * g * 4);
#pragma omp parallel for
      for (int k = 0; k < g; k++)
        for (int j = 0; j < b; j++)
          for (int i = 0; i < a; i++) {
            f x[4] = {0, 0, 0, 0}, P[3] = {ox + (2 * i + 1) * h, oy + (2 * j + 1) * h, oz + (2 * k + 1) * h};
            for (int e = 0; e < 8; e++) {
              const f* q = (f*)&A[id(2 * i + (e & 1), 2 * j + ((e >> 1) & 1), 2 * k + (e >> 2))];
              x[0] += q[5];
              x[1] += q[6];
              x[2] += q[7];
              x[3] += q[4];
            }
            int16_t* y = &w[(((size_t)k * b + j) * a + i) * 4];
            for (int c = 0; c < 3; c++) y[c] = (int16_t)min(32000.f, max(-32000.f, (x[c] / 8 - P[c]) * 256));
            y[3] = (int16_t)(min(1.f, x[3] / 8) * 32000);
          }
      fwrite(w.data(), 2, w.size(), o);
      fclose(o);
      if (img % 10 == 1) fprintf(stderr, "image %d  t=%.2f  %.0f s\n", img, t, omp_get_wtime() - T0);
    }
    // transport (MacCormack) ; ce qui entre par les bords est de l'air propre
    f s = dt / h;
    auto dehors = [&](f x, f y, f z) { return x < 0 || y < 0 || z < 0 || x > nx - 1 || y > ny - 1 || z > nz - 1; };
    auto propre = [&](int i, int j, int k, f x, f y, f z) {
      bool fd = z < 0 && x >= 0 && y >= 0 && x <= nx - 1 && y <= ny - 1;
      if (fd) return lire(A, x, y, z);
      f T = 0;
      return _mm256_setr_ps(vx, vy, 0, 0, T, ox + (x + .5f) * h, oy + (y + .5f) * h, oz + (z + .5f) * h);
    };
#pragma omp parallel for schedule(dynamic, 4)
    for (int k = 0; k < nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++) {
          const f* a = (f*)&A[id(i, j, k)];
          Q m = lire(A, i - .5f * s * a[0], j - .5f * s * a[1], k - .5f * s * a[2]);
          const f* b = (f*)&m;
          f x = i - s * b[0], y = j - s * b[1], z = k - s * b[2];
          B[id(i, j, k)] = dehors(x, y, z) ? propre(i, j, k, x, y, z) : lire(A, x, y, z);
        }
#pragma omp parallel for schedule(dynamic, 4)
    for (int k = 0; k < nz; k++)
      for (int j = 0; j < ny; j++)
        for (int i = 0; i < nx; i++) {
          size_t q = id(i, j, k);
          const f* a = (f*)&A[q];
          Q m = lire(A, i - .5f * s * a[0], j - .5f * s * a[1], k - .5f * s * a[2]);
          const f* b = (f*)&m;
          f x = i - s * b[0], y = j - s * b[1], z = k - s * b[2];
          if (i < 2 || j < 2 || k < 2 || i > nx - 3 || j > ny - 3 || k > nz - 3 || dehors(x, y, z) ||
              dehors(i + s * b[0], j + s * b[1], k + s * b[2])) {
            C[q] = B[q];
            continue;
          }
          Q rr = lire(B, i + s * b[0], j + s * b[1], k + s * b[2]);
          Q co = _mm256_fmadd_ps(_mm256_set1_ps(0.5f), _mm256_sub_ps(A[q], rr), B[q]);
          int X = x, Y = y, Z = z;
          const Q* p = &A[id(X, Y, Z)];
          size_t u = nx, w = (size_t)nx * ny;
          Q lo = p[0], hi = p[0];
          for (size_t o : {(size_t)1, u, u + 1, w, w + 1, w + u, w + u + 1}) {
            lo = _mm256_min_ps(lo, p[o]);
            hi = _mm256_max_ps(hi, p[o]);
          }
          C[q] = _mm256_min_ps(_mm256_max_ps(co, lo), hi);
        }
    swap(A, C);
  }
  fprintf(stderr, "fini %d images, %.0f s\n", img, omp_get_wtime() - T0);
}
