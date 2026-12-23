// Fabrique les vignettes des globes de l'accueil : outils/assets/parcours/<carte>-p.webp (1000 px, fond transparent).
// Elles sont photographiées avec le globe du site lui-même (outils/assets/parcours.js) : mêmes couleurs, mêmes traits.
// À relancer après un changement de carte (cartes.json, puis terre.py) ou de l'aspect du globe :
//   node outils/build.mjs && NODE_PATH=/opt/node-tools/node_modules node outils/parcours/generer.mjs [cartes…]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const SITE = path.join(ROOT, '_site'), OUT = path.join(ROOT, 'outils', 'assets', 'parcours');
const { cartes } = JSON.parse(fs.readFileSync(path.join(ROOT, 'outils', 'parcours', 'terre-cartes.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png' };
const serveur = http.createServer((q, r) => {
  const f = path.join(SITE, path.normalize(decodeURIComponent(q.url.split('?')[0])));
  if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0);
const adresse = `http://localhost:${serveur.address().port}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage();
await page.addInitScript(() => { localStorage.setItem('hgg-auth', '1'); sessionStorage.setItem('hgg-in', '1'); });
await page.route('**/*', (r) => (r.request().url().startsWith(adresse) ? r.continue() : r.abort()));
await page.goto(`${adresse}/index.html`, { waitUntil: 'domcontentloaded' });
const choix = process.argv.slice(2);
for (const [nom, { vue }] of Object.entries(cartes)) {
  if (choix.length && !choix.includes(nom)) continue;
  const image = await page.evaluate(async ([nom, vue]) => {
    const toile = () => { const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:1000px;height:1000px'; document.body.append(c); return c; };
    const a = toile(), b = toile(), G = window.HGG_GLOBE(a, b), rad = Math.PI / 180;
    await G.attend; G.dessine(nom, nom, 0, vue[0] * rad, vue[1] * rad);
    const c = document.createElement('canvas'); c.width = c.height = 1000; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(a, 0, 0, 1000, 1000); if (b.width === a.width) g.drawImage(b, 0, 0, 1000, 1000);
    G.fin(); a.remove(); b.remove(); return c.toDataURL('image/webp', 0.84);
  }, [nom, vue]);
  fs.writeFileSync(path.join(OUT, `${nom}-p.webp`), Buffer.from(image.split(',')[1], 'base64'));
  console.log(nom, Math.round(image.length * 0.75 / 1024), 'Ko');
}
await browser.close(); serveur.close();
