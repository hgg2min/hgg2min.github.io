// Fond « relief » du monde entier pour la page Globe (dès que l'espace n'est plus à l'écran, il remplace la photo).
// Peint avec le même code que le détail au zoom (outils/assets/globe/relief.js), morceau par morceau.
// À relancer seulement si les couleurs de relief.js changent (demande internet pour les tuiles d'altitude) :
//   NODE_PATH=/opt/node-tools/node_modules node outils/carte/generer-relief-monde.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f));
const browser = await chromium.launch();
const page = await browser.newPage();
const tuile = (url) => new Promise((ok, ko) => execFile('curl', ['-sSf', '--retry', '3', url], { encoding: 'buffer', maxBuffer: 1 << 24 }, (e, out) => (e ? ko(e) : ok(out))));
await page.route('**/*', async (route) => {
  const url = route.request().url();
  if (url.startsWith('http://local/')) {
    if (url.endsWith('globe-detail.json')) return route.fulfill({ body: read('outils/carte/globe-detail.json'), contentType: 'application/json' });
    return route.fulfill({ body: '<!doctype html><meta charset="utf-8">', contentType: 'text/html' });
  }
  if (!url.includes('/elevation-tiles-prod/')) return route.abort();
  try { await route.fulfill({ body: await tuile(url), contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }); }
  catch (e) { await route.abort(); }
});
await page.goto('http://local/');
await page.addScriptTag({ content: read('outils/assets/globe/relief.js').toString() + '\nwindow.RELIEF = RELIEF;' });
const out = await page.evaluate(async () => {
  const W = 8192, H = 4096, PAS = 1024, M = 8, deg = 360 / W;
  const monde = document.createElement('canvas'); monde.width = W; monde.height = H;
  const g = monde.getContext('2d');
  let sansRelief = 0;
  for (let j = 0; j < H / PAS; j++) for (let i = 0; i < W / PAS; i++) {
    const w = -180 + (i * PAS - M) * deg, n = 90 - (j * PAS - M) * deg, cote = (PAS + 2 * M) * deg;
    const bbox = [w, n - cote, w + cote, n];
    const cv = await RELIEF.paint({ bbox, W: PAS + 2 * M, H: PAS + 2 * M, px: 1, fleuves: 3, canaux: false });
    g.drawImage(cv, M, M, PAS, PAS, i * PAS, j * PAS, PAS, PAS);
    // une terre sans aucune nuance = tuiles manquantes
    if (j > 0 && j < 3) {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, tons = new Set();
      for (let k = 0; k < d.length; k += 4 * 97) tons.add(d[k] * 65536 + d[k + 1] * 256 + d[k + 2]);
      if (tons.size < 6) sansRelief++;
    }
  }
  // au-delà de 84° sud, les tuiles s'arrêtent : on y met la couleur du plateau antarctique
  g.fillStyle = 'rgb(158,138,94)'; g.fillRect(0, Math.floor(((90 + 84) / 180) * H), W, H);
  const petit = document.createElement('canvas'); petit.width = 4096; petit.height = 2048;
  const p = petit.getContext('2d'); p.imageSmoothingQuality = 'high'; p.drawImage(monde, 0, 0, 4096, 2048);
  return { grand: monde.toDataURL('image/webp', 0.8), petit: petit.toDataURL('image/webp', 0.82), sansRelief };
});
for (const [nom, data] of [['relief-monde.webp', out.grand], ['relief-monde-4k.webp', out.petit]]) {
  fs.writeFileSync(path.join(ROOT, 'outils', 'assets', 'globe', nom), Buffer.from(data.split(',')[1], 'base64'));
  console.log(nom, Math.round(fs.statSync(path.join(ROOT, 'outils', 'assets', 'globe', nom)).size / 1024), 'Ko');
}
console.log('morceaux sans relief :', out.sansRelief);
await browser.close();
