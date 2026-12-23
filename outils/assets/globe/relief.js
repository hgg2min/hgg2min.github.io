// Géographie du Globe quand on zoome : relief (tuiles d'altitude), côtes, lacs, fleuves, canaux, et cartes
// par camps d'une époque. Tout est peint dans une image « à plat » (latitude, longitude) que la sphère affiche.
// Sans connexion et sans tuiles gardées, on garde les côtes et les fleuves sur des aplats (mer et terre).
const RELIEF = (() => {
  const TUILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
  const MER = [[-200, [13, 30, 52]], [-50, [19, 47, 78]], [Infinity, [31, 72, 108]]]; // du plus profond au moins profond
  const TERRE = [[100, [66, 63, 48]], [500, [92, 82, 55]], [1500, [122, 104, 68]], [3000, [158, 138, 94]], [Infinity, [182, 166, 126]]];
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

  // le calcul se fait par petits morceaux : entre deux, la page répond aux gestes (le globe ne se fige pas)
  let slice = 0;
  const breathe = () => (performance.now() - slice < 7 ? null : new Promise((done) => { const m = new MessageChannel(); m.port1.onmessage = () => { m.port1.close(); slice = performance.now(); done(); }; m.port2.postMessage(0); }));

  /* ---------- le relief : tuiles « terrarium », gardées décodées en mémoire ---------- */
  const tiles = new Map();
  const reader = document.createElement('canvas'); reader.width = reader.height = 256;
  const rctx = reader.getContext('2d', { willReadFrequently: true });
  function tile(z, x, y) {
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
          const d = rctx.getImageData(0, 0, 256, 256).data, alt = new Int16Array(65536);
          for (let i = 0; i < 65536; i++) alt[i] = d[4 * i] * 256 + d[4 * i + 1] - 32768;
          done(alt);
        } catch (e) { fail(); }
      };
      im.onerror = () => { clearTimeout(timer); fail(); };
      im.src = `${TUILES}/${key}.png`;
    });
    tiles.set(key, t);
    if (tiles.size > 420) tiles.delete(tiles.keys().next().value);
    return t;
  }
  // altitude de chaque pixel de l'image demandée (null si aucune tuile n'est disponible)
  async function altitudes([w, s, e, n], W, H) {
    const z = Math.max(1, Math.min(12, Math.floor(Math.log2((W / (e - w)) * 360 / 256) + 0.15)));
    const N = 2 ** z, mx = (lon) => ((lon + 180) / 360) * N * 256;
    const my = (lat) => ((1 - Math.asinh(Math.tan(Math.max(-85, Math.min(85, lat)) * RAD)) / Math.PI) / 2) * N * 256;
    const x0 = Math.floor(mx(w) / 256), x1 = Math.floor(mx(e) / 256), y0 = Math.floor(my(n) / 256), y1 = Math.min(N - 1, Math.floor(my(s) / 256));
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 220) return null;
    const grid = new Map(), jobs = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push(tile(z, ((x % N) + N) % N, y).then((a) => grid.set(`${x},${y}`, a)));
    await Promise.all(jobs);
    if (![...grid.values()].some(Boolean)) return null;
    const get = (px, py) => {
      const tx = px >> 8, ty = py >> 8, a = grid.get(`${tx},${ty}`);
      return a ? a[((py & 255) << 8) | (px & 255)] : null;
    };
    const out = new Int16Array(W * H), xs = new Float64Array(W);
    for (let i = 0; i < W; i++) xs[i] = mx(w + ((i + 0.5) / W) * (e - w)) - 0.5;
    const maxY = N * 256 - 1;
    for (let j = 0; j < H; j++) {
      const wait = !(j & 15) && breathe(); if (wait) await wait;
      const py = Math.max(0, Math.min(maxY, my(n - ((j + 0.5) / H) * (n - s)) - 0.5)), y = Math.floor(py), v = py - y, yb = Math.min(maxY, y + 1);
      for (let i = 0; i < W; i++) {
        const px = xs[i], x = Math.floor(px), u = px - x;
        const a = get(x, y) ?? get(x + 1, y) ?? 0, b = get(x + 1, y) ?? a, c = get(x, yb) ?? a, d = get(x + 1, yb) ?? c;
        out[j * W + i] = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
      }
    }
    return out;
  }

  /* ---------- peindre ---------- */
  // trace des anneaux dans l'image ; « shift » ramène les longitudes de l'autre côté de l'antiméridien
  function path(g, list, bbox, W, H, close) {
    const [w, s, e, n] = bbox, kx = W / (e - w), ky = H / (n - s), mid = (w + e) / 2;
    for (const r of list) {
      if (r.n < s || r.s > n) continue;
      const base = Math.round((mid - (r.w + r.e) / 2) / 360) * 360;
      for (const shift of e - w > 200 ? [base - 360, base, base + 360] : [base]) {
        if (r.e + shift < w || r.w + shift > e) continue;
        const p = r.p;
        let lx = 0, ly = 0;
        for (let i = 0; i < p.length; i += 2) {
          const x = (p[i] + shift - w) * kx, y = (n - p[i + 1]) * ky;
          if (i && Math.abs(x - lx) < 0.6 && Math.abs(y - ly) < 0.6 && i < p.length - 2) continue;
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
          lx = x; ly = y;
        }
        if (close) g.closePath();
      }
    }
  }
  const canvas = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  /* opts : bbox [ouest, sud, est, nord] ; W, H ; relief (tuiles) ; fleuves (rang maximum, 0 = aucun) ;
     canaux ; cles (identifiants de fleuves mis en avant) ; front (année des frontières) ;
     camps (fonction nom de pays -> couleur) ; zones ([couleur, [[lat, lon]…]]) ; px (échelle des traits) */
  async function paint(opts) {
    const { bbox, W, H, px = 1 } = opts;
    await load();
    if (!geo) return null;
    const [alt, frontiers] = await Promise.all([opts.relief === false ? null : altitudes(bbox, W, H), opts.front ? front(opts.front) : null]);
    const cv = canvas(W, H), g = cv.getContext('2d', { willReadFrequently: true });
    g.lineJoin = 'round'; g.lineCap = 'round';
    // 1. terre ou mer, d'après le trait de côte
    const mask = canvas(W, H), m = mask.getContext('2d', { willReadFrequently: true });
    m.beginPath(); path(m, geo.terres, bbox, W, H, true); m.fill('evenodd');
    const land = m.getImageData(0, 0, W, H).data, img = g.createImageData(W, H), d = img.data;
    const flatT = [66, 63, 48], flatM = [20, 48, 78];
    for (let i = 0, k = 0; i < W * H; i++, k += 4) {
      if (!(i & 32767)) { const wait = breathe(); if (wait) await wait; }
      const isLand = land[k + 3] > 127;
      let c = isLand ? flatT : flatM;
      if (alt) {
        const a = alt[i];
        if (isLand) { let t = 0; while (a >= TERRE[t][0]) t++; c = TERRE[t][1]; }
        else { let t = 0; while (a >= MER[t][0]) t++; c = MER[t][1]; }
      }
      d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    // 2. les camps de l'époque, en aplats, seulement sur les terres
    if (frontiers && opts.camps) {
      const over = canvas(W, H), o = over.getContext('2d');
      o.lineJoin = 'round';
      for (const { nom, l } of frontiers) {
        const col = opts.camps(nom); if (!col) continue;
        o.beginPath(); path(o, l, bbox, W, H, true); o.fillStyle = col; o.fill('evenodd'); o.strokeStyle = col; o.lineWidth = Math.max(1, W / (bbox[2] - bbox[0]) * 0.08); o.stroke();
      }
      for (const [col, pts] of opts.zones || []) {
        const flat = new Float32Array(pts.flatMap(([la, lo]) => [lo, la]));
        o.beginPath(); path(o, [{ p: flat, w: Math.min(...pts.map((q) => q[1])), e: Math.max(...pts.map((q) => q[1])), s: Math.min(...pts.map((q) => q[0])), n: Math.max(...pts.map((q) => q[0])) }], bbox, W, H, true); o.fillStyle = col; o.fill();
      }
      o.globalCompositeOperation = 'destination-in';
      o.drawImage(mask, 0, 0);
      g.globalAlpha = 0.74; g.drawImage(over, 0, 0); g.globalAlpha = 1;
    }
    // 3. frontières
    if (frontiers) {
      g.beginPath();
      for (const { l } of frontiers) path(g, l, bbox, W, H, true);
      g.strokeStyle = opts.camps ? 'rgba(8,10,14,.6)' : 'rgba(232,224,196,.32)'; g.lineWidth = 1.1 * px; g.stroke();
    }
    // 4. eaux intérieures, côtes, fleuves, canaux
    g.beginPath(); path(g, geo.lacs, bbox, W, H, true); g.fillStyle = EAU; g.fill('evenodd');
    g.beginPath(); path(g, geo.terres, bbox, W, H, true); path(g, geo.lacs, bbox, W, H, true); g.strokeStyle = COTE; g.lineWidth = 1.15 * px; g.stroke();
    if (opts.fleuves) {
      g.strokeStyle = FLEUVE;
      for (const [min, max, width] of [[0, 3, 2.1], [3, 5, 1.6], [5, 7, 1.1]]) {
        if (min >= opts.fleuves) break;
        g.beginPath(); path(g, geo.fleuves.filter((f) => f.rank >= min && f.rank < Math.min(max, opts.fleuves + 1)), bbox, W, H, false); g.lineWidth = width * px; g.stroke();
      }
    }
    for (const key of opts.cles || []) {
      const f = geo.cles[key]; if (!f) continue;
      g.beginPath(); path(g, f.l, bbox, W, H, false);
      g.strokeStyle = 'rgba(6,14,24,.75)'; g.lineWidth = 6.5 * px; g.stroke(); g.strokeStyle = '#7cc0f4'; g.lineWidth = 3.4 * px; g.stroke();
    }
    if (opts.canaux !== false) {
      g.beginPath(); path(g, geo.canaux, bbox, W, H, false);
      g.strokeStyle = 'rgba(6,14,24,.8)'; g.lineWidth = 6 * px; g.stroke(); g.strokeStyle = '#bfe3ff'; g.lineWidth = 2.6 * px; g.stroke();
    }
    return cv;
  }

  return { load, front, paint, get geo() { return geo; }, frontData: (y) => fronts.get(y)?.data || null };
})();
