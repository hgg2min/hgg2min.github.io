// Fabrique les images de l'accueil (globes des modules et des chapitres) dans outils/assets/parcours/.
// À relancer seulement quand on change une carte ; les images sont enregistrées dans le dépôt.
//   mkdir /tmp/geo && cd /tmp/geo && npm i world-atlas@2 topojson-client@3 d3-geo@3 d3-array@3
//   GEO=/tmp/geo/node_modules node outils/parcours/generer.mjs
// Pour chaque carte : <nom>.webp (planisphère 2048×1024, habillé sur le globe 3D) et <nom>-p.webp (globe fixe, 720 px).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const OUT = path.join(ROOT, 'outils', 'assets', 'parcours');
const GEO = process.env.GEO || path.join(ROOT, 'node_modules');
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright-core')); }

const liste = (s) => s.split('|');
const URSS = liste('Russia|Ukraine|Belarus|Moldova|Estonia|Latvia|Lithuania|Georgia|Armenia|Azerbaijan|Kazakhstan|Uzbekistan|Turkmenistan|Tajikistan|Kyrgyzstan');
const YOU = liste('Serbia|Croatia|Bosnia and Herz.|Slovenia|Montenegro|Macedonia|Kosovo');
const UK = liste('United Kingdom|Ireland|India|Pakistan|Bangladesh|Myanmar|Sri Lanka|Canada|Australia|New Zealand|South Africa|Lesotho|eSwatini|Botswana|Zimbabwe|Zambia|Malawi|Kenya|Uganda|Nigeria|Ghana|Sierra Leone|Gambia|Sudan|S. Sudan|Malaysia|Brunei|Guyana|Belize|Jamaica|Trinidad and Tobago|Somaliland');
const FR = liste("France|Algeria|Tunisia|Morocco|Mauritania|Senegal|Mali|Niger|Guinea|Côte d'Ivoire|Burkina Faso|Benin|Chad|Central African Rep.|Gabon|Congo|Madagascar|Vietnam|Laos|Cambodia|Djibouti");
const BLEU = '#4a86f7', ROUGE = '#e0483d', OR = '#f2c94c';

