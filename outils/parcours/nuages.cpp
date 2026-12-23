// Fabrique les nuages de l'accueil : de vrais volumes en trois dimensions, éclairés par le soleil et traversés
// rayon par rayon. Chaque nuage est rendu une fois pour toutes sur fond transparent (image nette, aucun calcul
// sur l'appareil) ; la profondeur à l'écran vient ensuite du déplacement des nuages à des vitesses différentes.
//   g++ -O3 -ffast-math -pthread outils/parcours/nuages.cpp -o /tmp/nuages && /tmp/nuages /tmp/nuages-out
//   python3 -I outils/parcours/nuages.py /tmp/nuages-out
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <thread>
#include <vector>

struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V norm(V a) { return a * (1.f / std::sqrt(dot(a, a))); }
static inline float clamp01(float x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
static inline float smooth(float a, float b, float x) { float t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }

// ---------- bruit : un bloc 3D répétable, calculé une fois (bosses en « chou-fleur ») ----------
static const int N = 128;
static std::vector<float> BOSSES, FIN;
static inline float hasard(int x, int y, int z, int s) {
  uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u + (uint32_t)s * 1274126177u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return ((h ^ (h >> 16)) & 0xffffff) / 16777215.f;
}
// distance au point le plus proche d'une grille perturbée (bruit de Worley), inversée : des boules
static float worley(float x, float y, float z, int f, int s) {
  float px = x * f, py = y * f, pz = z * f;
  int ix = (int)std::floor(px), iy = (int)std::floor(py), iz = (int)std::floor(pz);
  float m = 9;
  for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
    int cx = ix + dx, cy = iy + dy, cz = iz + dz, wx = (cx % f + f) % f, wy = (cy % f + f) % f, wz = (cz % f + f) % f;
    float ax = cx + hasard(wx, wy, wz, s) - px, ay = cy + hasard(wx, wy, wz, s + 1) - py, az = cz + hasard(wx, wy, wz, s + 2) - pz;
    m = std::min(m, ax * ax + ay * ay + az * az);
  }
  return 1.f - std::min(1.f, std::sqrt(m));
}
static void preparer() {
  BOSSES.resize(N * N * N); FIN.resize(N * N * N);
  std::atomic<int> next{0};
  auto w = [&] { for (int z; (z = next++) < N;) for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) {
    float u = (x + .5f) / N, v = (y + .5f) / N, t = (z + .5f) / N;
    BOSSES[(z * N + y) * N + x] = .62f * worley(u, v, t, 4, 1) + .26f * worley(u, v, t, 8, 7) + .12f * worley(u, v, t, 16, 13);
    FIN[(z * N + y) * N + x] = .6f * worley(u, v, t, 12, 29) + .4f * worley(u, v, t, 24, 37);
  } };
  std::vector<std::thread> T; for (int i = 0; i < 4; i++) T.emplace_back(w); for (auto& t : T) t.join();
}
static inline float lire(const std::vector<float>& B, V p) {
  float x = p.x * N - .5f, y = p.y * N - .5f, z = p.z * N - .5f;
  int ix = (int)std::floor(x), iy = (int)std::floor(y), iz = (int)std::floor(z);
  float fx = x - ix, fy = y - iy, fz = z - iz;
  auto at = [&](int a, int b, int c) { return B[(((c & (N - 1)) * N + (b & (N - 1))) * N) + (a & (N - 1))]; };
  float a = at(ix, iy, iz) + (at(ix + 1, iy, iz) - at(ix, iy, iz)) * fx, b = at(ix, iy + 1, iz) + (at(ix + 1, iy + 1, iz) - at(ix, iy + 1, iz)) * fx;
  float c = at(ix, iy, iz + 1) + (at(ix + 1, iy, iz + 1) - at(ix, iy, iz + 1)) * fx, d = at(ix, iy + 1, iz + 1) + (at(ix + 1, iy + 1, iz + 1) - at(ix, iy + 1, iz + 1)) * fx;
  float e = a + (b - a) * fy, f = c + (d - c) * fy;
  return e + (f - e) * fz;
}

// ---------- un nuage : un amas de boules à base plate, creusé par le bruit ----------
struct Boule { V c; float r; };
struct Nuage { std::vector<Boule> B; float base, ox; V mini, maxi; };

