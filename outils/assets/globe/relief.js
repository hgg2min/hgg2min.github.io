// Géographie du Globe quand on zoome : relief (tuiles d'altitude), côtes, lacs, fleuves, canaux, et cartes
// par camps d'une époque. Tout est peint dans une image « à plat » (latitude, longitude) que la sphère affiche.
// Sans connexion et sans tuiles gardées, on garde les côtes et les fleuves sur des aplats (mer et terre).
const RELIEF = (() => {
  const TUILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
  const MER = [[-200, [13, 30, 52]], [-50, [19, 47, 78]], [Infinity, [31, 72, 108]]]; // du plus profond au moins profond
  const TERRE = [[100, [66, 63, 48]], [500, [92, 82, 55]], [1500, [122, 104, 68]], [3000, [158, 138, 94]], [Infinity, [182, 166, 126]]];
  const EAU = '#1f486c', COTE = 'rgba(206,194,156,.95)', FLEUVE = '#5a92c4';
  // de très près (vue de moins de 500 km), des paliers plus serrés : une vallée se détache de ses collines
  const PRES = [[150, [52, 56, 44]], [300, [64, 63, 47]], [500, [79, 73, 51]], [700, [94, 84, 57]], [900, [109, 95, 62]], [1200, [125, 107, 70]], [1600, [142, 122, 81]], [2200, [158, 138, 94]], [3000, [171, 153, 109]], [Infinity, [190, 176, 138]]];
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
  /* ---------- le fond : deux calques (terres, mers), le trait de côte les départage ensuite ---------- */
  const rgba = ([r, g, b]) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  const toCanvas = (img) => { const c = canvas(img.width, img.height); c.getContext('2d').putImageData(img, 0, 0); return c; };
  async function bands(alt, w, h, fin, fond = alt) {
    const paliers = fin ? PRES : TERRE, cT = paliers.map(([, c]) => rgba(c)), cM = MER.map(([, c]) => rgba(c));
    const land = new ImageData(w, h), sea = new ImageData(w, h), l = new Uint32Array(land.data.buffer), m = new Uint32Array(sea.data.buffer);
    for (let i = 0; i < w * h; i++) {
      if (!(i & 65535)) { const wait = breathe(); if (wait) await wait; }
      const a = alt[i], b = fond[i];
      let t = 0; while (a >= paliers[t][0]) t++; l[i] = cT[t];
      let u = 0; while (b >= MER[u][0]) u++; m[i] = cM[u];
    }
    return { land: toCanvas(land), sea: toCanvas(sea) };
  }
  // les mêmes altitudes, retrouvées d'après les couleurs du monde en relief déjà sur place (immédiat, rien à
  // télécharger) : on repère le palier de chaque point, on bouche les fleuves et les traits dessinés sur
  // l'image avec le palier voisin, puis on agrandit, ce qui garde des bords nets
  const HAUT = [50, 300, 1000, 2250, 3600], PROFOND = [-1000, -120, -20];
  const nearest = (list, r, g, b) => { let best = 0, d = 1e9; for (let k = 0; k < list.length; k++) { const c = list[k][1], e = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (e < d) { d = e; best = k; } } return best; };
  function spread(v, w, h) {
    let holes = [];
    for (let i = 0; i < w * h; i++) if (v[i] !== v[i]) holes.push(i);
    for (let pass = 0; pass < 8 && holes.length; pass++) {
      const found = [], left = [];
      for (const i of holes) {
        const x = i % w, j = x > 0 && v[i - 1] === v[i - 1] ? i - 1 : x < w - 1 && v[i + 1] === v[i + 1] ? i + 1 : i >= w && v[i - w] === v[i - w] ? i - w : i < w * (h - 1) && v[i + w] === v[i + w] ? i + w : -1;
        if (j < 0) left.push(i); else found.push(i, v[j]);
      }
      for (let k = 0; k < found.length; k += 2) v[found[k]] = found[k + 1];
      holes = left;
    }
    return holes;
  }
  function fromWorld(world, [w, s, e, n], W, H) {
    const sx = world.width / 360, sy = world.height / 180;
    const tw = Math.round(Math.max(16, Math.min(1024, (e - w) * sx))), th = Math.round(Math.max(16, Math.min(1024, (n - s) * sy)));
    const cv = canvas(tw, th), g = cv.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    for (const shift of [-360, 0, 360]) {
      const a = Math.max(w, shift - 180), b = Math.min(e, shift + 180);
      if (b > a) g.drawImage(world, (a - shift + 180) * sx, (90 - n) * sy, (b - a) * sx, (n - s) * sy, ((a - w) / (e - w)) * tw, 0, ((b - a) / (e - w)) * tw, th);
    }
    const d = g.getImageData(0, 0, tw, th).data, hi = new Float32Array(tw * th).fill(NaN), lo = new Float32Array(tw * th).fill(NaN);
    for (let i = 0; i < tw * th; i++) {
      const r = d[4 * i], gr = d[4 * i + 1], b = d[4 * i + 2];
      if (r > 188 && b > 130) continue; // le trait de côte
      if (b > r + 10) { if (b < 130) lo[i] = PROFOND[nearest(MER, r, gr, b)]; } // la mer ; plus clair : un fleuve
      else hi[i] = HAUT[nearest(TERRE, r, gr, b)];
    }
    for (const i of spread(hi, tw, th)) hi[i] = HAUT[1];
    for (const i of spread(lo, tw, th)) lo[i] = PROFOND[2];
    const alt = new Int16Array(W * H), sea = new Int16Array(W * H);
    for (let j = 0; j < H; j++) {
      const py = Math.max(0, Math.min(th - 1, ((j + 0.5) / H) * th - 0.5)), y = py | 0, v = py - y, yb = Math.min(th - 1, y + 1);
      for (let i = 0; i < W; i++) {
        const px = Math.max(0, Math.min(tw - 1, ((i + 0.5) / W) * tw - 0.5)), x = px | 0, u = px - x, xr = Math.min(tw - 1, x + 1);
        const p = y * tw + x, q = y * tw + xr, r = yb * tw + x, t = yb * tw + xr, k = j * W + i;
        alt[k] = (hi[p] * (1 - u) + hi[q] * u) * (1 - v) + (hi[r] * (1 - u) + hi[t] * u) * v;
        sea[k] = (lo[p] * (1 - u) + lo[q] * u) * (1 - v) + (lo[r] * (1 - u) + lo[t] * u) * v;
      }
    }
    return { alt, sea };
  }

  /* opts : bbox [ouest, sud, est, nord] ; W, H ; relief (false = aplats) ; monde (image du monde en relief) ;
     quick (tout de suite, sans les tuiles) ; precis (relief aussi fin que l'image) ; fin (paliers serrés) ;
     fleuves (rang maximum, 0 = aucun) ; canaux ; cles (identifiants de fleuves mis en avant) ;
     front (année des frontières) ; camps (fonction nom de pays -> couleur) ;
     zones ([couleur, [[lat, lon]…]]) ; px (échelle des traits) */
  async function paint(opts) {
    const { bbox, W, H, px = 1 } = opts;
    await load();
    if (!geo) return null;
    // le relief n'a pas besoin d'être aussi fin que les traits : deux fois moins, soit quatre fois moins à télécharger et à calculer
    const div = opts.precis ? 1 : opts.quick ? 3 : 2, rw = Math.max(2, Math.round(W / div)), rh = Math.max(2, Math.round(H / div));
    const [fine, frontiers] = await Promise.all([opts.relief === false || opts.quick ? null : altitudes(bbox, rw, rh), opts.front ? front(opts.front) : null]);
    const ready = !fine && opts.monde && opts.relief !== false ? fromWorld(opts.monde, bbox, rw, rh) : null;
    const layers = fine ? await bands(fine, rw, rh, opts.fin) : ready ? await bands(ready.alt, rw, rh, opts.fin, ready.sea) : null;
    const cv = canvas(W, H), g = cv.getContext('2d');
    g.lineJoin = 'round'; g.lineCap = 'round';
    // 1. la mer, puis les terres découpées au trait de côte
    const terre = new Path2D(); path(terre, geo.terres, bbox, W, H, true);
    const fill = (img, flat) => { if (img) g.drawImage(img, 0, 0, W, H); else { g.fillStyle = flat; g.fillRect(0, 0, W, H); } };
    fill(layers?.sea, 'rgb(20,48,78)');
    g.save(); g.clip(terre, 'evenodd');
    fill(layers?.land, 'rgb(66,63,48)');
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
      g.globalAlpha = 0.74; g.drawImage(over, 0, 0); g.globalAlpha = 1;
    }
    g.restore();
    // 3. frontières
    if (frontiers) {
      g.beginPath();
      for (const { l } of frontiers) path(g, l, bbox, W, H, true);
      g.strokeStyle = opts.camps ? 'rgba(8,10,14,.6)' : 'rgba(232,224,196,.32)'; g.lineWidth = 1.1 * px; g.stroke();
    }
    // 4. eaux intérieures, côtes, fleuves, canaux
    g.beginPath(); path(g, geo.lacs, bbox, W, H, true); g.fillStyle = EAU; g.fill('evenodd');
    g.strokeStyle = COTE; g.lineWidth = 1.15 * px; g.stroke(); g.stroke(terre);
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