/* cartes : groupes [couleur, pays], régions dessinées à la main, routes, centre de la vue [lat, lon] */
const CARTES = {
  globe: { vue: [25, 15] },
  heartland: {
    vue: [38, 70],
    groupes: [['#46b4d8', liste("Norway|Sweden|Denmark|Germany|Netherlands|Belgium|France|Spain|Portugal|Italy|Austria|Switzerland|Greece|Turkey|Syria|Lebanon|Israel|Jordan|Iraq|Saudi Arabia|Yemen|Oman|United Arab Emirates|Kuwait|Qatar|Pakistan|India|Bangladesh|Myanmar|Thailand|Cambodia|Laos|Vietnam|Malaysia|South Korea|North Korea|China")]],
    regions: [[OR, [[38, 68], [60, 71], [95, 74], [128, 71], [134, 62], [118, 52], [100, 46], [86, 42], [72, 36], [58, 30], [48, 34], [40, 44], [32, 50], [30, 60], [38, 68]]]],
  },
  'empires-1913': {
    vue: [24, 22],
    groupes: [['#e0585a', [...UK, 'Egypt']], ['#4a90e2', FR], ['#9b7bd8', liste('Germany|Tanzania|Rwanda|Burundi|Namibia|Cameroon|Togo')], ['#4caf7d', [...URSS, 'Finland']],
      ['#c9a24a', liste('Dem. Rep. Congo|Indonesia|Suriname|Angola|Mozambique|Guinea-Bissau|Timor-Leste|Libya|Eritrea|Somalia|North Korea|South Korea|Taiwan|Japan|Philippines|Puerto Rico|Turkey|Syria|Iraq|Lebanon|Jordan|Israel|Palestine|Austria|Hungary|Czechia|Slovakia|Slovenia|Croatia|Bosnia and Herz.|Belgium|Netherlands|Portugal|Italy')]],
  },
  'monde-1939': {
    vue: [34, 45],
    groupes: [[ROUGE, liste('Germany|Austria|Czechia|Slovakia|Italy|Libya|Eritrea|Ethiopia|Somalia|Albania|Japan|North Korea|South Korea|Taiwan')], [BLEU, [...UK, ...FR, 'Poland']], ['#e89b3a', URSS.filter((p) => !['Estonia', 'Latvia', 'Lithuania', 'Moldova'].includes(p))], [OR, ['China']]],
  },
  'onu-1945': {
    vue: [28, -30],
    groupes: [['#4a9be8', [...liste('Argentina|Australia|Belgium|Bolivia|Brazil|Canada|Chile|Colombia|Costa Rica|Cuba|Czechia|Slovakia|Denmark|Greenland|Dominican Rep.|Ecuador|Egypt|El Salvador|Ethiopia|Greece|Guatemala|Haiti|Honduras|India|Iran|Iraq|Lebanon|Liberia|Luxembourg|Mexico|Netherlands|New Zealand|Nicaragua|Norway|Panama|Paraguay|Peru|Philippines|Poland|Saudi Arabia|South Africa|Syria|Turkey|Uruguay|Venezuela'), ...YOU]],
      [OR, ['United States of America', 'United Kingdom', 'France', 'China', 'Taiwan', ...URSS]]],
  },
  'guerre-froide': {
    vue: [58, -30],
    groupes: [['#3f7bff', liste('United States of America|Canada|Iceland|Norway|Denmark|Greenland|United Kingdom|France|Netherlands|Belgium|Luxembourg|Italy|Portugal|Greece|Turkey|Germany|Japan|South Korea|Taiwan|Philippines|Australia|New Zealand|Pakistan|Iran|Thailand')],
      ['#e0443a', [...URSS, ...liste('Poland|Czechia|Slovakia|Hungary|Romania|Bulgaria|North Korea|Mongolia|Cuba')]], ['#c2487a', ['China']]],
    // Allemagne de l'Est et Nord-Vietnam : partie d'un pays actuel
    morceaux: [['#e0443a', 'Germany', [[9.9, 51.4], [10.9, 54], [12.5, 54.7], [14.5, 54.1], [15.1, 51], [12.1, 50.2], [10.2, 50.5], [9.9, 51.4]]], ['#e0443a', 'Vietnam', [[101, 17], [101, 24], [110, 24], [110, 17], [101, 17]]]],
    traits: [[[14.3, 53.9], [12.3, 53.2], [10.8, 52.5], [10.3, 51.1], [12.3, 50.1], [13.8, 48.8], [17, 48.2], [16.3, 46.8], [13.8, 45.6]]],
  },
  'non-alignes': {
    vue: [18, 45],
    groupes: [[OR, [...liste('Afghanistan|Algeria|Myanmar|Cambodia|Sri Lanka|Dem. Rep. Congo|Cuba|Cyprus|N. Cyprus|Ethiopia|Eritrea|Ghana|Guinea|India|Indonesia|Iraq|Lebanon|Mali|Morocco|Nepal|Saudi Arabia|Somalia|Somaliland|Sudan|S. Sudan|Tunisia|Egypt|Syria|Yemen'), ...YOU]]],
  },
  civilisations: {
    vue: [25, 55],
    groupes: [
      [BLEU, liste('United States of America|Canada|Greenland|Iceland|Norway|Sweden|Finland|Denmark|United Kingdom|Ireland|France|Spain|Portugal|Italy|Switzerland|Austria|Germany|Netherlands|Belgium|Luxembourg|Poland|Czechia|Slovakia|Hungary|Slovenia|Croatia|Estonia|Latvia|Lithuania|Australia|New Zealand')],
      ['#8fd3ff', liste('Russia|Belarus|Ukraine|Moldova|Romania|Bulgaria|Greece|Serbia|Montenegro|Macedonia|Georgia|Armenia|Cyprus')],
      ['#3fae6b', liste('Morocco|W. Sahara|Algeria|Tunisia|Libya|Egypt|Sudan|Mauritania|Mali|Niger|Chad|Senegal|Gambia|Somalia|Somaliland|Djibouti|Turkey|Syria|Lebanon|Jordan|Palestine|Iraq|Iran|Saudi Arabia|Yemen|Oman|United Arab Emirates|Qatar|Kuwait|Afghanistan|Pakistan|Bangladesh|Indonesia|Malaysia|Brunei|Uzbekistan|Turkmenistan|Tajikistan|Kyrgyzstan|Kazakhstan|Azerbaijan|Albania|Bosnia and Herz.|Kosovo')],
      [ROUGE, liste('China|Taiwan|Vietnam|North Korea|South Korea')], ['#ff8fb1', ['Japan']], ['#e89b3a', liste('India|Nepal')], [OR, liste('Thailand|Cambodia|Laos|Myanmar|Sri Lanka|Mongolia|Bhutan')],
      ['#9b7bd8', liste('Mexico|Guatemala|Honduras|El Salvador|Nicaragua|Costa Rica|Panama|Cuba|Haiti|Dominican Rep.|Colombia|Venezuela|Ecuador|Peru|Bolivia|Brazil|Paraguay|Uruguay|Argentina|Chile')],
      ['#a5744a', liste("Guinea|Guinea-Bissau|Sierra Leone|Liberia|Côte d'Ivoire|Ghana|Togo|Benin|Nigeria|Burkina Faso|Cameroon|Central African Rep.|S. Sudan|Eq. Guinea|Gabon|Congo|Dem. Rep. Congo|Uganda|Kenya|Tanzania|Rwanda|Burundi|Angola|Zambia|Malawi|Mozambique|Zimbabwe|Botswana|Namibia|South Africa|Lesotho|eSwatini|Madagascar")],
    ],
  },
  'mondialisation-1914': {
    vue: [30, -10],
    routes: [[[-3, 53], [-30, 46], [-74, 40]], [[-1, 50], [-10, 43], [-5.6, 36], [15, 35], [32.5, 31], [33, 28], [43, 12.6], [58, 14], [72.8, 19], [80, 6], [103.8, 1.3], [114, 22], [122, 31]],
      [[-1, 50], [-17, 28], [-18, 10], [4, -8], [18.4, -35], [60, -40], [115, -35], [151, -34]], [[-74, 40], [-75, 25], [-79.6, 9], [-95, 14], [-118, 30], [-122.4, 37.8]], [[-1, 50], [-18, 28], [-30, 0], [-43, -23], [-58, -35]], [[-122.4, 37.8], [-157, 21], [180, 27], [139.7, 35]]],
  },
  m1: { vue: [30, 5], sepia: true, groupes: [['#d9a23a', [...UK, ...FR, 'Egypt']], ['#b56a3a', URSS], ['#8c5a3c', liste('Germany|Austria|Hungary|Czechia|Italy|Turkey')]] },
  m2: { vue: [22, 55], nuit: true, routes: [[[-74, 40], [-1, 51]], [[-1, 51], [55, 25]], [[55, 25], [103.8, 1.3]], [[103.8, 1.3], [121, 31]], [[121, 31], [140, 36]], [[-74, 40], [-99, 19]], [[121, 31], [-118, 34]], [[-1, 51], [37, 56]], [[37, 56], [121, 31]], [[55, 25], [28, -26]], [[-1, 51], [-46, -23]], [[72.8, 19], [-1, 51]], [[103.8, 1.3], [151, -34]], [[3, 6.5], [-1, 51]]] },
  m3: {
    vue: [24, 20],
    groupes: [[BLEU, liste('France|Germany|Italy|Spain|Portugal|Netherlands|Belgium|Luxembourg|Austria|Denmark|Sweden|Finland|Ireland|Greece|Poland|Czechia|Slovakia|Hungary|Romania|Bulgaria|Slovenia|Croatia|Estonia|Latvia|Lithuania|Cyprus')],
      ['#e89b3a', liste('Turkey|Syria|Lebanon|Israel|Palestine|Jordan|Iraq|Iran|Saudi Arabia|Yemen|Oman|United Arab Emirates|Qatar|Kuwait')],
      [OR, liste("Morocco|W. Sahara|Algeria|Tunisia|Libya|Egypt|Sudan|S. Sudan|Mauritania|Mali|Niger|Chad|Senegal|Gambia|Guinea|Guinea-Bissau|Sierra Leone|Liberia|Côte d'Ivoire|Ghana|Togo|Benin|Nigeria|Burkina Faso|Cameroon|Central African Rep.|Eq. Guinea|Gabon|Congo|Dem. Rep. Congo|Uganda|Kenya|Tanzania|Rwanda|Burundi|Angola|Zambia|Malawi|Mozambique|Zimbabwe|Botswana|Namibia|South Africa|Lesotho|eSwatini|Madagascar|Ethiopia|Eritrea|Somalia|Somaliland|Djibouti")]],
  },
  m4: {
    vue: [18, -175],
    groupes: [['#35c3b0', liste('United States of America|Canada|Mexico|Guatemala|Honduras|El Salvador|Nicaragua|Costa Rica|Panama|Cuba|Haiti|Dominican Rep.|Colombia|Venezuela|Ecuador|Peru|Bolivia|Brazil|Paraguay|Uruguay|Argentina|Chile|Guyana|Suriname|Belize')],
      ['#ff7a62', liste('China|Japan|South Korea|North Korea|Taiwan|Vietnam|Laos|Cambodia|Thailand|Myanmar|Malaysia|Indonesia|Philippines|India|Pakistan|Bangladesh|Nepal|Bhutan|Sri Lanka|Mongolia|Kazakhstan|Uzbekistan|Turkmenistan|Tajikistan|Kyrgyzstan|Afghanistan')]],
  },
};

