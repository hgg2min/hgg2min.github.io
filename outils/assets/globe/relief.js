// Géographie du Globe : côtes, lacs, fleuves, canaux, frontières et camps d'une époque (peints dans une feuille « à plat »,
// latitude et longitude, que la sphère affiche), et altitudes (tuiles) dont la carte graphique tire le relief, voir globe.js.
// Sans connexion et sans tuiles gardées, le relief du monde (altitudes-monde.webp) suffit, en moins fin.
const RELIEF = (() => {
  const TUILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
  const EAU = '#1f486c', COTE = 'rgba(206,194,156,.95)', FLEUVE = '#5a92c4';
  const RAD = Math.PI / 180;

  /* ---------- les tracés (Natural Earth, frontières historiques) ---------- */
  function decode(flat, k = 1000) {
    const n = flat.length / 2, p = new Float32Array(flat.length);
    let x = 0, y = 0, w = 180, e = -180, s = 90, no = -90;
    for (let i = 0; i < n; i++) {
      x += flat[2 * i]; y += flat[2 * i + 1];
      const lo = x / k, la = y / k;
      p[2 * i] = lo; p[2 * i + 1] = la;
      if (lo < w) w = lo; if (lo > e) e = lo; if (la < s) s = la; if (la > no) no = la;
    }
    return { p, w, e, s, n: no };
  }
  let geo = null, geoP = null;
  const fronts = new Map();
  const load = () => geoP || (geoP = fetch('globe-detail.json').then((r) => r.json()).then((j) => {
    geo = {
      terres: j.terres.map((r) => decode(r)), lacs: j.lacs.map((r) => decode(r)), fleuves: j.fleuves.map(([rank, r]) => ({ rank, ...decode(r) })),
      canaux: j.canaux.map(([nom, r]) => ({ nom, ...decode(r) })), cles: Object.fromEntries(Object.entries(j.cles).map(([k, v]) => [k, { nom: v.nom, l: v.l.map((r) => decode(r)) }])),
      pays: j.pays, villes: j.villes, mers: j.mers, reliefs: j.reliefs,
    };
    return geo;
  }).catch(() => { geoP = null; return null; }));
  const front = (year) => fronts.get(year)?.p || (() => {
    const o = { data: null, p: null };
    o.p = fetch(`globe-front-${year}.json`).then((r) => r.json()).then((j) => (o.data = j.map(([nom, rings]) => ({ nom, l: rings.map((r) => decode(r)) })))).catch(() => { fronts.delete(year); return null; });
    fronts.set(year, o);
    return o.p;
  })();

  /* ---------- les altitudes : tuiles « terrarium », gardées décodées en mémoire ---------- */
  // une altitude en mètres devient un nombre de 0 à 1 (même formule que outils/carte/generer-relief-monde.py) :
  // beaucoup de nuances près du niveau de la mer, peu au sommet des montagnes
  const code = (m) => (m >= 0 ? 0.3 + 0.7 * Math.sqrt(Math.min(m, 6400) / 6400) : 0.3 * (1 - Math.sqrt(Math.min(-m, 1000) / 1000)));
  // le même nombre écrit sur 16 bits, le format que lit la carte graphique (tout est entre 0 et 1)
  let table = null;
  function demis() {
    if (table) return table;
    table = new Uint16Array(65536);
    for (let i = 0; i < 65536; i++) {
      const v = code(i - 32768);
      if (v < 6.2e-5) continue;
      const e = Math.floor(Math.log2(v)), m = Math.round((v / 2 ** e - 1) * 1024);
      table[i] = ((e + 15) << 10) + m;
    }
    return table;
  }
  const tiles = new Map();
  const reader = document.createElement('canvas'); reader.width = reader.height = 256;
  const rctx = reader.getContext('2d', { willReadFrequently: true });
  // une tuile de 256 × 256 altitudes (null si elle n'est pas disponible)
  function tuile(z, x, y) {
    const key = `${z}/${x}/${y}`;
    let t = tiles.get(key);
    if (t) { tiles.delete(key); tiles.set(key, t); return t; }
    t = new Promise((done) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      const fail = () => { tiles.delete(key); done(null); };
      const timer = setTimeout(fail, 9000);
      im.onload = () => {
        clearTimeout(timer);
        try {
          rctx.drawImage(im, 0, 0);
          const d = rctx.getImageData(0, 0, 256, 256).data, alt = new Uint16Array(65536), h = demis();
          for (let i = 0; i < 65536; i++) alt[i] = h[d[4 * i] * 256 + d[4 * i + 1]];
          done(alt);
        } catch (e) { fail(); }
      };
      im.onerror = () => { clearTimeout(timer); fail(); };
      im.src = `${TUILES}/${key}.png`;
    });
    tiles.set(key, t);
    if (tiles.size > 300) tiles.delete(tiles.keys().next().value);
    return t;
  }

  /* ---------- peindre une feuille ---------- */
  // trace des anneaux dans l'image ; « shift » ramène les longitudes de l'autre côté de l'antiméridien. Ce qui serait plus
  // petit que « mini » points n'est pas tracé, et deux points plus proches que « pas » n'en font qu'un : le détail suit le zoom
  function path(g, list, bbox, W, H, close, mini = 0, pas = 0.6) {
    const [w, s, e, n] = bbox, kx = W / (e - w), ky = H / (n - s), mid = (w + e) / 2;
    for (const r of list) {
      if (r.n < s || r.s > n || (mini && (r.e - r.w) * kx < mini && (r.n - r.s) * ky < mini)) continue;
      const base = Math.round((mid - (r.w + r.e) / 2) / 360) * 360;
      for (const shift of e - w > 200 ? [base - 360, base, base + 360] : [base]) {
        if (r.e + shift < w || r.w + shift > e) continue;
        const p = r.p;
        let lx = 0, ly = 0;
        for (let i = 0; i < p.length; i += 2) {
          const x = (p[i] + shift - w) * kx, y = (n - p[i + 1]) * ky;
          if (i && Math.abs(x - lx) < pas && Math.abs(y - ly) < pas && i < p.length - 2) continue;
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
          lx = x; ly = y;
        }
        if (close) g.closePath();
      }
    }
  }
  const canvas = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

  /* Une feuille : bbox [ouest, sud, est, nord] ; W, H ; px (points de la feuille pour un point de l'écran) ;
     fleuves (rang maximum, 0 = aucun) ; canaux ; cles (identifiants de fleuves mis en avant) ; front (année des frontières) ;
     camps (fonction nom de pays -> couleur) ; zones ([couleur, [[lat, lon]…]]).
     Rend deux images : « traits » (sur fond transparent, le relief se voit à travers) et « terres » (en blanc, deux fois plus
     petite : elle sépare les couleurs de la terre de celles de la mer). */
  async function feuille(opts) {
    const { bbox, W, H, px = 1 } = opts;
    await load();
    if (!geo) return null;
    const frontiers = opts.front ? await front(opts.front) : null;
    const traits = canvas(W, H), g = traits.getContext('2d'), terres = canvas(W >> 1, H >> 1), t = terres.getContext('2d');
    g.lineJoin = 'round'; g.lineCap = 'round';
    // de loin, un lac trop petit n'est pas dessiné, et un lac moyen n'a pas de contour : sinon la carte se couvre de points clairs
    const pas = 0.55 * px, ILE = 3 * px, LAC = 7 * px, RIVE = 22 * px;
    const terre = new Path2D(); path(terre, geo.terres, bbox, W, H, true, ILE, pas);
    t.scale(0.5, 0.5); t.fillStyle = '#fff'; t.fill(terre, 'evenodd');
    // 1. les camps de l'époque, en aplats, seulement sur les terres
    if (frontiers && opts.camps) {
      const over = canvas(W, H), o = over.getContext('2d');
      o.lineJoin = 'round';
      for (const { nom, l } of frontiers) {
        const col = opts.camps(nom); if (!col) continue;
        o.beginPath(); path(o, l, bbox, W, H, true, 0, pas); o.fillStyle = col; o.fill('evenodd'); o.strokeStyle = col; o.lineWidth = Math.max(1, W / (bbox[2] - bbox[0]) * 0.08); o.stroke();
      }
      for (const [col, pts] of opts.zones || []) {
        const flat = new Float32Array(pts.flatMap(([la, lo]) => [lo, la]));
        o.beginPath(); path(o, [{ p: flat, w: Math.min(...pts.map((q) => q[1])), e: Math.max(...pts.map((q) => q[1])), s: Math.min(...pts.map((q) => q[0])), n: Math.max(...pts.map((q) => q[0])) }], bbox, W, H, true); o.fillStyle = col; o.fill();
      }
      g.save(); g.clip(terre, 'evenodd'); g.globalAlpha = 0.74; g.drawImage(over, 0, 0); g.restore();
    }
    // 2. frontières
    if (frontiers) {
      g.beginPath();
      for (const { l } of frontiers) path(g, l, bbox, W, H, true, 2 * px, pas);
      g.strokeStyle = opts.camps ? 'rgba(8,10,14,.6)' : 'rgba(232,224,196,.32)'; g.lineWidth = 1.1 * px; g.stroke();
    }
    // 3. eaux intérieures, côtes, fleuves, canaux
    g.beginPath(); path(g, geo.lacs, bbox, W, H, true, LAC, pas); g.fillStyle = EAU; g.fill('evenodd');
    g.strokeStyle = COTE; g.lineWidth = 1.15 * px; g.stroke(terre);
    g.beginPath(); path(g, geo.lacs, bbox, W, H, true, RIVE, pas); g.stroke();
    if (opts.fleuves) {
      g.strokeStyle = FLEUVE;
      for (const [min, max, width] of [[0, 3, 2.1], [3, 5, 1.6], [5, 7, 1.1]]) {
        if (min >= opts.fleuves) break;
        g.beginPath(); path(g, geo.fleuves.filter((f) => f.rank >= min && f.rank < Math.min(max, opts.fleuves + 1)), bbox, W, H, false, 0, pas); g.lineWidth = width * px; g.stroke();
      }
    }
    for (const key of opts.cles || []) {
      const f = geo.cles[key]; if (!f) continue;
      g.beginPath(); path(g, f.l, bbox, W, H, false, 0, pas);
      g.strokeStyle = 'rgba(6,14,24,.75)'; g.lineWidth = 6.5 * px; g.stroke(); g.strokeStyle = '#7cc0f4'; g.lineWidth = 3.4 * px; g.stroke();
    }
    if (opts.canaux !== false) {
      g.beginPath(); path(g, geo.canaux, bbox, W, H, false, 0, pas);
      g.strokeStyle = 'rgba(6,14,24,.8)'; g.lineWidth = 6 * px; g.stroke(); g.strokeStyle = '#bfe3ff'; g.lineWidth = 2.6 * px; g.stroke();
    }
    return { traits, terres };
  }

  return { load, front, feuille, tuile, get geo() { return geo; }, frontData: (y) => fronts.get(y)?.data || null };
})();
