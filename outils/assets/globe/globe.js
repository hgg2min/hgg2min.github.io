// Page « Globe » : une Terre qui tourne vers chaque grand axe d'échange ou chaque bataille au fil du défilement.
// Aucune bibliothèque : la sphère est dessinée par un petit programme WebGL, les routes par un canvas posé dessus,
// les batailles directement sur la sphère : la zone devient un aplat (fonds Natural Earth ou relief en couleurs unies),
// les flèches et les noms sont tracés par-dessus. On peut tourner et zoomer librement. Données : globe.json.
(() => {
  const D = JSON.parse(document.getElementById('gdata').textContent);
  const $ = (s, el = document) => el.querySelector(s);
  const wrap = $('.gwrap'), stage = $('.gstage'), glc = $('.gstage canvas.gl'), ov = $('.gstage canvas.ov'), legend = $('.glegend'), explorer = $('.gexplore');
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
      uniform sampler2D tex; uniform sampler2D fig; uniform vec4 box; uniform float figA; uniform vec2 c; uniform float r; uniform float lat0; uniform float lon0; uniform float dim;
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
          if (figA > 0.0) {
            vec2 uv = vec2((mod(lon - box.x + PI, 2.0 * PI) - PI) / (box.z - box.x), (box.w - lat) / (box.w - box.y));
            float grey = dot(t, vec3(0.3, 0.55, 0.15));
            t = mix(t, vec3(grey) * 0.34, figA * 0.85); // autour de la zone : la Terre s'éteint
            if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) {
              vec4 f = texture2D(fig, uv);
              float fade = smoothstep(0.0, 0.07, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
              t = mix(t, f.rgb, figA * f.a * fade);
            }
          }
          col = mix(col, vec4(t, 1.0), edge);
        }
        gl_FragColor = col * dim;
      }`));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(['c', 'r', 'lat0', 'lon0', 'dim', 'tex', 'fig', 'box', 'figA'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    gl.uniform1i(U.tex, 0); gl.uniform1i(U.fig, 1);
    const im = new Image();
    im.onload = () => {
      const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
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
    const dip = dist > 1.5 ? Math.max(0, Math.log(Math.min(from.z, z))) * Math.min(1, dist / 40) : 0;
    const span = Math.abs(Math.log(z / from.z)) + 2 * dip;
    flight = { from, dlat: lat - from.lat, dlon, z, dist, dip, t0: performance.now(), dur: 900 + Math.min(1600, dist * 9 + span * 190) };
    kick();
  }

  /* ---------- projection orthographique (la même que celle de la sphère) ---------- */
  // « seen » : hauteur de la scène réellement à l'écran (plus petite tant que le titre de la page est visible)
  let W = 0, H = 0, R = 0, CX = 0, CY = 0, DPR = 1, seen = 0;
  const measure = () => { const v = clamp(innerHeight - stage.getBoundingClientRect().top, H * 0.5, H); if (Math.abs(v - seen) > 8) seen = v; };
  // où se place le globe (centre, rayon, place libre pour zoomer) selon l'onglet et l'écran
  function geom() {
    if (tab === 'chrono') {
      const fh = $('.gfrise').offsetHeight || 52;
      if (phone()) { const free = Math.max(160, H - $('.gpanel').offsetHeight - fh - 8); return { cx: W / 2, cy: free / 2 + 4, base: Math.min(W * 0.45, free * 0.47), sw: W * 0.44, sh: free * 0.44 }; }
      const left = $('.gpanel').offsetLeft + $('.gpanel').offsetWidth + 16, aw = W - left, ah = H - fh - 24;
      const under = scene?.zoomId ? 56 : 0; // la légende d'un zoom occupe le haut
      return { cx: left + aw / 2, cy: (ah + under) / 2 + 8, base: Math.min(aw * 0.42, ah * 0.45), sw: aw * 0.42, sh: (ah - under) * 0.44 };
    }
    return { cx: explore || phone() ? W * 0.5 : W * 0.66, cy: explore ? H * 0.5 : phone() ? H * 0.31 : seen * 0.53,
      base: phone() ? Math.min(W * 0.44, H * 0.23) : Math.min(W * 0.27, (seen || H) * 0.4), sw: phone() ? W * 0.47 : W * 0.25, sh: phone() ? H * 0.19 : (seen || H) * 0.37 };
  }
  const baseR = () => geom().base;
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
  function openZoom(box, id) {
    box.innerHTML = `<p>${esc(D.zooms[id].texte)}</p>${arrowList(D.zooms[id].fleches)}${codesFor([D.zooms[id].texte, D.zooms[id].fleches])}`;
    box.removeAttribute('hidden'); showZoom(id);
    if (tab === 'chrono') { card.classList.add('zooming'); card.scrollTo({ top: box.previousElementSibling.offsetTop - 50, behavior: reduce ? 'instant' : 'smooth' }); }
  }
  function setMode(chrono) {
    wrap.classList.toggle('chrono', chrono);
    for (const el of [$('.gpanel'), $('.gfrise')]) el.hidden = !chrono;
  }
  function build(which, at) {
    tab = which; active = -1; lock = null;
    for (const t of document.querySelectorAll('.gtabs button')) t.setAttribute('aria-selected', String(t.dataset.tab === which));
    clearInterval(auto); stopPlay(); scene = null; figTo = 0; legend.hidden = true;
    setMode(which === 'chrono');
    if (which === 'chrono') {
      steps = []; stepsEl.innerHTML = ''; nav.innerHTML = '';
      layout(); filterList(); select(-1); flyTo(30, 20, 1); return;
    }
    const list = D[which];
    stepsEl.innerHTML = list.map((s, i) => which === 'axes'
      ? `<article class="gstep" data-i="${i}" id="g-${s.id}"><div class="gtxt"><h2>${esc(s.titre)}</h2><p class="gsous">${esc(s.sous)}</p><p>${esc(s.texte)}</p>${figures(s.chiffres)}${s.actu ? `<p class="gactu">${esc(s.actu)}</p>` : ''}${s.zooms ? `<p class="gzooms">${s.zooms.map((z) => `<button type="button" data-zoom="${esc(z)}">${esc(D.zooms[z].bouton)}</button>`).join('')}</p><div class="gzoomtxt" hidden></div>` : ''}<p class="glinks">${s.fiches.map(link).join('')}</p></div></article>`
      : `<article class="gstep" data-i="${i}" id="g-${s.id}"><div class="gtxt"><h2>${esc(s.titre)}</h2><p class="gsous">${esc(s.sous)}, ${esc(s.date)}</p><p>${esc(s.texte)}</p><ol class="gphases">${s.list.map((p, k) => `<li><button type="button" data-ph="${k}"><b>${esc(p.t)}</b><span>${esc(p.d)}</span></button></li>`).join('')}</ol>${codesFor([s.texte, s.lieux, s.phases])}${figures(s.chiffres)}<p class="gactu">${esc(s.bilan)}</p><p class="glinks">${link(s.fiche)}</p></div></article>`).join('');
    nav.innerHTML = list.map((s, i) => `<button type="button" data-go="${i}">${esc(s.titre)}</button>`).join('');
    steps = [...stepsEl.children];
    layout();
    if (at != null) jump(at, true); else { setActive(0); kick(); }
  }
  let phase = 0, auto = 0;
  function setActive(i) {
    if (i === active) return;
    held = false;
    active = i; shownAt = performance.now();
    steps.forEach((el, k) => el.classList.toggle('on', k === i));
    [...nav.children].forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
    const cur = nav.children[i];
    if (cur && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2, behavior: 'smooth' });
    const s = D[tab][i];
    clearInterval(auto);
    steps[i].querySelector('.gzoomtxt')?.setAttribute('hidden', '');
    if (tab === 'axes') { showMap(null); flyTo(s.vue[0], s.vue[1], s.vue[2]); }
    else {
      setPhase(0);
      if (!reduce) auto = setInterval(() => { if (document.hidden || held) return; setPhase((phase + 1) % D.batailles[active].list.length); }, 4600);
    }
  }
  function setPhase(k) {
    held = false;
    const b = D.batailles[active], p = b.list[k]; phase = k;
    steps[active].querySelectorAll('[data-ph]').forEach((el, j) => el.setAttribute('aria-pressed', String(j === k)));
    if (p.globe) { showMap(null); flyTo(b.vue[0], b.vue[1], b.vue[2]); shownAt = performance.now(); }
    else showMap(b, b.phases.indexOf(p));
    kick();
  }

  /* ---------- la zone en aplat : une image par champ de bataille ou par zoom, plaquée sur la sphère ---------- */
  let FONDS = null, scene = null, sceneAt = 0, figTo = 0, figA = 0, figTex = null, boxRad = [0, 0, 1, 1];
  fetch('batailles.json').then((r) => r.json()).then((j) => { FONDS = j; if (tab === 'batailles' && active >= 0 && !scene) setPhase(phase); }).catch(() => {});
  const COL = { mer: '#14304e', terre: '#4a4636', cote: '#b0a578', fleuve: '#5a92c4' };
  const figures_ = new Map();
  function figure(b) { // renvoie { canvas, bbox: [ouest, sud, est, nord] }
    if (figures_.has(b.id)) return figures_.get(b.id);
    const f = FONDS?.[b.carte];
    if (!f) return null;
    const [w, s, e, n] = f.bbox, mx = (e - w) * 0.5, my = (n - s) * 0.5;
    const bbox = [w - mx, s - my, e + mx, n + my];
    const c = document.createElement('canvas'); c.width = 2048; c.height = 2048;
    const g = c.getContext('2d');
    g.fillStyle = COL.mer; g.fillRect(0, 0, 2048, 2048);
    g.setTransform(1024 / f.w, 0, 0, 1024 / f.h, 512, 512); // la boîte du champ de bataille au centre, sa marge autour
    const land = new Path2D(f.land); g.fillStyle = COL.terre; g.fill(land); g.strokeStyle = COL.cote; g.lineWidth = f.w / 560; g.stroke(land);
    g.fillStyle = COL.mer; g.fill(new Path2D(f.lacs));
    g.strokeStyle = COL.fleuve; g.lineWidth = f.w / 480; g.stroke(new Path2D(f.fleuves));
    const out = { canvas: c, bbox, core: [w, s, e, n] };
    figures_.set(b.id, out);
    return out;
  }
  const images = new Map();
  // une carte de relief (zoom détaillé ou bataille) : chargée une fois, posée si la scène est toujours la même
  function loadFigure(src, bbox, still) {
    let im = images.get(src);
    if (!im) { im = new Image(); images.set(src, im); im.src = 'assets/' + src; }
    if (im.complete && im.naturalWidth) putTexture(im, bbox); else im.addEventListener('load', () => { if (still()) putTexture(im, bbox); }, { once: true });
  }
  const CODES = D.codes || [];
  // les noms de code et surnoms présents dans un texte, avec leur explication
  function codesFor(data) {
    const txt = JSON.stringify(data);
    const found = CODES.filter((c) => c.noms.some((n) => new RegExp(`(?<![\\p{L}])${n}(?![\\p{L}])`, 'u').test(txt)));
    return found.length ? `<div class="gcodes"><h3>Que veulent dire ces noms ?</h3>${found.map((c) => `<p><b>${esc(c.titre)}</b>${esc(c.texte)}</p>`).join('')}</div>` : '';
  }
  function putTexture(src, [w, s, e, n]) {
    boxRad = [w * RAD, s * RAD, e * RAD, n * RAD]; figTo = 1;
    if (!gl) return;
    figTex = figTex || gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, figTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.activeTexture(gl.TEXTURE0); kick();
  }
  // zoom qu'il faut pour que la boîte remplisse l'écran
  function zoomFor([w, s, e, n]) {
    const lat = (s + n) / 2, hx = Math.sin(((e - w) / 2) * Math.cos(lat * RAD) * RAD), hy = Math.sin(((n - s) / 2) * RAD);
    const g = geom();
    return Math.min(g.sw / hx, g.sh / hy) / g.base;
  }
  function showMap(b, k) {
    if (!b) { scene = null; figTo = 0; legend.hidden = true; return; }
    const fg = b.img ? { core: b.bbox } : figure(b);
    if (!fg) return;
    const same = scene?.id === b.id;
    scene = { id: b.id, b, P: b.phases[k], core: fg.core }; sceneAt = performance.now();
    const [w, s, e, n] = fg.core;
    if (!same) {
      if (b.img) loadFigure(b.img, b.bbox, () => scene?.id === b.id); else putTexture(fg.canvas, fg.bbox);
      flyTo((s + n) / 2, (w + e) / 2, zoomFor(fg.core) * (b.zoomk || 1));
    }
    legend.hidden = false; legend.className = 'glegend bataille';
    legend.innerHTML = `<b>${esc(scene.P.t)}</b><span class="a">${esc(b.camps.a)}</span><span class="b">${esc(b.camps.b)}</span>${(b.legende || []).map(([c, l]) => `<i style="--c:${esc(c)}">${esc(l)}</i>`).join('')}${b.note ? `<small>${esc(b.note)}</small>` : ''}`;
    kick();
  }
  function showZoom(id) {
    const z = D.zooms[id], [w, s, e, n] = z.bbox;
    scene = { zoomId: id, z }; sceneAt = performance.now(); legend.hidden = false; legend.className = 'glegend zoom';
    legend.innerHTML = `<b>${esc(z.titre)}</b>${z.legende.map(([c, l]) => `<i style="--c:${esc(c)}">${esc(l)}</i>`).join('')}<span class="zb">Riposte</span><span class="r">Offensive</span><span class="o">Flux ou aide</span>`;
    loadFigure(z.img, z.bbox, () => scene?.zoomId === id); flyTo(z.vue[0], z.vue[1], zoomFor(z.bbox) * (z.vue[2] || 1)); kick();
  }

  // courbe douce (Catmull-Rom) échantillonnée, en latitude et longitude
  function smooth(pts) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] || c;
      for (let k = i ? 1 : 0; k <= 24; k++) {
        const t = k / 24, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
      }
    }
    return out;
  }
  function trace(c, pts, lat, lon, part = 1) { // trace la ligne sur la sphère ; renvoie les deux derniers points dessinés
    const n = Math.max(2, Math.ceil(pts.length * part));
    let prev = null, last = null, pen = false;
    c.beginPath();
    for (let i = 0; i < n && i < pts.length; i++) {
      const [x, y, z] = project(pts[i][0], pts[i][1], lat, lon);
      if (z <= 0.02) { pen = false; continue; }
      if (pen) c.lineTo(x, y); else c.moveTo(x, y);
      pen = true;
      if (!last || Math.hypot(x - last[0], y - last[1]) > 3) { prev = last; last = [x, y]; }
    }
    return [prev, last];
  }
  function label(c, taken, text, x, y, o = {}) {
    const w = c.measureText(text).width;
    let tx = o.center ? x - w / 2 : o.left ? x - 9 - w : x + 9, ty = y;
    if (!o.center && !o.left && tx + w > W - 6) tx = x - 9 - w;
    for (let k = 0; k < 4 && taken.some((t) => Math.abs(t[1] - ty) < 15 && tx < t[0] + t[2] && tx + w > t[0]); k++) ty += 15;
    taken.push([tx, ty, w]);
    c.lineJoin = 'round'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(6,10,18,.85)'; c.strokeText(text, tx, ty); c.fillStyle = o.color || '#f7f1e2'; c.fillText(text, tx, ty);
  }
  function drawBattle(c, now, lat, lon) {
    const { b, P } = scene, ll = (p) => p;
    const side = { a: '#7db4ff', b: '#ff6a58' }, since = now - sceneAt, grow = reduce ? 1 : inOut(clamp((since - 700) / 1500));
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (b.riviere) { trace(c, curve(b.riviere), lat, lon); c.lineWidth = 3.2; c.strokeStyle = '#6ea8de'; c.stroke(); }
    if (b.piste) { trace(c, curve(b.piste), lat, lon); c.lineCap = 'butt'; c.lineWidth = 11; c.strokeStyle = 'rgba(10,10,12,.8)'; c.stroke(); c.lineWidth = 7; c.strokeStyle = '#d8d4c4'; c.stroke(); c.setLineDash([6, 6]); c.lineWidth = 1.2; c.strokeStyle = '#3a372c'; c.stroke(); c.setLineDash([]); c.lineCap = 'round'; }
    for (const z of P.za || []) { trace(c, smooth([...z, z[0]]), lat, lon); c.fillStyle = 'rgba(88,156,255,.34)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#8cc0ff'; c.stroke(); }
    if (b.parallele) { const [w, , e] = scene.core; c.setLineDash([8, 6]); c.strokeStyle = 'rgba(244,238,220,.55)'; c.lineWidth = 1.4; trace(c, smooth([[b.parallele, w - 1], [b.parallele, (w + e) / 2], [b.parallele, e + 1]]), lat, lon); c.stroke(); c.setLineDash([]); }
    for (const z of P.z || []) { trace(c, smooth([...z, z[0]].map(ll)), lat, lon); c.fillStyle = 'rgba(239,91,76,.3)'; c.fill(); c.setLineDash([6, 5]); c.lineWidth = 1.6; c.strokeStyle = '#ff6a58'; c.stroke(); c.setLineDash([]); }
    for (const l of P.l || []) { trace(c, smooth(l.map(ll)), lat, lon); c.setLineDash([2, 6]); c.lineWidth = 3; c.strokeStyle = b.za || b.img ? '#ff9a8a' : '#f4eedc'; c.stroke(); c.setLineDash([]); }
    for (const [who, pts] of P.f) {
      if (grow <= 0) break;
      const [prev, last] = trace(c, smooth(pts.map(ll)), lat, lon, grow);
      c.lineWidth = 7.5; c.strokeStyle = 'rgba(6,10,18,.6)'; c.stroke(); c.lineWidth = 4.5; c.strokeStyle = side[who]; c.stroke();
      if (!prev) continue;
      const a = Math.atan2(last[1] - prev[1], last[0] - prev[0]), k = 13;
      c.beginPath(); c.moveTo(last[0] + Math.cos(a) * k * 0.8, last[1] + Math.sin(a) * k * 0.8);
      for (const d of [2.45, -2.45]) c.lineTo(last[0] + Math.cos(a + d) * k, last[1] + Math.sin(a + d) * k);
      c.closePath(); c.fillStyle = side[who]; c.fill();
    }
    for (const p of P.x || []) { const [x, y, z] = project(...ll(p), lat, lon); if (z <= 0) continue; c.beginPath(); c.moveTo(x - 8, y - 8); c.lineTo(x + 8, y + 8); c.moveTo(x + 8, y - 8); c.lineTo(x - 8, y + 8); c.lineWidth = 3; c.strokeStyle = '#ffd27a'; c.stroke(); }
    const taken = [];
    c.textBaseline = 'middle';
    c.font = `600 ${phone() ? 11.5 : 13}px Inter, system-ui, sans-serif`;
    for (const [name, a, bb, who, side_] of b.lieux) {
      const [x, y, z] = project(a, bb, lat, lon);
      if (z <= 0.05) continue;
      const post = b.img && who === 'a', foe = b.img && who === 'b';
      c.beginPath(); c.arc(x, y, post ? 6.5 : foe ? 5 : 3.5, 0, 6.2832); c.fillStyle = post ? '#1d3a66' : foe ? '#7a1f16' : '#fff6dd'; c.fill(); c.lineWidth = post || foe ? 2 : 1.5; c.strokeStyle = post ? '#9cc3ff' : foe ? '#ff9a8a' : '#4a3a10'; c.stroke();
      label(c, taken, name, x, y, { left: side_ === 'l', color: foe ? '#ffb8ad' : undefined });
    }
    for (const [name, a, bb, kind] of b.eaux || []) {
      const [x, y, z] = project(a, bb, lat, lon);
      if (z <= 0.05) continue;
      c.font = kind === 'z' ? `600 11px Inter, system-ui, sans-serif` : `italic 400 ${phone() ? 12 : 13.5}px "Source Serif 4", Georgia, serif`;
      label(c, taken, kind === 'z' ? name.toUpperCase() : name, x, y, { center: true, color: kind === 'z' ? '#c9c2a8' : '#9cc3ea' });
    }
  }
  function drawZoom(c, now, lat, lon) {
    const z = scene.z, rel = view.z / zoomFor(z.bbox), taken = [];
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const r of z.routes) {
      trace(c, smooth(r), lat, lon, reduce ? 1 : inOut(clamp((now - sceneAt - 800) / 2200)));
      c.strokeStyle = 'rgba(255,186,73,.3)'; c.lineWidth = 8; c.stroke(); c.strokeStyle = '#ffc45e'; c.lineWidth = 2.2; c.stroke();
      if (!reduce) { c.setLineDash([1, 17]); c.lineDashOffset = -now / 38; c.strokeStyle = '#fff6dd'; c.lineWidth = 4.2; c.stroke(); c.setLineDash([]); }
    }
    for (const l of z.lignes || []) { trace(c, curve(l), lat, lon); c.setLineDash([7, 6]); c.lineWidth = 1.6; c.strokeStyle = 'rgba(244,238,220,.7)'; c.stroke(); c.setLineDash([]); }
    drawArrows(c, z.fleches || [], now, lat, lon);
    c.textBaseline = 'middle';
    // niveau 1 : les grands repères ; les suivants apparaissent quand on zoome
    for (const [name, a, b, level] of z.points) {
      if (level === 2 && rel < 1.35) continue;
      if (level === 3 && rel < 2.6) continue;
      const [x, y, v] = project(a, b, lat, lon);
      if (v <= 0.05) continue;
      c.font = `600 ${phone() ? 11.5 : 13}px Inter, system-ui, sans-serif`;
      c.beginPath(); c.rect(x - 4, y - 4, 8, 8); c.fillStyle = '#fff6dd'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#4a3a10'; c.stroke();
      label(c, taken, name, x, y);
    }
    for (const [name, a, b, kind] of z.eaux) {
      const [x, y, v] = project(a, b, lat, lon);
      if (v <= 0.05) continue;
      c.font = kind === 'z' ? `600 11px Inter, system-ui, sans-serif` : `italic 400 ${phone() ? 12 : 14}px "Source Serif 4", Georgia, serif`;
      label(c, taken, kind === 'z' ? name.toUpperCase() : name, x, y, { center: true, color: kind === 'z' ? '#d8cfae' : '#a9cdf0' });
    }
  }

  /* ---------- dessin ---------- */
  let raf = 0, visible = true, held = false, explore = false;
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function frame(now) {
    raf = 0;
    if (!W || !visible || document.hidden) return;
    if (flight) {
      const f = flight, k = clamp((now - f.t0) / f.dur), e = inOut(k);
      view.lat = f.from.lat + f.dlat * e; view.lon = f.from.lon + f.dlon * e;
      view.z = Math.exp(lerp(Math.log(f.from.z), Math.log(f.z), e) - f.dip * Math.sin(Math.PI * e)) * (1 - 0.16 * Math.sin(Math.PI * e) * Math.min(1, f.dist / 70));
      if (k >= 1) flight = null;
    }
    figA += (figTo - figA) * 0.07;
    const drift = reduce || flight || scene || held || (tab === 'chrono' && C.sel >= 0) ? 0 : Math.sin(now / 9000) * 2.5 / view.z;
    const lat = view.lat, lon = view.lon + drift;
    measure();
    const g = geom(); R = g.base * view.z; CX = g.cx; CY = g.cy;
    if (gl && texReady) {
      gl.uniform2f(U.c, CX * DPR, (H - CY) * DPR); gl.uniform1f(U.r, R * DPR);
      gl.uniform1f(U.lat0, lat * RAD); gl.uniform1f(U.lon0, lon * RAD); gl.uniform1f(U.dim, 1); gl.uniform1f(U.figA, figA); gl.uniform4fv(U.box, boxRad);
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    drawRoutes(now, lat, lon);
    if (!reduce || flight) kick();
  }
  const cache = new Map();
  const dense = (r) => cache.get(r) || (cache.set(r, densify(r)), cache.get(r));
  function drawRoutes(now, lat, lon) {
    const c = ov.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    drawCoasts(c, lat, lon);
    if (tab === 'chrono') { (scene?.zoomId ? drawZoom : drawChrono)(c, now, lat, lon); return; }
    if (active < 0) return;
    if (scene) { (scene.zoomId ? drawZoom : drawBattle)(c, now, lat, lon); return; }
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

  /* ---------- tourner et zoomer à la main (souris, pavé tactile, doigts) ---------- */
  const grab = () => { flight = null; held = true; stopPlay(); };
  function zoomBy(k) { grab(); view.z = clamp(view.z * k, 0.7, 6000); kick(); }
  function panBy(dx, dy) { grab(); view.lon -= (dx / R) / RAD / Math.max(0.3, Math.cos(view.lat * RAD)); view.lat = clamp(view.lat + (dy / R) / RAD, -85, 85); kick(); }
  const pointers = new Map();
  const free = (e) => explore && tab !== 'chrono' ? !e.target.closest('.gnav, .gtools') : !e.target.closest('.gtxt, .gnav, .gtools, .gpanel, .gfrise, a, button');
  let down = null;
  wrap.addEventListener('pointerdown', (e) => {
    if (!free(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    down = pointers.size === 1 ? [e.clientX, e.clientY] : null;
    if (e.pointerType === 'mouse') { e.preventDefault(); wrap.classList.add('grabbing'); }
  });
  wrap.addEventListener('pointermove', (e) => {
    if (tab !== 'chrono' || e.pointerType !== 'mouse' || pointers.size) return;
    C.hover = free(e) ? hit(e.clientX, e.clientY, 12) : -1;
    wrap.style.cursor = C.hover >= 0 ? 'pointer' : '';
  });
  wrap.addEventListener('dblclick', (e) => { if (free(e)) zoomBy(1.8); });
  addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (pointers.size === 1) {
      // hors exploration, un doigt qui monte ou descend fait défiler la page
      const all = explore || tab === 'chrono' || e.pointerType === 'mouse';
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) return; // un simple clic ne déplace rien
      down = null;
      if (all || Math.abs(dx) > Math.abs(dy)) panBy(dx, all ? dy : 0);
    } else {
      const other = [...pointers].find(([id]) => id !== e.pointerId)[1];
      const before = Math.hypot(p[0] - other[0], p[1] - other[1]), after = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
      if (before > 10) zoomBy(after / before);
      panBy(dx / 2, dy / 2);
    }
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
  });
  const lift = (e) => { pointers.delete(e.pointerId); if (!pointers.size) wrap.classList.remove('grabbing'); };
  addEventListener('pointerup', (e) => {
    if (tab === 'chrono' && down && pointers.has(e.pointerId) && !scene?.zoomId) {
      const i = hit(e.clientX, e.clientY, e.pointerType === 'mouse' ? 14 : 24);
      if (i >= 0) select(i);
    }
    down = null; lift(e);
  });
  addEventListener('pointercancel', lift);
  wrap.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.012)); }
    else if (explore) { e.preventDefault(); panBy(-e.deltaX, -e.deltaY); }
    else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5 && free(e)) { e.preventDefault(); panBy(-e.deltaX, 0); }
  }, { passive: false });
  wrap.addEventListener('gesturestart', (e) => e.preventDefault()); // Safari : le pincement zoome le globe, pas la page
  let pinch = 1;
  wrap.addEventListener('gesturechange', (e) => { e.preventDefault(); if (!pointers.size) zoomBy(e.scale / pinch); pinch = e.scale; });
  wrap.addEventListener('gestureend', () => { pinch = 1; });
  function setExplore(on) {
    explore = on; wrap.classList.toggle('explore', on); document.documentElement.classList.toggle('glock', on);
    explorer.textContent = on ? 'Fermer' : 'Explorer';
    layout();
    if (tab === 'chrono') { if (C.sel >= 0) select(C.sel); if (!on) scrollTo({ top: Math.max(0, scrollY + wrap.getBoundingClientRect().top - topH), behavior: 'instant' }); return; }
    if (!on && active >= 0) jump(active, true);
  }
  explorer.addEventListener('click', () => setExplore(!explore));
  $('.gtools').addEventListener('click', (e) => { const b = e.target.closest('[data-zm]'); if (b) zoomBy(+b.dataset.zm); });
  addEventListener('keydown', (e) => {
    if (tab === 'chrono' && !e.target.closest?.('input, select') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); stopPlay(); step(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (e.key !== 'Escape') return;
    if (tab === 'chrono' && C.sel >= 0) { select(-1); flyTo(view.lat, view.lon, 1); } else if (explore) setExplore(false);
  });

  /* ---------- le monde en traits : côtes nettes quand on zoome, fonds en aplats des événements locaux ---------- */
  let MONDE = null;
  const decode = (flat) => { const pts = []; let x = 0, y = 0; for (let i = 0; i < flat.length; i += 2) { x += flat[i]; y += flat[i + 1]; pts.push([y / 100, x / 100]); } return pts; };
  fetch('globe-traits.json').then((r) => r.json()).then((j) => {
    const prep = (rings) => rings.map((flat) => {
      const p = decode(flat); let w = 180, e = -180, s = 90, n = -90;
      const v = new Float32Array(p.length * 3);
      p.forEach(([la, lo], i) => {
        w = Math.min(w, lo); e = Math.max(e, lo); s = Math.min(s, la); n = Math.max(n, la);
        const a = la * RAD, b = lo * RAD; v[i * 3] = Math.cos(a) * Math.cos(b); v[i * 3 + 1] = Math.cos(a) * Math.sin(b); v[i * 3 + 2] = Math.sin(a);
      });
      return { p, v, box: [w, s, e, n] };
    });
    MONDE = { terres: prep(j.terres), lacs: prep(j.lacs), fleuves: prep(j.fleuves), rivieres: prep(j.rivieres || []) };
    if (tab === 'chrono' && C.sel >= 0) select(C.sel); else kick();
  }).catch(() => {});
  function drawCoasts(c, lat, lon) {
    const alpha = clamp((view.z - 1.5) / 1.2) * clamp(1 - figA * 2.5) * (view.z > 60 ? 0 : 1);
    if (!MONDE || alpha <= 0.02) return;
    const sl = Math.sin(lon * RAD), cl = Math.cos(lon * RAD), so = Math.sin(lat * RAD), co = Math.cos(lat * RAD);
    c.beginPath();
    for (const group of [MONDE.terres, MONDE.lacs]) for (const { v } of group) {
      let pen = false, px = 0, py = 0;
      for (let i = 0; i < v.length; i += 3) {
        const X = v[i], Y = v[i + 1], Z = v[i + 2], xl = X * cl + Y * sl;
        if (Z * so + xl * co <= 0.02) { pen = false; continue; }
        const x = CX + R * (Y * cl - X * sl), y = CY - R * (Z * co - xl * so);
        if (pen && ((x > 0 && x < W && y > 0 && y < H) || (px > 0 && px < W && py > 0 && py < H))) { c.moveTo(px, py); c.lineTo(x, y); }
        pen = true; px = x; py = y;
      }
    }
    c.strokeStyle = `rgba(232,222,190,${(0.55 * alpha).toFixed(3)})`; c.lineWidth = 1; c.stroke();
  }
  // aplat autour d'un événement local : mer, terres, fleuves et lacs en couleurs unies
  const eventFigs = new Map();
  function eventFigure(key, clat, clon, theta) {
    if (eventFigs.has(key)) return eventFigs.get(key);
    if (!MONDE) return null;
    const half = Math.max(3, theta * 2.6), halfLon = half / Math.max(0.35, Math.cos(clat * RAD));
    const bbox = [clon - halfLon, Math.max(-85, clat - half), clon + halfLon, Math.min(85, clat + half)], [w, s, e, n] = bbox, S = 1536;
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    g.fillStyle = COL.mer; g.fillRect(0, 0, S, S); g.lineJoin = 'round';
    const rings = (list, close, after) => {
      g.beginPath();
      for (const { p, box } of list) {
        const shift = Math.round((clon - (box[0] + box[2]) / 2) / 360) * 360;
        if (box[2] + shift < w || box[0] + shift > e || box[3] < s || box[1] > n) continue;
        p.forEach(([la, lo], i) => { const x = ((lo + shift - w) / (e - w)) * S, y = ((n - la) / (n - s)) * S; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
        if (close) g.closePath();
      }
      after();
    };
    rings(MONDE.terres, true, () => { g.fillStyle = COL.terre; g.fill('evenodd'); g.strokeStyle = COL.cote; g.lineWidth = 3; g.stroke(); });
    rings(MONDE.lacs, true, () => { g.fillStyle = COL.mer; g.fill(); });
    rings(MONDE.fleuves, false, () => { g.strokeStyle = COL.fleuve; g.lineWidth = 3.5; g.stroke(); });
    if (theta < 2.5) rings(MONDE.rivieres, false, () => { g.strokeStyle = COL.fleuve; g.lineWidth = 2.2; g.stroke(); }); // petites rivières des champs de bataille
    const out = { canvas: cv, bbox };
    eventFigs.set(key, out);
    return out;
  }

  /* ---------- les flèches datées (événements et zooms) : numérotées comme dans la liste ---------- */
  const TYPE = { r: '#ff6a58', b: '#7db4ff', o: '#ffc45e' };
  const unwrap = (pts) => pts.reduce((out, [la, lo]) => { if (out.length) lo += Math.round((out[out.length - 1][1] - lo) / 360) * 360; out.push([la, lo]); return out; }, []);
  const curves = new Map();
  const curve = (pts) => curves.get(pts) || (curves.set(pts, smooth(unwrap(pts))), curves.get(pts));
  function drawArrows(c, fl, now, lat, lon) {
    const since = now - sceneAt, badges = [];
    fl.forEach(([, , type, pts], i) => {
      const grow = reduce ? 1 : inOut(clamp((since - 600 - i * 380) / 1300));
      if (grow <= 0) return;
      const [prev, last] = trace(c, curve(pts), lat, lon, grow);
      c.lineWidth = 7.5; c.strokeStyle = 'rgba(6,10,18,.65)'; c.stroke(); c.lineWidth = 3.8; c.strokeStyle = TYPE[type]; c.stroke();
      if (!reduce) { c.setLineDash([2, 16]); c.lineDashOffset = -now / 42; c.lineWidth = 3.8; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke(); c.setLineDash([]); }
      if (prev) {
        const a = Math.atan2(last[1] - prev[1], last[0] - prev[0]), k = 12;
        c.beginPath(); c.moveTo(last[0] + Math.cos(a) * k * 0.8, last[1] + Math.sin(a) * k * 0.8);
        for (const d of [2.45, -2.45]) c.lineTo(last[0] + Math.cos(a + d) * k, last[1] + Math.sin(a + d) * k);
        c.closePath(); c.fillStyle = TYPE[type]; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(6,10,18,.8)'; c.stroke();
      }
      badges.push([i, type, pts[0]]);
    });
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 11px Inter, system-ui, sans-serif';
    const placed = [];
    for (const [i, type, p] of badges) {
      let [x, y, z] = project(p[0], p[1], lat, lon);
      if (z <= 0.02) continue;
      while (placed.some(([a, b]) => Math.hypot(a - x, b - y) < 19)) x += 20;
      placed.push([x, y]);
      c.beginPath(); c.arc(x, y, 9.5, 0, 6.2832); c.fillStyle = TYPE[type]; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#0a0d16'; c.stroke();
      c.fillStyle = '#0a0d16'; c.fillText(String(i + 1), x, y + 0.5);
    }
    c.restore();
  }
  const arrowList = (fl) => (fl?.length ? `<ol class="garrows">${fl.map(([t, d, k]) => `<li class="${k}"><div><b>${esc(d)}</b><span>${esc(t)}</span></div></li>`).join('')}</ol>` : '');

  /* ---------- la chronologie : tous les événements, filtres, fiche et frise ---------- */
  const panel = $('.gpanel'), card = $('.gcard'), listEl = $('.glist'), frise = $('.gfrise'), bar = $('.gbar'), ticks = $('.gticks'), cursor = $('.gcur'), play = $('.gplay');
  const C = { per: '', chap: '', arrows: false, q: '', sel: -1, hover: -1, list: [], play: 0, x: new Map() };
  const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const inPeriod = (y, p) => p === '' || (p === '0' ? y < 1914 : p === '1' ? y >= 1914 && y <= 1945 : p === '2' ? y >= 1945 && y <= 1991 : y >= 1991);
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const when = (e) => e.y + Math.max(0, MOIS.findIndex((m) => e.d.includes(m))) / 12;
  const SCALE = [[1670, 0], [1850, 0.05], [1914, 0.22], [1946, 0.57], [1992, 0.87], [2027, 1]];
  const scaleAll = (y) => { for (let i = 1; i < SCALE.length; i++) if (y <= SCALE[i][0]) { const [a, p] = SCALE[i - 1], [b, q] = SCALE[i]; return lerp(p, q, clamp((y - a) / (b - a))); } return 1; };
  function filterList() {
    const q = plain(C.q);
    C.list = D.events.map((e, i) => i).filter((i) => { const e = D.events[i]; return inPeriod(e.y, C.per) && (!C.chap || e.c === C.chap) && (!C.arrows || e.fl) && (!q || plain(`${e.t} ${e.x} ${e.d}`).includes(q)); });
    listEl.innerHTML = C.list.map((i) => { const e = D.events[i]; return `<li><button type="button" data-ev="${i}"${e.fl ? ' class="fl"' : ''}><b>${e.y}</b><span>${esc(e.t)}</span></button></li>`; }).join('') || '<li class="gvide">Aucun événement avec ces filtres.</li>';
    const ys = C.list.map((i) => when(D.events[i])), lo = Math.min(...ys), hi = Math.max(...ys);
    const at = C.per === '' && !C.chap && !C.q ? scaleAll : (y) => (hi > lo ? (y - lo) / (hi - lo) : 0.5);
    C.x = new Map(C.list.map((i) => [i, 0.01 + 0.98 * at(when(D.events[i]))]));
    const marks = at === scaleAll ? [1850, 1914, 1945, 1991] : C.list.length ? [...new Set([Math.floor(lo), Math.floor((lo + hi) / 2), Math.floor(hi)])] : [];
    ticks.innerHTML = C.list.map((i) => `<i style="left:${(C.x.get(i) * 100).toFixed(2)}%"></i>`).join('') + marks.map((y) => `<em style="left:${(clamp(0.01 + 0.98 * at(y), 0.03, 0.97) * 100).toFixed(1)}%">${y}</em>`).join('');
    if (C.sel >= 0 && !C.list.includes(C.sel)) select(-1); else markCurrent();
    kick();
  }
  function markCurrent() {
    listEl.querySelector('[aria-current]')?.removeAttribute('aria-current');
    cursor.hidden = C.sel < 0 || !C.x.has(C.sel);
    if (C.sel < 0) return;
    cursor.style.left = `${(C.x.get(C.sel) || 0) * 100}%`;
    listEl.querySelector(`[data-ev="${C.sel}"]`)?.setAttribute('aria-current', 'true');
    bar.setAttribute('aria-valuetext', `${D.events[C.sel].d}, ${D.events[C.sel].t}`);
  }
  // le centre et le zoom qui montrent l'événement et toutes ses flèches
  function fit(e) {
    const pts = [e.p, ...(e.fl || []).flatMap((a) => a[3])];
    let X = 0, Y = 0, Z = 0;
    for (const [la, lo] of pts) { X += Math.cos(la * RAD) * Math.cos(lo * RAD); Y += Math.cos(la * RAD) * Math.sin(lo * RAD); Z += Math.sin(la * RAD); }
    const lat = Math.atan2(Z, Math.hypot(X, Y)) / RAD, lon = Math.atan2(Y, X) / RAD;
    const theta = Math.max(...pts.map(([la, lo]) => angle({ lat, lon }, { lat: la, lon: lo })));
    if (!e.fl) return { lat: e.p[0], lon: e.p[1], theta: 0, z: phone() ? 2 : 2.3 };
    const g = geom(), room = Math.min(g.sw, g.sh) * 0.86;
    const z = theta > 72 ? 1 : clamp(room / (g.base * Math.sin(Math.max(0.3, theta) * RAD)), 0.95, theta < 1 ? 40 : 14);
    return { lat, lon, theta, z };
  }
  function select(i, keepPlay) {
    if (!keepPlay) stopPlay();
    C.sel = i; sceneAt = performance.now(); scene = null; figTo = 0; legend.hidden = true; held = false;
    panel.classList.toggle('open', i >= 0); card.hidden = i < 0; card.classList.remove('zooming');
    markCurrent();
    if (i < 0) { kick(); return; }
    const e = D.events[i], pos = C.list.indexOf(i);
    card.innerHTML = `<div class="gtop"><button type="button" class="gback">Tous les événements</button><span>${pos + 1} sur ${C.list.length}</span></div>
      <p class="gdate">${esc(e.d)}</p><h2>${esc(e.t)}</h2><p>${esc(e.x)}</p>${arrowList(e.fl)}<div class="gnoms">${codesFor([e.t, e.x, e.fl, e.n])}</div>
      ${e.z || e.b ? `<p class="gzooms">${e.z ? `<button type="button" data-zoom="${esc(e.z)}">${esc(D.zooms[e.z].bouton)}</button>` : ''}${e.b ? `<button type="button" data-bat="${esc(e.b)}">Voir la bataille phase par phase</button>` : ''}</p>` : ''}
      <div class="gzoomtxt" hidden></div><p class="glinks">${link(e.f)}</p>
      <div class="gnp"><button type="button" data-step="-1">Précédent</button><button type="button" data-step="1">Suivant</button></div>`;
    card.scrollTop = 0;
    const row = listEl.querySelector(`[data-ev="${i}"]`);
    if (row) listEl.scrollTop = row.offsetTop - listEl.clientHeight / 2;
    const f = fit(e), bat = e.b && D.batailles.find((q) => q.id === e.b);
    if (bat?.img) { // la carte de relief de la bataille sert aussi à l'événement
      const [w, s, ea, n] = bat.bbox;
      scene = { fig: bat.id };
      loadFigure(bat.img, bat.bbox, () => scene?.fig === bat.id);
      flyTo((s + n) / 2, (w + ea) / 2, zoomFor(bat.bbox) * (bat.zoomk || 1));
      return;
    }
    if (e.fl && f.theta < 12) { const fig = eventFigure(i, f.lat, f.lon, f.theta); if (fig) putTexture(fig.canvas, fig.bbox); }
    flyTo(f.lat, f.lon, f.z);
  }
  function step(d) {
    if (!C.list.length) return;
    const at = C.list.indexOf(C.sel);
    select(C.list[at < 0 ? (d > 0 ? 0 : C.list.length - 1) : (at + d + C.list.length) % C.list.length], !!C.play);
  }
  function stopPlay() { if (!C.play) return; clearInterval(C.play); C.play = 0; play.textContent = 'Lecture'; }
  play.addEventListener('click', () => {
    if (C.play) return stopPlay();
    play.textContent = 'Pause';
    C.play = setInterval(() => { if (!document.hidden) step(1); }, 6200);
    step(1);
  });
  function drawChrono(c, now, lat, lon) {
    const sel = C.sel >= 0 ? D.events[C.sel] : null, taken = [], ph = phone();
    if (sel?.fl) drawArrows(c, sel.fl, now, lat, lon);
    if (sel?.n && !flight) { // villes et fleuves autour d'un événement local
      c.textBaseline = 'middle';
      for (const [name, a, b] of sel.n) {
        const [x, y, z] = project(a, b, lat, lon);
        if (z <= 0.05) continue;
        const water = name[0] === '*';
        c.font = water ? `italic 400 ${ph ? 12.5 : 14}px "Source Serif 4", Georgia, serif` : `500 ${ph ? 11 : 12}px Inter, system-ui, sans-serif`;
        if (water) label(c, taken, name.slice(1), x, y, { center: true, color: '#a9cdf0' });
        else if (name !== sel.t) { c.fillStyle = '#e6dfc8'; c.fillRect(x - 3, y - 3, 6, 6); label(c, taken, name, x, y, { color: '#e6dfc8' }); }
      }
    }
    c.textBaseline = 'middle'; c.font = `600 ${ph ? 11 : 12}px Inter, system-ui, sans-serif`;
    let labels = 0;
    for (const i of C.list) {
      if (i === C.sel) continue;
      const e = D.events[i], [x, y, z] = project(e.p[0], e.p[1], lat, lon);
      if (z <= 0.05 || x < 0 || x > W || y < 0 || y > H) continue;
      c.beginPath(); c.arc(x, y, sel ? 2.4 : ph ? 3 : 3.6, 0, 6.2832); c.fillStyle = sel ? 'rgba(255,214,140,.5)' : '#ffd58a'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(40,24,0,.85)'; c.stroke();
      // les noms apparaissent en zoomant, seulement là où il reste de la place
      if (!sel && view.z > 3 && labels < 40) {
        const w = c.measureText(e.t).width;
        if (!taken.some((t) => Math.abs(t[1] - y) < 15 && x + 9 < t[0] + t[2] && x + 9 + w > t[0])) { label(c, taken, e.t, x, y); labels++; }
      }
    }
    if (sel) {
      const [x, y, z] = project(sel.p[0], sel.p[1], lat, lon);
      if (z > 0.02) {
        const pulse = reduce ? 0 : (now % 1800) / 1800;
        c.beginPath(); c.arc(x, y, 7 + pulse * 16, 0, 6.2832); c.lineWidth = 2; c.strokeStyle = `rgba(255,236,190,${0.8 * (1 - pulse)})`; c.stroke();
        c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.fillStyle = '#fff6dd'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#8a4b00'; c.stroke();
        c.font = `700 ${ph ? 12.5 : 14}px Inter, system-ui, sans-serif`;
        label(c, taken, sel.t, x, y - 18, { center: true });
      }
    }
    if (C.hover >= 0 && C.hover !== C.sel) {
      const e = D.events[C.hover], [x, y, z] = project(e.p[0], e.p[1], lat, lon);
      if (z > 0.05) { c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.lineWidth = 2; c.strokeStyle = '#fff6dd'; c.stroke(); c.font = '600 12.5px Inter, system-ui, sans-serif'; label(c, [], `${e.y}, ${e.t}`, x, y - 16, { center: true, color: '#ffcf7d' }); }
    }
  }
  // l'événement le plus proche du clic
  function hit(cx, cy, far) {
    const box = stage.getBoundingClientRect(), x = cx - box.left, y = cy - box.top;
    let best = -1, d = far;
    for (const i of C.list) {
      const e = D.events[i], [px, py, pz] = project(e.p[0], e.p[1], view.lat, view.lon);
      if (pz <= 0.05) continue;
      const h = Math.hypot(px - x, py - y) - (i === C.sel ? 4 : 0);
      if (h < d) { d = h; best = i; }
    }
    return best;
  }
  $('.gper').addEventListener('click', (e) => {
    const b = e.target.closest('[data-per]'); if (!b) return;
    C.per = b.dataset.per;
    for (const o of $('.gper').children) o.setAttribute('aria-pressed', String(o === b));
    stopPlay(); select(-1); filterList(); listEl.scrollTop = 0;
  });
  const chapSel = $('.gchap');
  chapSel.innerHTML = '<option value="">Tous les chapitres</option>' + D.chapitres.map(([c, l]) => `<option value="${esc(c)}">${esc(l)}</option>`).join('');
  chapSel.addEventListener('change', () => { C.chap = chapSel.value; stopPlay(); select(-1); filterList(); listEl.scrollTop = 0; });
  $('.gfonly').addEventListener('change', (e) => { C.arrows = e.target.checked; stopPlay(); filterList(); });
  $('.gq').addEventListener('input', (e) => { C.q = e.target.value.trim(); stopPlay(); filterList(); });
  listEl.addEventListener('click', (e) => { const b = e.target.closest('[data-ev]'); if (b) select(+b.dataset.ev); });
  card.addEventListener('click', (e) => {
    if (e.target.closest('.gback')) { select(-1); flyTo(view.lat, view.lon, 1); return; }
    const st = e.target.closest('[data-step]'); if (st) { stopPlay(); step(+st.dataset.step); return; }
    const zb = e.target.closest('[data-zoom]');
    if (zb) { stopPlay(); openZoom(card.querySelector('.gzoomtxt'), zb.dataset.zoom); return; }
    const bt = e.target.closest('[data-bat]');
    if (bt) { stopPlay(); if (explore) setExplore(false); history.replaceState(null, '', '#' + bt.dataset.bat); build('batailles'); jump(D.batailles.findIndex((b) => b.id === bt.dataset.bat)); }
  });
  // glisser sur la frise : on passe d'un événement à l'autre
  function seek(e) {
    const box = bar.getBoundingClientRect(), f = (e.clientX - box.left) / box.width;
    let best = -1, d = 9;
    for (const i of C.list) { const v = Math.abs(C.x.get(i) - f); if (v < d) { d = v; best = i; } }
    if (best >= 0 && best !== C.sel) select(best);
  }
  let seeking = false, seekAt = 0;
  bar.addEventListener('pointerdown', (e) => { seeking = true; bar.setPointerCapture(e.pointerId); seek(e); });
  bar.addEventListener('pointermove', (e) => { if (seeking && performance.now() - seekAt > 140) { seekAt = performance.now(); seek(e); } });
  bar.addEventListener('pointerup', (e) => { if (seeking) seek(e); seeking = false; });
  bar.addEventListener('pointercancel', () => { seeking = false; });

  /* ---------- défilement ---------- */
  function onScroll() {
    if (lock || explore || !steps.length) return;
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
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    if (explore) { if (+b.dataset.go === active) active = -1; setActive(+b.dataset.go); } else jump(+b.dataset.go);
  });
  stepsEl.addEventListener('click', (e) => {
    const zb = e.target.closest('[data-zoom]');
    if (zb) {
      const i = +zb.closest('.gstep').dataset.i; if (i !== active) setActive(i);
      openZoom(steps[i].querySelector('.gzoomtxt'), zb.dataset.zoom); return;
    }
    const b = e.target.closest('[data-ph]'); if (!b) return;
    const i = +b.closest('.gstep').dataset.i;
    if (i !== active) setActive(i);
    clearInterval(auto); setPhase(+b.dataset.ph);
  });
  const toGlobe = () => scrollTo({ top: Math.max(0, scrollY + wrap.getBoundingClientRect().top - topH), behavior: reduce ? 'instant' : 'smooth' });
  $('.gtabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]'); if (!b || b.dataset.tab === tab) return;
    history.replaceState(null, '', '#' + (b.dataset.tab === 'chrono' ? 'chronologie' : b.dataset.tab));
    build(b.dataset.tab);
    if (tab === 'chrono') toGlobe(); else jump(0);
  });

  /* ---------- départ : #axes, #batailles, #chronologie ou l'identifiant d'une étape ---------- */
  const h = decodeURIComponent(location.hash.slice(1));
  const which = h === 'chronologie' ? 'chrono' : h === 'batailles' || D.batailles.some((b) => b.id === h) ? 'batailles' : 'axes';
  const at = which === 'chrono' ? -1 : D[which].findIndex((s) => s.id === h);
  layout(); build(which, at > 0 ? at : null);
  if (which === 'chrono') addEventListener('load', () => setTimeout(toGlobe, 250));
})();
