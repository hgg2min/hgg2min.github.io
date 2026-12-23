// Fabrique le décor du nouvel accueil, un ciel de fin de journée : nuages (nuage-a.webp, nuage-b.webp, tour.webp),
// voiles roses (voiles.webp) et courbes de niveau (topo.svg).
//   node outils/parcours/ciel.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'assets', 'parcours');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright-core')); }

// bruit « de valeur » répétable
const rnd = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return rnd(i, j, s) * (1 - u) * (1 - v) + rnd(i + 1, j, s) * u * (1 - v) + rnd(i, j + 1, s) * (1 - u) * v + rnd(i + 1, j + 1, s) * u * v; };
const fbm = (x, y, s, o = 6) => { let a = 0.5, t = 0, m = 0; for (let k = 0; k < o; k++) { t += a * vn(x, y, s + k); m += a; x *= 2.03; y *= 2.03; a *= 0.52; } return t / m; };

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<meta charset="utf-8">');
const source = `const rnd=${rnd};const vn=${vn};const fbm=${fbm};`;
await page.addScriptTag({ content: source });
// des cumulus : chaque nuage est un amas de boules, déformé par du bruit puis éclairé par le dessus
for (const [nom, W, H, seed, forme] of [['nuage-a', 1600, 700, 5, 'banc'], ['nuage-b', 1600, 700, 23, 'isoles'], ['tour', 900, 1000, 41, 'tour']]) {
  const url = await page.evaluate(([W, H, seed, forme]) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const im = g.createImageData(W, H);
    let k = 0; const al = () => rnd(k++, seed, 3);
    const boules = [];
    const amas = (cx, cy, l, r, n) => { for (let i = 0; i < n; i++) { const t = al() * 2 - 1, q = 1 - t * t; const rr = r * (0.4 + 0.75 * q) * (0.6 + 0.6 * al()); boules.push([cx + t * l, cy - q * r * 0.9 * al() + al() * r * 0.3, rr]); } };
    if (forme === 'banc') { for (let x = -60; x < W + 100; x += 170) amas(x, H * (0.74 + 0.16 * al()) - (Math.abs(x / W - 0.5) * 200), 170, 95 + 55 * al(), 26); }
    else if (forme === 'tour') { // un grand cumulus qui monte, comme au bord d'un ciel d'été
      for (const [x, y, l, r, n] of [[.5, .9, 300, 130, 40], [.56, .72, 230, 120, 30], [.6, .55, 160, 112, 24], [.55, .4, 110, 96, 18], [.62, .28, 60, 74, 10], [.3, .84, 150, 90, 20], [.8, .8, 100, 96, 16]]) amas(W * x, H * y, l, r, n); }
    else { amas(W * 0.14, H * 0.34, 150, 62, 24); amas(W * 0.84, H * 0.24, 190, 70, 30); amas(W * 0.62, H * 0.72, 110, 40, 16); amas(W * 0.3, H * 0.8, 90, 34, 12); }
    const haut = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x + (fbm(x / 70, y / 70, seed + 1, 4) - 0.5) * 70, py = y + (fbm(x / 70, y / 70, seed + 2, 4) - 0.5) * 70;
      let h = 0;
      for (const [bx, by, r] of boules) { const dx = px - bx, dy = py - by, d = r * r - dx * dx - dy * dy; if (d > h * h) h = Math.sqrt(d); }
      if (h > 0) h += (fbm(x / 60, y / 60, seed + 9, 3) - 0.5) * 20;
      haut[y * W + x] = Math.max(0, h);
    }
    const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const H0 = (x, y) => haut[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const h = H0(x, y); if (h <= 0) continue;
      const nx = (H0(x - 14, y) - H0(x + 14, y)) / 28, ny = (H0(x, y - 14) - H0(x, y + 14)) / 28, nz = 1.15, m = Math.hypot(nx, ny, nz);
      const lum = Math.max(0, (nx * -0.25 + ny * -0.8 + nz * 0.55) / m);
      const dessus = 1 - lisse(0, 46, H0(x, y - 34)); // rien au-dessus : bord doré par la lumière
      const jour = Math.min(1, 0.2 + lum * 0.95 + dessus * 0.25);
      const chaud = Math.max(0, lum - 0.55) * 2 * dessus;
      const a = lisse(0, 70, h) * (1 - lisse(0.86, 1, y / H) * 0.9) * lisse(0, 0.04, x / W) * lisse(0, 0.04, 1 - x / W);
      const o = (y * W + x) * 4;
      // lilas dans l'ombre, rose pêche à mi-lumière, or crème sur les sommets
      const teintes = [[0, 170, 148, 206], [0.45, 232, 170, 188], [0.72, 253, 198, 166], [1, 255, 236, 196]];
      const t = Math.max(0, Math.min(1, jour + chaud * 0.08)), i1 = Math.max(1, teintes.findIndex((c) => c[0] >= t)), A = teintes[i1 - 1], B = teintes[i1], u = (t - A[0]) / (B[0] - A[0]);
      im.data.set([A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u, A[3] + (B[3] - A[3]) * u, 252 * a], o);
    }
    g.putImageData(im, 0, 0);
    const f = document.createElement('canvas'); f.width = W; f.height = H; const q = f.getContext('2d'); q.filter = 'blur(5px)'; q.drawImage(c, 0, 0);
    return f.toDataURL('image/webp', 0.82);
  }, [W, H, seed, forme]);
  fs.writeFileSync(path.join(OUT, nom + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('✓', nom);
}
// des voiles étirés par le vent, roses et dorés
const voiles = await page.evaluate(() => {
  const W = 1600, H = 600, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
  const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const yy = y + (x - W / 2) * 0.12 + (fbm(x / 240, y / 240, 61, 3) - 0.5) * 120;
    const n = fbm(x / 230, yy / 34, 71, 6);
    const a = lisse(0.5, 0.78, n) * lisse(0, 0.3, x / W) * lisse(0, 0.3, 1 - x / W) * lisse(0, 0.25, y / H) * lisse(0, 0.25, 1 - y / H);
    const dore = lisse(0.62, 0.8, n);
    im.data.set([255, 176 + 56 * dore, 190 - 6 * dore, 235 * a], (y * W + x) * 4);
  }
  g.putImageData(im, 0, 0);
  return c.toDataURL('image/webp', 0.8);
});
fs.writeFileSync(path.join(OUT, 'voiles.webp'), Buffer.from(voiles.split(',')[1], 'base64'));
console.log('✓ voiles');
await browser.close();