static inline float distance(const Nuage& n, V p) {   // distance signée à l'amas (boules fondues entre elles)
  float d = 1e9f; const float k = .10f;
  for (const auto& b : n.B) {
    V q = p - b.c; float e = std::sqrt(dot(q, q)) - b.r;
    float h = clamp01(.5f + .5f * (e - d) / k);
    d = e + (d - e) * h - k * h * (1 - h);
  }
  return d;
}
static const float BOSSE = .22f;
static inline float densite(const Nuage& n, V p, bool detail) {
  // les coordonnées sont d'abord tordues par un bruit large : les bosses cessent de ressembler à des boules
  V w = {p.x * .9f + n.ox, p.y * .9f, p.z * .9f};
  p = p + V{lire(FIN, w * .55f) - .5f, lire(FIN, w * .55f + V{.31f, .77f, .13f}) - .5f, lire(FIN, w * .55f + V{.73f, .19f, .57f}) - .5f} * .16f;
  float d = distance(n, p);
  if (d > BOSSE) return 0;
  V q = {p.x * .83f + n.ox, p.y * .83f, p.z * .83f};
  // trois tailles de « chou-fleur » : grosses bosses, moyennes, petites
  float forme = -d + (lire(BOSSES, q) - .42f) * BOSSE * 2.0f + (lire(BOSSES, q * 2.7f) - .45f) * .085f;
  if (forme <= -.03f) return 0;
  // bords déchiquetés ; en bas le nuage s'effiloche davantage
  float bord = 1 - smooth(0, .16f, forme), bas = 1 - smooth(n.base, n.base + .34f, p.y);
  forme -= (1 - lire(FIN, q * 2.3f)) * (.040f + .045f * bas) * bord;
  if (detail) forme -= (1 - lire(FIN, q * 5.3f)) * .026f * bord + (1 - lire(FIN, q * 11.f)) * .010f * bord;
  float sol = smooth(n.base - .04f, n.base + .14f, p.y + (lire(FIN, q * 1.4f) - .5f) * .13f);
  return smooth(0.f, .055f, forme) * (.72f + .28f * lire(BOSSES, q * 1.7f)) * sol;
}

static Nuage fabriquer(int graine) {
  Nuage n; int k = 0; auto al = [&] { return hasard(k++, graine, 5, 3); };
  auto ajoute = [&](float x, float y, float z, float r) { n.B.push_back({{x, y, z}, r}); };
  n.base = -.34f; n.ox = hasard(graine, 1, 2, 9);
  if (graine == 1) {        // grand cumulus, une tour et deux épaules
    ajoute(0, -.14f, 0, .40f); ajoute(.06f, .20f, -.02f, .33f); ajoute(.02f, .46f, 0, .22f);
    ajoute(-.48f, -.18f, .02f, .30f); ajoute(.52f, -.20f, -.03f, .28f); ajoute(-.86f, -.26f, 0, .17f); ajoute(.90f, -.27f, 0, .15f);
  } else if (graine == 2) { // long banc bas
    for (int i = 0; i < 9; i++) { float t = i / 8.f * 2 - 1; ajoute(t * 1.25f + (al() - .5f) * .12f, -.24f + (1 - t * t) * .12f * al(), (al() - .5f) * .2f, .16f + (1 - t * t) * .13f + al() * .05f); }
  } else if (graine == 3) { // petit nuage rond
    ajoute(0, -.10f, 0, .34f); ajoute(-.36f, -.20f, 0, .22f); ajoute(.38f, -.19f, 0, .24f); ajoute(.14f, .14f, 0, .20f);
  } else if (graine == 4) { // cumulus penché
    ajoute(-.34f, .02f, 0, .36f); ajoute(-.40f, .32f, 0, .21f); ajoute(.14f, -.10f, 0, .34f); ajoute(.60f, -.20f, 0, .25f); ajoute(-.80f, -.24f, 0, .19f); ajoute(.98f, -.27f, 0, .15f);
  } else {                  // mer de nuages : deux rangées serrées
    for (int i = 0; i < 16; i++) { float t = i / 15.f * 2 - 1; ajoute(t * 1.7f + (al() - .5f) * .1f, -.30f + al() * .10f, (i % 2 ? .18f : -.18f), .17f + al() * .15f); }
  }
  // de petites boules posées sur les grosses, vers le haut : le relief en chou-fleur
  size_t gros = n.B.size();
  for (size_t i = 0; i < gros; i++) for (int j = 0; j < 9; j++) {
    Boule b = n.B[i]; float a = al() * 6.2832f, h = al();
    V dir = norm({std::cos(a) * (1 - h * .6f), .2f + h, std::sin(a) * (1 - h * .6f)});
    ajoute(b.c.x + dir.x * b.r * .86f, b.c.y + dir.y * b.r * .86f, b.c.z + dir.z * b.r * .86f, b.r * (.22f + al() * .24f));
  }
  n.mini = {1e9f, 1e9f, 1e9f}; n.maxi = {-1e9f, -1e9f, -1e9f};
  for (const auto& b : n.B) {
    float r = b.r + BOSSE;
    n.mini = {std::min(n.mini.x, b.c.x - r), std::min(n.mini.y, b.c.y - r), std::min(n.mini.z, b.c.z - r)};
    n.maxi = {std::max(n.maxi.x, b.c.x + r), std::max(n.maxi.y, b.c.y + r), std::max(n.maxi.z, b.c.z + r)};
  }
  n.mini.y = std::max(n.mini.y, n.base - .08f);
  return n;
}