const only = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<meta charset="utf-8">');
for (const f of ['d3-array/dist/d3-array.min.js', 'd3-geo/dist/d3-geo.min.js', 'topojson-client/dist/topojson-client.min.js']) await page.addScriptTag({ path: path.join(GEO, f) });
const monde = JSON.parse(fs.readFileSync(path.join(GEO, 'world-atlas', 'countries-50m.json'), 'utf8'));
const terre = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'outils', 'assets', 'globe', 'terre.jpg')).toString('base64');
await page.evaluate(async ([monde, terre]) => {
  window.PAYS = new Map(topojson.feature(monde, monde.objects.countries).features.map((f) => [f.properties.name, f]));
  window.TERRE = new Image(); TERRE.src = terre; await TERRE.decode();
}, [monde, terre]);

for (const [nom, c] of Object.entries(CARTES)) {
  if (only.length && !only.includes(nom)) continue;
  const r = await page.evaluate((c) => {
    const W = 2048, H = 1024;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    const proj = d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]).precision(0.1);
    const trace = d3.geoPath(proj, g);
    const XY = ([lon, lat]) => [(lon + 180) / 360 * W, (90 - lat) / 180 * H];
    // fond : la Terre vue de l'espace, assombrie pour que les couleurs ressortent
    g.filter = c.sepia ? 'sepia(.9) saturate(.8) brightness(.75)' : c.nuit ? 'saturate(.5) brightness(.34)' : 'saturate(.55) brightness(.6)';
    g.drawImage(window.TERRE, 0, 0, W, H); g.filter = 'none';
    g.fillStyle = c.sepia ? 'rgba(48,30,12,.25)' : 'rgba(8,16,40,.28)'; g.fillRect(0, 0, W, H);
    const absents = [];
    g.beginPath(); for (const f of PAYS.values()) trace(f); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 0.8; g.stroke();
    for (const [couleur, noms] of c.groupes || []) {
      g.beginPath();
      for (const n of noms) { const f = PAYS.get(n); if (f) trace(f); else absents.push(n); }
      g.globalAlpha = 0.8; g.fillStyle = couleur; g.fill(); g.globalAlpha = 0.6; g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
    }
    for (const [couleur, pays, zone] of c.morceaux || []) {
      g.save(); g.beginPath(); zone.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...XY(p))); g.clip();
      g.beginPath(); trace(PAYS.get(pays)); g.fillStyle = 'rgb(18,26,48)'; g.fill(); g.globalAlpha = 0.85; g.fillStyle = couleur; g.fill(); g.restore();
    }
    for (const [couleur, pts] of c.regions || []) {
      g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...XY(p))); g.closePath();
      g.globalAlpha = 0.6; g.fillStyle = couleur; g.fill(); g.globalAlpha = 1; g.strokeStyle = '#ffe9a8'; g.lineWidth = 3; g.stroke();
    }
    for (const t of c.traits || []) { g.beginPath(); t.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...XY(p))); g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([7, 5]); g.stroke(); g.setLineDash([]); }
    for (const route of c.routes || []) {
      g.beginPath(); trace({ type: 'LineString', coordinates: route });
      g.lineCap = 'round'; g.shadowColor = '#ffc94a'; g.shadowBlur = 14; g.strokeStyle = 'rgba(255,201,74,.55)'; g.lineWidth = 6; g.stroke();
      g.shadowBlur = 0; g.strokeStyle = '#ffedb5'; g.lineWidth = 2.2; g.stroke();
      for (const p of [route[0], route[route.length - 1]]) { g.beginPath(); g.arc(...XY(p), 6, 0, 7); g.fillStyle = '#ffedb5'; g.fill(); }
    }
    // globe fixe (même calcul que le globe animé) : pour les vignettes et les appareils sans 3D
    const S = 720, R = S * 0.44, src = g.getImageData(0, 0, W, H).data;
    const p = document.createElement('canvas'); p.width = p.height = S; const q = p.getContext('2d'); const out = q.createImageData(S, S);
    const la = c.vue[0] * Math.PI / 180, lo = c.vue[1] * Math.PI / 180;
    const L = [-0.45, 0.45, 0.77];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = (i + 0.5 - S / 2) / R, y = -(j + 0.5 - S / 2) / R, d = x * x + y * y, o = (j * S + i) * 4;
      if (d > 1) { const h = Math.sqrt(d) - 1; const a = Math.max(0, 1 - h / 0.12); out.data.set([80, 140, 255, 110 * a * a], o); continue; }
      const z = Math.sqrt(1 - d);
      const y1 = y * Math.cos(la) + z * Math.sin(la), z1 = -y * Math.sin(la) + z * Math.cos(la);
      const lat = Math.asin(Math.max(-1, Math.min(1, y1))), lon = lo + Math.atan2(x, z1);
      let u = ((lon / (2 * Math.PI) + 0.5) % 1 + 1) % 1, v = 0.5 - lat / Math.PI;
      const k = (Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))) * 4;
      const l = 0.42 + 0.78 * Math.max(0, x * L[0] + y * L[1] + z * L[2]), rim = Math.pow(1 - z, 2.4);
      const edge = Math.min(1, (1 - Math.sqrt(d)) * R);
      out.data.set([src[k] * l + 90 * rim, src[k + 1] * l + 150 * rim, src[k + 2] * l + 255 * rim, 255 * edge], o);
    }
    q.putImageData(out, 0, 0);
    return { plan: cv.toDataURL('image/webp', 0.82), poster: p.toDataURL('image/webp', 0.86), absents };
  }, c);
  for (const [suffixe, data] of [['', r.plan], ['-p', r.poster]]) fs.writeFileSync(path.join(OUT, `${nom}${suffixe}.webp`), Buffer.from(data.split(',')[1], 'base64'));
  console.log('✓', nom, r.absents.length ? 'PAYS INCONNUS : ' + r.absents.join(', ') : '');
}
await browser.close();