// courbes de niveau (relief imaginaire) : lignes dorées très fines
const NX = 180, NY = 120, S = 8;
const champ = Array.from({ length: NY + 1 }, (_, j) => Array.from({ length: NX + 1 }, (_, i) => fbm(i / 38, j / 38, 11, 4)));
let d = '';
for (let lv = 0.28; lv < 0.75; lv += 0.035) {
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const q = [champ[j][i], champ[j][i + 1], champ[j + 1][i + 1], champ[j + 1][i]];
    const pts = [];
    const coins = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    for (let k = 0; k < 4; k++) { const a = q[k] - lv, b = q[(k + 1) % 4] - lv; if ((a < 0) !== (b < 0)) { const t = a / (a - b), p = coins[k], n = coins[(k + 1) % 4]; pts.push([(p[0] + (n[0] - p[0]) * t) * S, (p[1] + (n[1] - p[1]) * t) * S]); } }
    for (let k = 0; k + 1 < pts.length; k += 2) d += `M${pts[k][0].toFixed(1)} ${pts[k][1].toFixed(1)}L${pts[k + 1][0].toFixed(1)} ${pts[k + 1][1].toFixed(1)}`;
  }
}
fs.writeFileSync(path.join(OUT, 'topo.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${NX * S} ${NY * S}" width="${NX * S}" height="${NY * S}"><path d="${d}" fill="none" stroke="#a9833a" stroke-width="1" stroke-linecap="round"/></svg>`);
console.log('✓ topo.svg');