// ---------- le rendu : on avance le long de chaque rayon, et vers le soleil pour savoir ce qui est à l'ombre ----------
static void rendre(int graine, int W, const char* fichier) {
  Nuage n = fabriquer(graine);
  float x0 = n.mini.x, x1 = n.maxi.x, y0 = n.mini.y, y1 = n.maxi.y;
  float pas_px = (x1 - x0) / W;
  int H = (int)std::ceil((y1 - y0) / pas_px);
  std::vector<uint8_t> img((size_t)W * H * 4, 0);
  const V soleil = norm({-.66f, .62f, .34f});
  const float SIGMA = 38.f, pas = .0075f;
  std::atomic<int> ligne{0};
  auto travail = [&] {
    for (int j; (j = ligne++) < H;) for (int i = 0; i < W; i++) {
      V o = {x0 + (i + .5f) * pas_px, y1 - (j + .5f) * pas_px, n.maxi.z};
      float T = 1, r = 0, g = 0, b = 0;
      float t = hasard(i, j, 0, 77) * pas, tmax = n.maxi.z - n.mini.z;
      while (t < tmax && T > .004f) {
        V p = {o.x, o.y, o.z - t};
        float d0 = distance(n, p);
        if (d0 > BOSSE) { t += std::max(pas, (d0 - BOSSE) * .8f); continue; }   // vide : on saute
        float d = densite(n, p, true);
        if (d > .001f) {
          float ombre = 0, h = .016f, l = .010f;
          for (int k = 0; k < 10; k++) { ombre += densite(n, p + soleil * l, k < 3) * h; l += h; h *= 1.34f; }
          // soleil : une part directe qui s'éteint vite, deux parts diffusées dans la masse qui vont plus loin
          float tau = ombre * SIGMA, soleil_ = .60f * std::exp(-tau * .62f) + .27f * std::exp(-tau * .17f) + .13f * std::exp(-tau * .045f);
          // ciel : la lumière bleue vient d'en haut, elle manque au creux et sous la masse
          float dessus = densite(n, p + V{0, .07f, 0}, false) + densite(n, p + V{0, .19f, 0}, false);
          float haut = clamp01((p.y - n.base) / .85f), ciel = (.62f + .38f * haut) * (1 - .17f * dessus);
          float lr = .50f * ciel + .64f * soleil_ + .08f, lg = .59f * ciel + .58f * soleil_ + .07f, lb = .76f * ciel + .48f * soleil_ + .05f;
          float a = 1 - std::exp(-d * SIGMA * pas);
          r += T * a * std::min(1.f, lr); g += T * a * std::min(1.f, lg); b += T * a * std::min(1.f, lb);
          T *= 1 - a;
        }
        t += pas;
      }
      float A = clamp01((1 - T) / .996f);
      if (A > .002f) {
        uint8_t* q = &img[((size_t)j * W + i) * 4];
        q[2] = (uint8_t)(clamp01(r / (1 - T)) * 255 + .5f); q[1] = (uint8_t)(clamp01(g / (1 - T)) * 255 + .5f); q[0] = (uint8_t)(clamp01(b / (1 - T)) * 255 + .5f);
        q[3] = (uint8_t)(A * 255 + .5f);
      }
    }
  };
  std::vector<std::thread> Th; for (int i = 0; i < 4; i++) Th.emplace_back(travail); for (auto& t : Th) t.join();
  FILE* f = std::fopen(fichier, "wb");
  if (!f) { std::perror(fichier); std::exit(1); }
  uint8_t entete[18] = {0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, (uint8_t)(W & 255), (uint8_t)(W >> 8), (uint8_t)(H & 255), (uint8_t)(H >> 8), 32, 0x28};
  std::fwrite(entete, 1, 18, f); std::fwrite(img.data(), 1, img.size(), f); std::fclose(f);
  std::printf("nuage %d : %d x %d\n", graine, W, H); std::fflush(stdout);
}

int main(int argc, char** argv) {
  if (argc < 2) { std::fprintf(stderr, "usage : nuages dossier [numéro largeur]\n"); return 1; }
  preparer();
  const std::string out = argv[1];
  struct { int g, w; } L[] = {{1, 1500}, {2, 1700}, {3, 900}, {4, 1500}, {5, 2200}};
  for (auto& e : L) {
    if (argc > 2 && std::atoi(argv[2]) != e.g) continue;
    rendre(e.g, argc > 3 ? std::atoi(argv[3]) : e.w, (out + "/nuage-" + std::to_string(e.g) + ".tga").c_str());
  }
}
