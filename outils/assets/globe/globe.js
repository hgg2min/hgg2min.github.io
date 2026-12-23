// Page « Globe » : une Terre qui tourne vers chaque grand axe d'échange ou chaque bataille au fil du défilement.
// Aucune bibliothèque : la sphère est dessinée par un petit programme WebGL, les routes par un canvas posé dessus.
// Quand on zoome, relief.js repeint la zone visible (relief, côtes, fleuves, frontières de l'époque choisie) et la
// plaque sur la sphère ; les batailles et les événements ont leur carte, avec les seuls fleuves qui ont compté.
// Données : globe.json, globe-epoques.json, globe-evenements.txt, globe-zooms.json.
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
      uniform sampler2D tex; uniform sampler2D fig; uniform vec4 box; uniform float figA; uniform sampler2D det; uniform vec4 dbox; uniform float detA; uniform sampler2D era; uniform float eraA; uniform vec2 c; uniform float r; uniform float lat0; uniform float lon0; uniform float dim;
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
          vec2 eq = vec2(fract(lon / (2.0 * PI) + 0.5), 0.5 - lat / PI);
          vec3 t = texture2D(tex, eq).rgb;
          float light = 0.62 + 0.55 * max(dot(vec3(q, z), normalize(vec3(-0.45, 0.5, 0.75))), 0.0);
          if (eraA > 0.0) t = mix(t, texture2D(era, eq).rgb, eraA);
          t = t * mix(light, 0.82 + 0.25 * light, eraA) + vec3(0.22, 0.45, 0.95) * pow(1.0 - z, 2.6) * 0.75;
          if (detA > 0.0) { // la zone repeinte en détail
            vec2 dv = vec2(mod(lon - dbox.x, 2.0 * PI) / (dbox.z - dbox.x), (dbox.w - lat) / (dbox.w - dbox.y));
            if (dv.x > 0.0 && dv.x < 1.0 && dv.y > 0.0 && dv.y < 1.0) {
              float soft = smoothstep(0.0, 0.03, min(min(dv.x, 1.0 - dv.x), min(dv.y, 1.0 - dv.y)));
              t = mix(t, texture2D(det, dv).rgb, detA * soft);
            }
          }
          if (figA > 0.0) {
            vec2 uv = vec2(mod(lon - box.x, 2.0 * PI) / (box.z - box.x), (box.w - lat) / (box.w - box.y));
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
    U = Object.fromEntries(['c', 'r', 'lat0', 'lon0', 'dim', 'tex', 'fig', 'box', 'figA', 'det', 'dbox', 'detA', 'era', 'eraA'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    gl.uniform1i(U.tex, 0); gl.uniform1i(U.fig, 1); gl.uniform1i(U.det, 2); gl.uniform1i(U.era, 3);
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
      const under = scene?.zoomId ? 56 : C.era ? 92 : 0; // la légende d'un zoom ou d'une époque occupe le haut
      return { cx: left + aw / 2, cy: (ah + under) / 2 + 8, base: Math.min(aw * 0.42, ah * 0.45, (ah - under) * 0.485), sw: aw * 0.42, sh: (ah - under) * 0.44 };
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
  function build(which, at, keep) {
    tab = which; active = -1; lock = null; C.era = ''; placesKey = null; $('.gepoques').hidden = true;
    for (const t of document.querySelectorAll('.gtabs button')) t.setAttribute('aria-selected', String(t.dataset.tab === which));
    clearInterval(auto); stopPlay(); scene = null; figTo = 0; legend.hidden = true;
    setMode(which === 'chrono');
    if (which === 'chrono') {
      steps = []; stepsEl.innerHTML = ''; nav.innerHTML = '';
      for (const b of $('.gper').children) b.setAttribute('aria-pressed', String(b.dataset.era === ''));
      layout(); filterList(); select(-1);
      if (keep) { Object.assign(view, keep); flight = null; kick(); } else flyTo(30, 20, 1);
      return;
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
  let scene = null, sceneAt = 0, figTo = 0, figA = 0, figTex = null, boxRad = [0, 0, 1, 1];
  // la carte d'un champ de bataille, peinte une fois : sa boîte au centre, autant de marge autour
  const battleMaps = new Map();
  function battleMap(b) {
    if (!battleMaps.has(b.id)) {
      const [w, s, e, n] = b.bbox, mx = (e - w) * 0.5, my = (n - s) * 0.5, bbox = [w - mx, s - my, e + mx, n + my];
      const Wt = 1600, Ht = Math.min(2048, Math.round((Wt * (bbox[3] - bbox[1])) / (bbox[2] - bbox[0]) / Math.cos(((s + n) / 2) * RAD)));
      battleMaps.set(b.id, { bbox, p: RELIEF.paint({ bbox, W: Wt, H: Ht, px: 1.5, fleuves: 0, cles: (b.fleuves || []).map(([k]) => k) }) });
    }
    return battleMaps.get(b.id);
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
    boxRad = [w * RAD, s * RAD, e * RAD, n * RAD]; figTo = 1; if (scene) scene.ready = true;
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
    const same = scene?.id === b.id, ready = same && scene.ready;
    const [w, s, e, n] = b.bbox, z = zoomFor(b.bbox) * (b.zoomk || 1);
    scene = { id: b.id, b, P: b.phases[k], core: b.bbox, max: z * 2.6, ready }; sceneAt = performance.now();
    if (!same) {
      figTo = 0;
      if (b.img) loadFigure(b.img, b.bbox, () => scene?.id === b.id);
      else { const m = battleMap(b); m.p.then((cv) => { if (cv && scene?.id === b.id) putTexture(cv, m.bbox); }); }
      flyTo((s + n) / 2, (w + e) / 2, z);
    }
    legend.hidden = false; legend.className = 'glegend bataille';
    legend.innerHTML = `<b>${esc(scene.P.t)}</b><span class="a">${esc(b.camps.a)}</span><span class="b">${esc(b.camps.b)}</span>${(b.legende || []).map(([c, l]) => `<i style="--c:${esc(c)}">${esc(l)}</i>`).join('')}${b.note ? `<small>${esc(b.note)}</small>` : ''}`;
    kick();
  }
  function showZoom(id) {
    const z = D.zooms[id], [w, s, e, n] = z.bbox;
    scene = { zoomId: id, z, max: zoomFor(z.bbox) * (z.vue[2] || 1) * 2.6 }; sceneAt = performance.now(); legend.hidden = false; legend.className = 'glegend zoom';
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
  let hidden = () => false; // vrai pour un point caché par la liste ou la frise de la chronologie
  function label(c, taken, text, x, y, o = {}) {
    const w = c.measureText(text).width;
    if (hidden(x, y) || hidden(o.center ? x + w / 2 : o.left ? x : x + 9 + w, y)) return;
    let tx = o.center ? x - w / 2 : o.left ? x - 9 - w : x + 9, ty = y;
    if (!o.center && !o.left && tx + w > W - 6) tx = x - 9 - w;
    for (let k = 0; k < 4 && taken.some((t) => Math.abs(t[1] - ty) < 15 && tx < t[0] + t[2] && tx + w > t[0]); k++) ty += 15;
    taken.push([tx, ty, w]);
    c.lineJoin = 'round'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(6,10,18,.85)'; c.strokeText(text, tx, ty); c.fillStyle = o.color || '#f7f1e2'; c.fillText(text, tx, ty);
  }
  function riverNames(c, list, at, lat, lon, taken) {
    const geo = RELIEF.geo; if (!geo) return;
    c.textBaseline = 'middle';
    const apart = ((55 * 6371) / R / 111) ** 2; // pas sur le repère lui-même
    for (const [k, note] of list || []) {
      const f = geo.cles[k]; if (!f) continue;
      let best = null, d = Infinity; // le point du fleuve le plus proche de l'endroit regardé
      for (const { p } of f.l) for (let i = 0; i < p.length; i += 2) {
        const dd = (p[i + 1] - at[0]) ** 2 + ((p[i] - at[1]) * Math.cos(at[0] * RAD)) ** 2;
        if (dd < d && dd > apart) { d = dd; best = [p[i + 1], p[i]]; }
      }
      if (!best) continue;
      const [x, y, z] = project(best[0], best[1], lat, lon);
      if (z <= 0.05 || x < 0 || x > W || y < 0 || y > H) continue;
      c.font = `italic 600 ${phone() ? 13 : 15}px "Source Serif 4", Georgia, serif`;
      label(c, taken, f.nom, x, y, { center: true, color: '#cfe9ff' });
      if (note && !phone()) { c.font = '500 11.5px Inter, system-ui, sans-serif'; label(c, taken, note, x, y + 16, { center: true, color: '#a9cdf0' }); }
    }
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
    riverNames(c, b.fleuves, [(scene.core[1] + scene.core[3]) / 2, (scene.core[0] + scene.core[2]) / 2], lat, lon, taken);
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
    if (scene?.ready) figTo = view.z > scene.max ? 0 : 1; // zoomé bien au-delà de la carte : la vue détaillée prend le relais
    figA += (figTo - figA) * 0.07;
    const drift = reduce || flight || scene || held || (tab === 'chrono' && C.sel >= 0) ? 0 : Math.sin(now / 9000) * 2.5 / view.z;
    const lat = view.lat, lon = view.lon + drift;
    measure();
    const g = geom(); R = g.base * view.z; CX = g.cx; CY = g.cy;
    follow(now);
    ERA.a += ((C.era && ERA.id === C.era ? 1 : 0) - ERA.a) * 0.09;
    DET.a += ((DET.on && DET.deg && DET.key === C.era ? 1 : 0) - DET.a) * 0.14;
    if (gl && texReady) {
      gl.uniform2f(U.c, CX * DPR, (H - CY) * DPR); gl.uniform1f(U.r, R * DPR);
      gl.uniform1f(U.lat0, lat * RAD); gl.uniform1f(U.lon0, lon * RAD); gl.uniform1f(U.dim, 1); gl.uniform1f(U.figA, figA); gl.uniform4fv(U.box, boxRad);
      gl.uniform1f(U.eraA, ERA.a); gl.uniform1f(U.detA, DET.a); gl.uniform4fv(U.dbox, DET.box);
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    drawRoutes(now, lat, lon);
    if (!reduce || flight) kick();
  }
  const cache = new Map();
  const dense = (r) => cache.get(r) || (cache.set(r, densify(r)), cache.get(r));
  function drawRoutes(now, lat, lon) {
    const c = ov.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    hidden = () => false;
    if (tab === 'chrono') {
      const pn = $('.gpanel'), fh = $('.gfrise').offsetHeight + 24;
      const left = phone() ? 0 : pn.offsetLeft + pn.offsetWidth + 4, low = phone() ? H - pn.offsetHeight - fh + 18 : H - fh;
      hidden = (x, y) => x < left || y > low;
    }
    if (!placesBox.hidden) { // pas de nom sous les boutons d'époques
      const a = placesBox.getBoundingClientRect(), o = stage.getBoundingClientRect(), before = hidden;
      const l = a.left - o.left - 8, t = a.top - o.top - 4, b = a.bottom - o.top + 4;
      hidden = (x, y) => before(x, y) || (x > l && y > t && y < b);
    }
    if (!scene || figTo === 0) drawNames(c, lat, lon);
    drawScale(c);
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

  /* ---------- la zone visible repeinte en détail dès qu'on s'arrête ---------- */
  const DET = { tex: null, box: [0, 0, 1, 1], deg: null, key: '', a: 0, on: false, moved: 0, job: 0, wait: null };
  const ERA = { tex: null, id: '', a: 0, job: 0 };
  function upload(holder, unit, src) {
    if (!gl) return;
    holder.tex = holder.tex || gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, holder.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.activeTexture(gl.TEXTURE0);
  }
  // la partie de la Terre qui est à l'écran : [ouest, sud, est, nord]
  function visibleBox() {
    const g = geom(), r = g.base * view.z, so = Math.sin(view.lat * RAD), co = Math.cos(view.lat * RAD);
    let w = 0, e = 0, s = 90, n = -90;
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
      let x = ((i / 20) * W - g.cx) / r, y = (g.cy - (j / 20) * H) / r;
      const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const la = Math.asin(clamp(z * so + y * co, -1, 1)) / RAD, lo = Math.atan2(x, z * co - y * so) / RAD;
      w = Math.min(w, lo); e = Math.max(e, lo); s = Math.min(s, la); n = Math.max(n, la);
    }
    for (const pole of [1, -1]) { // un pôle à l'écran : toutes les longitudes
      const y = co * pole, z = so * pole, py = g.cy - y * r;
      if (z > 0 && py > 0 && py < H) { w = -180; e = 180; if (pole > 0) n = 90; else s = -90; }
    }
    return [view.lon + w, s, view.lon + e, n];
  }
  const covers = (b, v) => {
    const shift = Math.round((b[0] + b[2] - v[0] - v[2]) / 720) * 360;
    return v[1] >= b[1] && v[3] <= b[3] && (b[2] - b[0] >= 359 || (v[0] + shift >= b[0] && v[2] + shift <= b[2]));
  };
  let placesAt = 0;
  function follow(now) {
    const still = !flight && !pointers.size && now - DET.moved > 180;
    if (still && now - placesAt > 260) { placesAt = now; updatePlaces(); }
    DET.on = view.z >= 1.7;
    if (!DET.on || !still) return;
    const vis = visibleBox(), r = geom().base * view.z, ppd = r * RAD * Math.min(DPR, 1.5), era = C.era;
    const fits = (d) => d && d.key === era && covers(d.deg, [vis[0], Math.max(-88, vis[1]), vis[2], Math.min(88, vis[3])]) && ppd < d.ppd * 1.45 && ppd > d.ppd / 2.2;
    if (fits(DET.cur) || fits(DET.wait)) return;
    const mx = (vis[2] - vis[0]) * 0.18, my = (vis[3] - vis[1]) * 0.18;
    let [w, s, e, n] = [vis[0] - mx, Math.max(-88, vis[1] - my), vis[2] + mx, Math.min(88, vis[3] + my)];
    if (e - w >= 360) { w = view.lon - 180; e = view.lon + 180; }
    const Wt = Math.round(clamp((e - w) * ppd * Math.max(0.3, Math.cos(((s + n) / 2) * RAD)), 384, 2048)), Ht = Math.round(clamp((n - s) * ppd, 384, 2048));
    const kmpp = 6371 / r, job = ++DET.job, meta = { key: era, deg: [w, s, e, n], ppd };
    DET.wait = meta;
    RELIEF.paint({ bbox: meta.deg, W: Wt, H: Ht, px: Ht / (n - s) / (r * RAD), fleuves: kmpp > 5 ? 3 : kmpp > 1.5 ? 4 : 6, limites: !era, ...paintEra() }).then((cv) => {
      if (job !== DET.job) return;
      DET.wait = null;
      if (!cv) return;
      upload(DET, 2, cv); DET.cur = meta; DET.deg = meta.deg; DET.key = meta.key; DET.box = meta.deg.map((v) => v * RAD); kick();
    });
  }

  /* ---------- les noms de la géographie, l'échelle ---------- */
  let named = []; // places prises par les noms de la géographie
  function drawNames(c, lat, lon) {
    named = [];
    const geo = RELIEF.geo;
    if (!geo || view.z < 1.7 || DET.a < 0.3) return;
    const kmpp = 6371 / R, taken = named, era = C.era, ph = phone();
    c.save(); c.textBaseline = 'middle'; c.lineJoin = 'round';
    let shown = 0;
    const put = (name, la, lo, font, color, dot) => {
      if (shown > (ph ? 40 : 90)) return;
      const [x, y, z] = project(la, lo, lat, lon);
      if (z <= 0.15 || x < 0 || x > W || y < 0 || y > H || hidden(x, y)) return;
      c.font = font;
      const w = c.measureText(name).width, tx = dot ? x + 7 : x - w / 2;
      if (taken.some((t) => Math.abs(t[1] - y) < 14 && tx < t[0] + t[2] + 6 && tx + w + 6 > t[0])) return;
      taken.push([tx, y, w]); shown++;
      if (dot) { c.beginPath(); c.arc(x, y, 2.7, 0, 6.2832); c.fillStyle = '#f3ead0'; c.fill(); }
      c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,18,.78)'; c.strokeText(name, tx, y); c.fillStyle = color; c.fillText(name, tx, y);
    };
    const serif = (px, it = 'italic ') => `${it}400 ${px}px "Source Serif 4", Georgia, serif`;
    if (kmpp < 4) { const done = new Set(); for (const { nom, p } of geo.canaux) { if (nom && !done.has(nom)) { done.add(nom); const k = p.length >> 2 << 1; put(nom, p[k + 1], p[k], `600 ${ph ? 11.5 : 12.5}px Inter, system-ui, sans-serif`, '#d9efff'); } } }
    if (!era || kmpp < 3) { const max = kmpp > 6 ? 2 : kmpp > 3 ? 3 : kmpp > 2 ? 4 : 6; if (kmpp > 0.6) for (const [name, a, b, rank] of geo.pays) { if (rank > max) break; put(name.toUpperCase(), a, b, `700 ${ph ? 11 : 12.5}px Inter, system-ui, sans-serif`, 'rgba(244,236,212,.8)'); } }
    const cities = kmpp > 6 ? -1 : kmpp > 3 ? 1 : kmpp > 1.6 ? 2 : kmpp > 0.8 ? 4 : kmpp > 0.35 ? 5 : 6;
    if (!era || kmpp < 1.6) for (const [name, a, b, rank] of geo.villes) { if (rank > cities) break; put(name, a, b, `500 ${ph ? 11 : 12}px Inter, system-ui, sans-serif`, '#efe6c8', true); }
    const seas = kmpp > 6 ? 1 : kmpp > 3 ? 3 : kmpp > 1.5 ? 5 : 9, land = kmpp > 6 ? 1 : kmpp > 3 ? 2 : kmpp > 1.5 ? 3 : 6;
    for (const [name, a, b, rank] of geo.mers) if (rank <= seas) put(name, a, b, serif(ph ? 12 : 13.5), '#a9cdf0');
    for (const [name, a, b, rank] of geo.reliefs) if (rank <= land) put(name, a, b, serif(ph ? 11.5 : 12.5), '#d3c69c');
    c.restore();
  }
  function drawScale(c) {
    if (view.z < 1.7) return;
    const kmpp = 6371 / R, nice = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].filter((v) => v <= 120 * kmpp).pop() || 1, len = nice / kmpp;
    const chrono = tab === 'chrono', fh = chrono ? $('.gfrise').offsetHeight + 8 : 0;
    const x = chrono ? (phone() ? 12 : $('.gpanel').offsetLeft + $('.gpanel').offsetWidth + 16) : phone() ? 12 : W * 0.5;
    const y = chrono ? (phone() ? H - $('.gpanel').offsetHeight - fh - 52 : H - fh - 30) : phone() ? H * 0.5 - 62 : H - 26;
    c.save(); c.lineWidth = 2; c.strokeStyle = '#f3ead0'; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y); c.lineTo(x + len, y); c.lineTo(x + len, y - 6); c.stroke();
    c.font = '600 11.5px Inter, system-ui, sans-serif'; c.textBaseline = 'bottom'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,18,.8)';
    c.strokeText(`${nice} km`, x + 5, y - 3); c.fillStyle = '#f3ead0'; c.fillText(`${nice} km`, x + 5, y - 3); c.restore();
  }

  /* ---------- les époques : la carte du monde par camps, et les boutons d'un lieu ---------- */
  const EPOQUES = D.epoques || [];
  const epoque = () => EPOQUES.find((p) => p.id === C.era) || null;
  function paintEra() {
    const p = epoque(); if (!p) return {};
    p.map = p.map || new Map(p.camps.flatMap((c) => c.pays.map((n) => [n, c.couleur])));
    return { front: p.fond, camps: (n) => p.map.get(n), zones: (p.zones || []).map(([i, pts]) => [p.camps[i].couleur, pts]) };
  }
  function paintWorld() {
    const id = C.era, job = ++ERA.job;
    if (!id || ERA.id === id) return;
    const wide = phone() ? 2048 : 4096;
    RELIEF.paint({ bbox: [-180, -90, 180, 90], W: wide, H: wide / 2, px: wide / 2048, relief: false, fleuves: 2, canaux: false, ...paintEra() })
      .then((cv) => { if (job === ERA.job && cv) { upload(ERA, 3, cv); ERA.id = id; kick(); } });
  }
  function eraLegend() {
    const p = epoque();
    if (!p) { if (legend.classList.contains('epoque')) legend.hidden = true; return; }
    legend.hidden = false; legend.className = 'glegend epoque';
    legend.innerHTML = `<b>${esc(p.court)} : ${esc(p.titre)}</b><small>${esc(p.resume)}</small>${p.camps.map((c) => `<i style="--c:${esc(c.couleur)}">${esc(c.nom)}</i>`).join('')}<div class="gepb"><button type="button" data-era="monde">Voir le monde</button><button type="button" data-era="">Revenir à aujourd'hui</button></div>`;
  }
  function setEra(id) {
    if (tab !== 'chrono') {
      const keep = { ...view };
      if (explore) setExplore(false);
      history.replaceState(null, '', '#chronologie'); build('chrono', null, keep); toGlobe();
    }
    stopPlay(); if (C.sel >= 0) select(-1);
    C.era = id; C.hover = -1; sceneAt = performance.now(); placesKey = null;
    for (const b of $('.gper').children) b.setAttribute('aria-pressed', String(b.dataset.era === id));
    paintWorld(); filterList(); listEl.scrollTop = 0; eraLegend(); placesAt = 0; kick();
  }
  const placesBox = $('.gepoques');
  let placesKey = '';
  // en zoomant sur un lieu : les époques qui l'ont marqué, d'après les événements situés tout près
  function updatePlaces() {
    const kmpp = 6371 / (geom().base * view.z), near = kmpp * geom().sw * 2.2 <= 2700; // on voit moins de 2 700 km de large
    legend.classList.toggle('near', near);
    const show = tab !== 'batailles' && near && !(tab === 'chrono' && C.sel >= 0);
    let list = [];
    if (show) {
      const here = { lat: view.lat, lon: view.lon }, radius = clamp((geom().sw * 1.2 * kmpp) / 111, 4, 9), best = new Map();
      D.events.forEach((e, i) => {
        const ends = [e.p, ...(e.fl || []).flatMap((a) => [a[3][0], a[3][a[3].length - 1]])];
        const near = Math.min(...ends.map(([la, lo]) => angle(here, { lat: la, lon: lo })));
        if (near > radius || angle(here, { lat: e.p[0], lon: e.p[1] }) > radius * 1.8) return;
        const p = EPOQUES.find((q) => e.y >= q.debut && e.y <= q.fin); if (!p) return;
        const score = (e.z ? 3 : 0) + (e.fl ? 2 : 0) - (angle(here, { lat: e.p[0], lon: e.p[1] }) + near) / radius;
        if (!best.has(p.id) || score > best.get(p.id).score) best.set(p.id, { score, i, p });
      });
      list = EPOQUES.filter((p) => best.has(p.id)).map((p) => best.get(p.id));
      if (list.length > 7) list = list.sort((a, b) => b.score - a.score).slice(0, 7).sort((a, b) => D.events[a.i].y - D.events[b.i].y);
    }
    const key = `${list.map((q) => q.i).join()}|${C.era}`;
    if (key === placesKey) return;
    placesKey = key; placesBox.hidden = !list.length;
    placesBox.innerHTML = `<p>Les époques de ce lieu</p>${list.map((q) => `<button type="button" data-ep="${q.p.id}" aria-pressed="${q.p.id === C.era}"><b>${D.events[q.i].y}</b><span>${esc(D.events[q.i].t)}</span></button>`).join('')}`;
  }
  placesBox.addEventListener('click', (e) => { const b = e.target.closest('[data-ep]'); if (b) setEra(b.dataset.ep === C.era ? '' : b.dataset.ep); });
  legend.addEventListener('click', (e) => {
    const b = e.target.closest('[data-era]'); if (!b) return;
    if (b.dataset.era === 'monde') { if (C.sel >= 0) select(-1); flyTo(view.lat, view.lon, 1); } else setEra('');
  });

  /* ---------- tourner et zoomer à la main (souris, pavé tactile, doigts) ---------- */
  let settle = 0;
  const grab = () => { flight = null; held = true; stopPlay(); DET.moved = performance.now(); clearTimeout(settle); settle = setTimeout(kick, 220); };
  function zoomBy(k) { grab(); view.z = clamp(view.z * k, 0.7, 2500); kick(); }
  function panBy(dx, dy) { grab(); view.lon -= (dx / R) / RAD / Math.max(0.3, Math.cos(view.lat * RAD)); view.lat = clamp(view.lat + (dy / R) / RAD, -85, 85); kick(); }
  const pointers = new Map();
  const free = (e) => explore && tab !== 'chrono' ? !e.target.closest('.gnav, .gtools, .gepoques, .glegend') : !e.target.closest('.gtxt, .gnav, .gtools, .gpanel, .gfrise, .gepoques, .glegend, a, button');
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
    if (e.target.closest('.gepoques, .glegend')) return;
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

  /* ---------- les flèches datées (événements et zooms) : numérotées comme dans la liste ---------- */
  const TYPE = { r: '#ff6a58', b: '#7db4ff', o: '#ffc45e' };
  const unwrap = (pts) => pts.reduce((out, [la, lo]) => { if (out.length) lo += Math.round((out[out.length - 1][1] - lo) / 360) * 360; out.push([la, lo]); return out; }, []);
  const curves = new Map();
  const curve = (pts) => curves.get(pts) || (curves.set(pts, smooth(unwrap(pts))), curves.get(pts));
  function arrow(c, pts, type, lat, lon, grow, k, now) {
    const [prev, last] = trace(c, curve(pts), lat, lon, grow);
    c.lineWidth = 7.5 * k; c.strokeStyle = 'rgba(6,10,18,.65)'; c.stroke(); c.lineWidth = 3.8 * k; c.strokeStyle = TYPE[type]; c.stroke();
    if (!reduce && now) { c.setLineDash([2, 16]); c.lineDashOffset = -now / 42; c.lineWidth = 3.8 * k; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke(); c.setLineDash([]); }
    if (!prev) return;
    const a = Math.atan2(last[1] - prev[1], last[0] - prev[0]), h = 12 * k;
    c.beginPath(); c.moveTo(last[0] + Math.cos(a) * h * 0.8, last[1] + Math.sin(a) * h * 0.8);
    for (const d of [2.45, -2.45]) c.lineTo(last[0] + Math.cos(a + d) * h, last[1] + Math.sin(a + d) * h);
    c.closePath(); c.fillStyle = TYPE[type]; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(6,10,18,.8)'; c.stroke();
  }
  function drawArrows(c, fl, now, lat, lon) {
    const since = now - sceneAt, badges = [];
    fl.forEach(([, , type, pts], i) => {
      const grow = reduce ? 1 : inOut(clamp((since - 600 - i * 380) / 1300));
      if (grow <= 0) return;
      arrow(c, pts, type, lat, lon, grow, 1, now);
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
  const C = { era: '', chap: '', arrows: false, q: '', sel: -1, hover: -1, list: [], play: 0, x: new Map() };
  const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const when = (e) => e.y + Math.max(0, MOIS.findIndex((m) => e.d.includes(m))) / 12;
  const SCALE = [[1670, 0], [1850, 0.05], [1914, 0.22], [1946, 0.57], [1992, 0.87], [2027, 1]];
  const scaleAll = (y) => { for (let i = 1; i < SCALE.length; i++) if (y <= SCALE[i][0]) { const [a, p] = SCALE[i - 1], [b, q] = SCALE[i]; return lerp(p, q, clamp((y - a) / (b - a))); } return 1; };
  function filterList() {
    const q = plain(C.q);
    const ep = epoque();
    C.list = D.events.map((e, i) => i).filter((i) => { const e = D.events[i]; return (!ep || (e.y <= ep.fin && (e.fin || e.y) >= ep.debut)) && (!C.chap || e.c === C.chap) && (!C.arrows || e.fl) && (!q || plain(`${e.t} ${e.x} ${e.d}`).includes(q)); });
    listEl.innerHTML = C.list.map((i) => { const e = D.events[i]; return `<li><button type="button" data-ev="${i}"${e.fl ? ' class="fl"' : ''}><b>${e.y}</b><span>${esc(e.t)}</span></button></li>`; }).join('') || '<li class="gvide">Aucun événement avec ces filtres.</li>';
    const ys = C.list.map((i) => when(D.events[i])), lo = Math.min(...ys), hi = Math.max(...ys);
    const at = !C.era && !C.chap && !C.q ? scaleAll : (y) => (hi > lo ? (y - lo) / (hi - lo) : 0.5);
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
    C.sel = i; sceneAt = performance.now(); scene = null; figTo = 0; legend.hidden = true; held = false; eraLegend();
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
      const [w, s, ea, n] = bat.bbox, z = zoomFor(bat.bbox) * (bat.zoomk || 1);
      scene = { fig: bat.id, max: z * 2.6 };
      loadFigure(bat.img, bat.bbox, () => scene?.fig === bat.id);
      flyTo((s + n) / 2, (w + ea) / 2, z);
      return;
    }
    if (e.k || (e.fl && f.theta < 12)) eventMap(i, e, f);
    flyTo(f.lat, f.lon, f.z);
  }
  // la carte d'un événement : relief autour, et seulement les fleuves qui ont compté
  const eventMaps = new Map();
  function eventMap(i, e, f) {
    const key = `${i}-${C.era}`;
    if (!eventMaps.has(key)) {
      const half = Math.max(e.k ? 4.5 : 3, f.theta * 2.6), halfLon = half / Math.max(0.35, Math.cos(f.lat * RAD));
      const bbox = [f.lon - halfLon, Math.max(-85, f.lat - half), f.lon + halfLon, Math.min(85, f.lat + half)];
      eventMaps.set(key, { bbox, p: RELIEF.paint({ bbox, W: 1600, H: 1600, px: 1.3, fleuves: 0, cles: (e.k || []).map(([k]) => k), ...paintEra() }) });
      if (eventMaps.size > 6) eventMaps.delete(eventMaps.keys().next().value);
    }
    const m = eventMaps.get(key);
    scene = { fig: key, max: f.z * 2.6 };
    m.p.then((cv) => { if (cv && scene?.fig === key) putTexture(cv, m.bbox); });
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
    const sel = C.sel >= 0 ? D.events[C.sel] : null, taken = sel ? [] : [...named], ph = phone(), ep = epoque();
    if (ep && view.z < 2.6) { // le nom des grandes puissances de l'époque
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${ph ? 12 : 15}px "Stardos Stencil", Inter, sans-serif`;
      for (const [name, a, b] of ep.etiquettes) {
        const [x, y, z] = project(a, b, lat, lon);
        if (z <= 0.3) continue;
        const tw = c.measureText(name.toUpperCase()).width; taken.push([x - tw / 2, y, tw]);
        c.globalAlpha = clamp((z - 0.3) * 2); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,18,.6)'; c.strokeText(name.toUpperCase(), x, y); c.fillStyle = '#fbf5e4'; c.fillText(name.toUpperCase(), x, y);
      }
      c.restore();
    }
    if (ep && !sel) { // à une époque : toutes les offensives en même temps
      const grow = reduce ? 1 : inOut(clamp((now - sceneAt - 250) / 1500)), k = view.z < 2 ? 0.62 : view.z < 6 ? 0.8 : 1;
      c.lineCap = 'round'; c.lineJoin = 'round';
      if (grow > 0) for (const i of C.list) for (const [, , type, pts] of D.events[i].fl || []) arrow(c, pts, type, lat, lon, grow, i === C.hover ? k * 1.5 : k, i === C.hover ? now : 0);
    }
    if (sel?.fl) drawArrows(c, sel.fl, now, lat, lon);
    if (sel?.k) riverNames(c, sel.k, sel.p, lat, lon, taken);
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
      const war = ep && !sel && e.fl?.some((a) => a[2] === 'r');
      if (war) { // un combat : pastille rouge barrée
        const r = ph ? 5.5 : 7;
        c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = '#d8483c'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#fff6dd'; c.stroke();
        c.beginPath(); c.moveTo(x - r * 0.45, y - r * 0.45); c.lineTo(x + r * 0.45, y + r * 0.45); c.moveTo(x + r * 0.45, y - r * 0.45); c.lineTo(x - r * 0.45, y + r * 0.45); c.stroke();
      } else { c.beginPath(); c.arc(x, y, sel ? 2.4 : ph ? 3 : 3.6, 0, 6.2832); c.fillStyle = sel ? 'rgba(255,214,140,.5)' : '#ffd58a'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(40,24,0,.85)'; c.stroke(); }
      // les noms apparaissent en zoomant (à une époque : ceux des combats tout de suite), là où il reste de la place
      if (!sel && (war ? !ph || view.z > 2 : view.z > 3) && labels < (ph ? 9 : ep ? 24 : 30)) {
        const w = c.measureText(e.t).width;
        const tx = x + 9 + w > W - 6 ? x - 9 - w : x + 9;
        if (!taken.some((t) => Math.abs(t[1] - y) < 16 && tx < t[0] + t[2] && tx + w > t[0])) { label(c, taken, e.t, x, y); labels++; }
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
    if (best >= 0 || !C.era || C.sel >= 0) return best;
    for (const i of C.list) for (const a of D.events[i].fl || []) {
      let prev = null;
      for (const [la, lo] of curve(a[3]).filter((_, k, all) => k % 4 === 0 || k === all.length - 1)) {
        const [px, py, pz] = project(la, lo, view.lat, view.lon);
        if (pz <= 0.05) { prev = null; continue; }
        if (prev) {
          const vx = px - prev[0], vy = py - prev[1], t = clamp(((x - prev[0]) * vx + (y - prev[1]) * vy) / (vx * vx + vy * vy || 1));
          const h = Math.hypot(prev[0] + t * vx - x, prev[1] + t * vy - y);
          if (h < d) { d = h; best = i; }
        }
        prev = [px, py];
      }
    }
    return best;
  }
  const perBox = $('.gper');
  perBox.innerHTML = '<button type="button" data-era="" aria-pressed="true">Tout</button>' + EPOQUES.map((p) => `<button type="button" data-era="${p.id}" aria-pressed="false">${esc(p.court)}</button>`).join('');
  perBox.addEventListener('click', (e) => { const b = e.target.closest('[data-era]'); if (b) { setEra(b.dataset.era); flyTo(view.lat, view.lon, Math.min(view.z, 1.4)); } });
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
  RELIEF.load().then(() => kick());
  layout(); build(which, at > 0 ? at : null);
  if (which === 'chrono') addEventListener('load', () => setTimeout(toGlobe, 250));
})();
