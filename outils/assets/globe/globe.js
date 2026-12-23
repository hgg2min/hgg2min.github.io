// Page « Globe » : une Terre qui tourne vers chaque grand axe d'échange ou chaque bataille au fil du défilement.
// Aucune bibliothèque : la sphère est dessinée par un petit programme WebGL, les routes par un canvas posé dessus,
// les cartes de bataille en SVG (fonds Natural Earth de batailles.json). Données : globe.json.
(() => {
  const D = JSON.parse(document.getElementById('gdata').textContent);
  const $ = (s, el = document) => el.querySelector(s);
  const wrap = $('.gwrap'), stage = $('.gstage'), glc = $('.gstage canvas.gl'), ov = $('.gstage canvas.ov'), fig = $('.gmap'), svg = $('.gmap svg'), legend = $('.gmap figcaption');
  const nav = $('.gnav'), stepsEl = $('.gsteps');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const RAD = Math.PI / 180;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const phone = () => innerWidth < 900;

  /* ---------- la sphère ---------- */
  const gl = glc.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  let U = null, texReady = false;
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `
      precision highp float;
      uniform sampler2D tex; uniform vec2 c; uniform float r; uniform float lat0; uniform float lon0; uniform float dim;
      const float PI = 3.14159265358979;
      void main(){
        vec2 p = (gl_FragCoord.xy - c) / r; float d = length(p);
        float edge = clamp((1.0 - d) * r + 0.5, 0.0, 1.0);
        float halo = d > 0.985 ? exp(-max(d - 1.0, 0.0) * 22.0) * 0.55 : 0.0;
        vec4 col = vec4(vec3(0.30, 0.55, 1.0) * halo, halo);
        if (edge > 0.0) {
          vec2 q = d > 1.0 ? p / d : p; float z = sqrt(max(0.0, 1.0 - dot(q, q)));
          float lat = asin(clamp(z * sin(lat0) + q.y * cos(lat0), -1.0, 1.0));
          float lon = lon0 + atan(q.x, z * cos(lat0) - q.y * sin(lat0));
          vec3 t = texture2D(tex, vec2(fract(lon / (2.0 * PI) + 0.5), 0.5 - lat / PI)).rgb;
          float light = 0.62 + 0.55 * max(dot(vec3(q, z), normalize(vec3(-0.45, 0.5, 0.75))), 0.0);
          t = t * light + vec3(0.22, 0.45, 0.95) * pow(1.0 - z, 2.6) * 0.75;
          col = mix(col, vec4(t, 1.0), edge);
        }
        gl_FragColor = col * dim;
      }`));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(['c', 'r', 'lat0', 'lon0', 'dim'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    const im = new Image();
    im.onload = () => {
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      texReady = true; kick();
    };
    im.src = 'assets/terre.jpg';
  }

  /* ---------- la vue : centre (lat, lon), zoom, et le vol d'une étape à l'autre ---------- */
  const view = { lat: 20, lon: 40, z: 1 };
  let flight = null;
  const angle = (a, b) => Math.acos(clamp(Math.sin(a.lat * RAD) * Math.sin(b.lat * RAD) + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((a.lon - b.lon) * RAD), -1, 1)) / RAD;
  function flyTo(lat, lon, z) {
    const from = { ...view }; let dlon = ((lon - from.lon + 540) % 360) - 180;
    const dist = angle(from, { lat, lon });
    if (reduce) { Object.assign(view, { lat, lon, z }); flight = null; kick(); return; }
    flight = { from, dlat: lat - from.lat, dlon, z, dist, t0: performance.now(), dur: 900 + Math.min(900, dist * 9) };
    kick();
  }

  /* ---------- projection orthographique (la même que celle de la sphère) ---------- */
  // « seen » : hauteur de la scène réellement à l'écran (plus petite tant que le titre de la page est visible)
  let W = 0, H = 0, R = 0, CX = 0, CY = 0, DPR = 1, seen = 0;
  const measure = () => { const v = clamp(innerHeight - stage.getBoundingClientRect().top, H * 0.5, H); if (Math.abs(v - seen) > 8) { seen = v; fitMap(); } };
  const header = $('header.top');
  let topH = 52;
  function layout() {
    topH = header?.offsetHeight || 0; wrap.style.setProperty('--top', topH + 'px');
    W = stage.clientWidth; H = stage.clientHeight; DPR = Math.min(devicePixelRatio || 1, 2);
    for (const c of [glc, ov]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
    if (gl) gl.viewport(0, 0, glc.width, glc.height);
    seen = 0; measure(); kick();
  }
  function project(lat, lon, lat0, lon0) {
    const a = lat * RAD, b = (lon - lon0) * RAD, o = lat0 * RAD;
    const x = Math.cos(a) * Math.sin(b);
    const y = Math.cos(o) * Math.sin(a) - Math.sin(o) * Math.cos(a) * Math.cos(b);
    const z = Math.sin(o) * Math.sin(a) + Math.cos(o) * Math.cos(a) * Math.cos(b);
    return [CX + R * x, CY - R * y, z];
  }
  // un trajet = une suite d'arcs de grand cercle, découpés finement
  function densify(pts) {
    const v = pts.map(([la, lo]) => { const a = la * RAD, b = lo * RAD; return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)]; });
    const out = [];
    for (let i = 0; i < v.length - 1; i++) {
      const p = v[i], q = v[i + 1], w = Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1));
      const n = Math.max(2, Math.ceil(w / (1.2 * RAD)));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const t = k / n, s = Math.sin(w) || 1, A = Math.sin((1 - t) * w) / s, B = Math.sin(t * w) / s;
        const x = A * p[0] + B * q[0], y = A * p[1] + B * q[1], z = A * p[2] + B * q[2];
        out.push([Math.atan2(z, Math.hypot(x, y)) / RAD, Math.atan2(y, x) / RAD]);
      }
    }
    return out;
  }

  /* ---------- les étapes ---------- */
  let tab = 'axes', steps = [], active = -1, shownAt = 0, lock = null;
  const link = ([label, url]) => `<a class="gfiche" href="${esc(url)}">Voir la fiche : ${esc(label)}</a>`;
  const figures = (list) => `<dl>${list.map(([v, l]) => `<div><dt>${esc(v)}</dt><dd>${esc(l)}</dd></div>`).join('')}</dl>`;
  // la première « phase » de Tsushima est le voyage de la flotte russe, montré sur le globe
  for (const b of D.batailles) b.list = [...(b.trajets ? [{ t: 'Octobre 1904 à mai 1905', d: 'La flotte russe fait presque le tour du monde. Une partie passe par Suez, le reste contourne l\'Afrique.', globe: true }] : []), ...b.phases];
  function build(which, at) {
    tab = which; active = -1; lock = null;
    const list = D[which];
    stepsEl.innerHTML = list.map((s, i) => which === 'axes'
      ? `<article class="gstep" data-i="${i}" id="g-${s.id}"><div class="gtxt"><h2>${esc(s.titre)}</h2><p class="gsous">${esc(s.sous)}</p><p>${esc(s.texte)}</p>${figures(s.chiffres)}${s.actu ? `<p class="gactu">${esc(s.actu)}</p>` : ''}<p class="glinks">${s.fiches.map(link).join('')}</p></div></article>`
      : `<article class="gstep" data-i="${i}" id="g-${s.id}"><div class="gtxt"><h2>${esc(s.titre)}</h2><p class="gsous">${esc(s.sous)}, ${esc(s.date)}</p><p>${esc(s.texte)}</p><ol class="gphases">${s.list.map((p, k) => `<li><button type="button" data-ph="${k}"><b>${esc(p.t)}</b><span>${esc(p.d)}</span></button></li>`).join('')}</ol>${figures(s.chiffres)}<p class="gactu">${esc(s.bilan)}</p><p class="glinks">${link(s.fiche)}</p></div></article>`).join('');
    nav.innerHTML = list.map((s, i) => `<button type="button" data-go="${i}">${esc(s.titre)}</button>`).join('');
    steps = [...stepsEl.children];
    for (const t of document.querySelectorAll('.gtabs button')) t.setAttribute('aria-selected', String(t.dataset.tab === which));
    fig.hidden = true; fig.classList.remove('on');
    if (at != null) jump(at, true); else { setActive(0); kick(); }
  }
  let phase = 0, auto = 0;
  function setActive(i) {
    if (i === active) return;
    active = i; shownAt = performance.now();
    steps.forEach((el, k) => el.classList.toggle('on', k === i));
    [...nav.children].forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    const cur = nav.children[i];
    if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2, behavior: 'smooth' });
    const s = D[tab][i];
    clearInterval(auto);
    if (tab === 'axes') { showMap(null); flyTo(s.vue[0], s.vue[1], s.vue[2]); }
    else {
      setPhase(0);
      if (!reduce) auto = setInterval(() => { if (document.hidden) return; setPhase((phase + 1) % D.batailles[active].list.length); }, 4600);
    }
  }
  function setPhase(k) {
    const b = D.batailles[active], p = b.list[k]; phase = k;
    steps[active].querySelectorAll('[data-ph]').forEach((el, j) => el.setAttribute('aria-pressed', String(j === k)));
    if (p.globe) { showMap(null); flyTo(b.vue[0], b.vue[1], b.vue[2]); shownAt = performance.now(); }
    else { flyTo(b.lieu[0], b.lieu[1], 2.3); showMap(b, b.phases.indexOf(p)); }
    kick();
  }

  /* ---------- la carte de bataille ---------- */
  let FONDS = null, mapFor = null;
  fetch('batailles.json').then((r) => r.json()).then((j) => { FONDS = j; if (tab === 'batailles' && active >= 0) { const k = phase; mapFor = null; setPhase(k); } }).catch(() => {});
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, parent) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };
  let box = { w: 1000, h: 1000 }, proj = (p) => p, fs = 24;
  function fitMap() {
    if (!mapFor) return;
    const mw = phone() ? W - 24 : Math.min(W * 0.48, 680), mh = phone() ? H * 0.39 : Math.max(280, seen - 170);
    const k = Math.min(mw / box.w, mh / box.h);
    const w = Math.round(box.w * k) + 'px'; svg.style.width = w; svg.style.height = Math.round(box.h * k) + 'px';
    fig.style.width = phone() ? '' : w; // au téléphone, la légende garde toute la largeur
    fs = (phone() ? 11 : 13) / k; svg.style.setProperty('--fs', fs + 'px');
  }
  function drawBase(b) {
    svg.replaceChildren();
    const dbp = b.carte === 'dbp';
    const f = dbp ? null : FONDS?.[b.carte];
    box = dbp ? { w: 1000, h: 1150 } : f ? { w: f.w, h: f.h } : { w: 1000, h: 800 };
    proj = dbp || !f ? (p) => p : ([lat, lon]) => [(lon - f.bbox[0]) / (f.bbox[2] - f.bbox[0]) * f.w, (f.bbox[3] - lat) / (f.bbox[3] - f.bbox[1]) * f.h];
    svg.setAttribute('viewBox', `0 0 ${box.w} ${box.h}`); mapFor = b; fitMap();
    el('rect', { width: box.w, height: box.h, class: dbp ? 'terre' : 'mer' }, svg);
    if (f) { el('path', { d: f.land, class: 'terre' }, svg); el('path', { d: f.lacs, class: 'mer' }, svg); el('path', { d: f.fleuves, class: 'fleuve' }, svg); }
    if (dbp) {
      // les collines autour de la cuvette, la rivière Nam Youm et la piste d'aviation
      for (const [x, y, rx, ry] of [[880, 190, 190, 170], [930, 520, 150, 250], [120, 560, 160, 330], [170, 130, 200, 150], [880, 930, 170, 170], [500, 20, 260, 110]]) for (let n = 0; n < 4; n++) el('ellipse', { cx: x, cy: y, rx: rx * (1 - n * 0.22), ry: ry * (1 - n * 0.22), class: 'relief' }, svg);
      el('path', { d: 'M560 0C540 180 470 260 505 420S580 640 540 760S470 930 520 1150', class: 'fleuve large' }, svg);
      el('rect', { x: 462, y: 340, width: 22, height: 260, class: 'piste', transform: 'rotate(-6 473 470)' }, svg);
    }
    if (b.parallele && f) { const y = proj([b.parallele, f.bbox[0]])[1]; el('line', { x1: 0, x2: box.w, y1: y, y2: y, class: 'parallele' }, svg); el('text', { x: box.w - 14, y: y - 12, class: 'petit', 'text-anchor': 'end' }, svg).textContent = `${b.parallele}e parallèle`; }
    el('g', { class: 'action' }, svg);
    const names = el('g', {}, svg);
    for (const l of b.lieux) {
      const [name, a, c, side] = l, [x, y] = dbp ? [a, c] : proj([a, c]);
      el('circle', { cx: x, cy: y, r: dbp ? 17 : 6, class: dbp ? 'point' : 'ville', 'data-n': name }, names);
      const gap = dbp ? 26 : 14;
      const at = { e: [x + gap, y + fs * 0.34, 'start'], o: [x - gap, y + fs * 0.34, 'end'], n: [x, y - gap, 'middle'], s: [x, y + gap + fs * 0.8, 'middle'] }[side || 'e'];
      el('text', { x: at[0], y: at[1], 'text-anchor': at[2] }, names).textContent = name;
    }
    // mers et fleuves en italique, régions en capitales discrètes
    for (const [name, a, c, kind] of b.eaux || []) { const [x, y] = proj([a, c]); el('text', { x, y, 'text-anchor': 'middle', class: kind === 'z' ? 'region' : 'eau' }, names).textContent = name; }
    legend.innerHTML = `<b></b><span class="a">${esc(b.camps.a)}</span><span class="b">${esc(b.camps.b)}</span>${b.note ? `<small>${esc(b.note)}</small>` : ''}`;
  }
  // courbe douce passant par les points (Catmull-Rom converti en Bézier)
  const curve = (pts) => pts.map((p, i) => {
    if (!i) return `M${p[0]} ${p[1]}`;
    const a = pts[i - 2] || pts[i - 1], b = pts[i - 1], d = pts[i + 1] || p;
    return `C${b[0] + (p[0] - a[0]) / 6} ${b[1] + (p[1] - a[1]) / 6} ${p[0] - (d[0] - b[0]) / 6} ${p[1] - (d[1] - b[1]) / 6} ${p[0]} ${p[1]}`;
  }).join('');
  function showMap(b, k) {
    if (!b) { fig.classList.remove('on'); glDimTo = 1; return; }
    if (b.carte !== 'dbp' && !FONDS) return;
    if (mapFor !== b) drawBase(b);
    fig.hidden = false; requestAnimationFrame(() => fig.classList.add('on')); glDimTo = 0.22;
    const g = $('.action', svg); g.replaceChildren();
    $('b', legend).textContent = b.phases[k].t;
    const P = b.phases[k], dbp = b.carte === 'dbp', pt = (p) => (dbp ? p : proj(p)), u = fs / 13;
    for (const z of P.z || []) el('path', { d: curve([...z, z[0]].map(pt)), class: 'poche' }, g);
    for (const l of P.l || []) el('path', { d: curve(l.map(pt)), class: 'front' }, g);
    for (const [side, pts] of P.f) {
      const q = pts.map(pt), d = curve(q), [x1, y1] = q[q.length - 2], [x2, y2] = q[q.length - 1];
      const path = el('path', { d, class: `fleche ${side}`, 'stroke-width': 4.5 * u }, g);
      const a = Math.atan2(y2 - y1, x2 - x1), s = 13 * u;
      const head = el('path', { d: `M${x2 + Math.cos(a) * s * 0.7} ${y2 + Math.sin(a) * s * 0.7}L${x2 + Math.cos(a + 2.45) * s} ${y2 + Math.sin(a + 2.45) * s}L${x2 + Math.cos(a - 2.45) * s} ${y2 + Math.sin(a - 2.45) * s}Z`, class: `pointe ${side}` }, g);
      if (!reduce) {
        const len = path.getTotalLength();
        path.animate([{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], { duration: 1300, easing: 'ease-in-out', fill: 'backwards', delay: 200 });
        head.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: 'backwards', delay: 1400 });
      }
    }
    for (const p of P.x || []) { const [x, y] = pt(p), s = 8 * u; el('path', { d: `M${x - s} ${y - s}L${x + s} ${y + s}M${x + s} ${y - s}L${x - s} ${y + s}`, class: 'choc', 'stroke-width': 3 * u }, g); }
  }

  /* ---------- dessin ---------- */
  let raf = 0, glDim = 1, glDimTo = 1, visible = true;
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0;
    if (!W || !visible || document.hidden) return;
    if (flight) {
      const f = flight, k = clamp((now - f.t0) / f.dur), e = inOut(k);
      view.lat = f.from.lat + f.dlat * e; view.lon = f.from.lon + f.dlon * e;
      view.z = lerp(f.from.z, f.z, e) * (1 - 0.16 * Math.sin(Math.PI * e) * Math.min(1, f.dist / 70));
      if (k >= 1) flight = null;
    }
    glDim += (glDimTo - glDim) * 0.08;
    const drift = reduce || flight ? 0 : Math.sin(now / 9000) * 2.5 / view.z;
    const lat = view.lat, lon = view.lon + drift;
    measure();
    const base = phone() ? Math.min(W * 0.44, H * 0.23) : Math.min(W * 0.27, seen * 0.4);
    R = base * view.z; CX = phone() ? W * 0.5 : W * 0.66; CY = phone() ? H * 0.31 : seen * 0.53;
    if (gl && texReady) {
      gl.uniform2f(U.c, CX * DPR, (H - CY) * DPR); gl.uniform1f(U.r, R * DPR);
      gl.uniform1f(U.lat0, lat * RAD); gl.uniform1f(U.lon0, lon * RAD); gl.uniform1f(U.dim, glDim);
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    drawRoutes(now, lat, lon);
    if (!reduce || flight) kick();
  }
  const cache = new Map();
  const dense = (r) => cache.get(r) || (cache.set(r, densify(r)), cache.get(r));
  function drawRoutes(now, lat, lon) {
    const c = ov.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    if (active < 0 || !fig.hidden && fig.classList.contains('on')) return;
    const s = D[tab][active], routes = tab === 'axes' ? s.routes : s.trajets || [];
    const points = tab === 'axes' ? s.points : [[s.titre, s.lieu[0], s.lieu[1]]];
    const grow = reduce ? 1 : clamp((now - shownAt - 350) / 2200);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const r of routes) {
      const pts = dense(r), n = Math.ceil(pts.length * grow);
      c.beginPath(); let pen = false;
      for (let i = 0; i < n; i++) {
        const [x, y, z] = project(pts[i][0], pts[i][1], lat, lon);
        if (z <= 0.02) { pen = false; continue; }
        if (pen) c.lineTo(x, y); else c.moveTo(x, y);
        pen = true;
      }
      c.setLineDash([]); c.strokeStyle = 'rgba(255,186,73,.28)'; c.lineWidth = 7; c.stroke();
      c.strokeStyle = '#ffc45e'; c.lineWidth = 2.2; c.stroke();
      if (!reduce) { c.setLineDash([1, 17]); c.lineDashOffset = -now / 38; c.strokeStyle = '#fff6dd'; c.lineWidth = 4.2; c.stroke(); c.setLineDash([]); }
    }
    c.font = `600 ${phone() ? 11.5 : 13}px Inter, system-ui, sans-serif`; c.textBaseline = 'middle';
    const taken = [];
    for (const [name, a, b] of points) {
      const [x, y, z] = project(a, b, lat, lon);
      if (z <= 0.08) continue;
      c.beginPath(); c.arc(x, y, 4, 0, 6.2832); c.fillStyle = '#fff6dd'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#8a4b00'; c.stroke();
      const w = c.measureText(name).width;
      let tx = x + 9, ty = y;
      if (tx + w > W - 6) tx = x - 9 - w;
      for (let k = 0; k < 4 && taken.some((t) => Math.abs(t[1] - ty) < 15 && tx < t[0] + t[2] && tx + w > t[0]); k++) ty += 15;
      taken.push([tx, ty, w]);
      c.lineWidth = 3.5; c.strokeStyle = 'rgba(6,10,18,.85)'; c.strokeText(name, tx, ty); c.fillStyle = '#f7f1e2'; c.fillText(name, tx, ty);
    }
  }

  /* ---------- défilement ---------- */
  function onScroll() {
    if (lock || !steps.length) return;
    const limit = innerHeight * (phone() ? 0.7 : 0.55);
    let i = 0; steps.forEach((s, k) => { if (s.getBoundingClientRect().top <= limit) i = k; });
    setActive(i);
  }
  // clic dans la barre : un seul mouvement vers l'étape, sans s'arrêter aux étapes traversées
  function jump(i, instant) {
    const y1 = Math.max(0, scrollY + steps[i].getBoundingClientRect().top - topH);
    setActive(i);
    if (reduce || instant) { scrollTo({ top: y1, behavior: 'instant' }); return; }
    const y0 = scrollY, t0 = performance.now(), dur = Math.min(1600, 600 + Math.abs(y1 - y0) / 6), me = (lock = {});
    const go = (now) => {
      if (lock !== me) return;
      const k = clamp((now - t0) / dur);
      scrollTo({ top: lerp(y0, y1, inOut(k)), behavior: 'instant' });
      if (k < 1) requestAnimationFrame(go); else lock = null;
    };
    requestAnimationFrame(go);
  }
  const release = () => { lock = null; };
  for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, release, { passive: true });
  addEventListener('scroll', () => { onScroll(); kick(); }, { passive: true });
  addEventListener('resize', () => layout());
  document.addEventListener('visibilitychange', kick);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(wrap);
  nav.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) jump(+b.dataset.go); });
  stepsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ph]'); if (!b) return;
    const i = +b.closest('.gstep').dataset.i;
    if (i !== active) setActive(i);
    clearInterval(auto); setPhase(+b.dataset.ph);
  });
  $('.gtabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]'); if (!b || b.dataset.tab === tab) return;
    history.replaceState(null, '', '#' + b.dataset.tab);
    clearInterval(auto); build(b.dataset.tab);
    jump(0);
  });

  /* ---------- départ : #axes, #batailles ou l'identifiant d'une étape ---------- */
  const h = decodeURIComponent(location.hash.slice(1));
  const which = h === 'batailles' || D.batailles.some((b) => b.id === h) ? 'batailles' : 'axes';
  const at = D[which].findIndex((s) => s.id === h);
  layout(); build(which, at > 0 ? at : null);
})();
