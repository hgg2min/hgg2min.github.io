// Page « Globe » : un écran comme une carte. À gauche, un seul panneau (grands axes, grandes batailles, chronologie :
// une liste, puis la fiche de ce qu'on choisit) ; à droite, la Terre, qu'on déplace avec deux doigts.
// Aucune bibliothèque : la sphère est dessinée par un petit programme WebGL, les routes par un canvas posé dessus.
// De loin, une photo de la Terre ; dès qu'on zoome, ou dès qu'il y a des zones ou des flèches, une carte en aplats.
// Elle se compose de deux choses : le relief, dont la carte graphique calcule la couleur à chaque image d'après les altitudes,
// et des « feuilles » (côtes, fleuves, frontières, camps) peintes par relief.js pour la zone visible.
// Pourquoi rien ne scintille : une feuille est toujours calée sur la même grille (deux feuilles voisines ont exactement les
// mêmes points), le détail dessiné dépend du zoom, et chaque point d'écran est la moyenne de plusieurs mesures.
// Données : globe.json, globe-epoques.json, globe-evenements.txt, globe-zooms.json.
(() => {
  const D = JSON.parse(document.getElementById('gdata').textContent);
  const $ = (s, el = document) => el.querySelector(s);
  const unfold = document.querySelector('.gunfold');
  const wrap = $('.gwrap'), stage = $('.gstage'), glc = $('.gstage canvas.gl'), ov = $('.gstage canvas.ov'), legend = $('.glegend'), explorer = $('.gexplore');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const RAD = Math.PI / 180;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const phone = () => innerWidth < 900;

  /* ---------- la sphère ---------- */
  const gl = glc.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  let U = null, texReady = false, reliefReady = false, texV = 0, drawn = '';
  const maxTex = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 2048;
  // les images données à la carte graphique : photo, altitudes du monde, feuilles du monde (sans et avec les camps d'une époque),
  // feuille de la zone visible et la précédente (le temps du fondu), altitudes fines et les précédentes, image d'un champ de bataille
  const UNITE = Object.fromEntries(['photo', 'alt', 'monde', 'camps', 'terresM', 'zone', 'terresZ', 'avant', 'terresA', 'fines', 'finesA', 'fig'].map((n, i) => [n, i]));
  const aniso = gl && gl.getExtension('EXT_texture_filter_anisotropic');
  // toujours avec ses réductions toutes prêtes : un détail plus fin qu'un point d'écran y est déjà fondu
  function texture(nom, src, { tex = null, gris = false, boucle = false } = {}) {
    if (!gl) return null;
    tex = tex || gl.createTexture(); texV++;
    gl.activeTexture(gl.TEXTURE0 + UNITE[nom]); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gris ? gl.R8 : gl.RGBA, gris ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, boucle ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.activeTexture(gl.TEXTURE0);
    return tex;
  }
  // l'altitude de relief.js (`code`) : les paliers sont donnés dans la même unité
  const hauteur = (m) => (m >= 0 ? 0.3 + 0.7 * Math.sqrt(Math.min(m, 6400) / 6400) : 0.3 * (1 - Math.sqrt(Math.min(-m, 1000) / 1000))).toFixed(5);
  // couleur du plus bas, puis à partir de chaque altitude
  const paliers = (nom, [bas, ...haut]) => `vec3 ${nom}(float h, float w){ vec3 k = vec3(${bas.map((v) => (v / 255).toFixed(4))}); ${haut.map(([m, c]) => `k = mix(k, vec3(${c.map((v) => (v / 255).toFixed(4))}), smoothstep(${hauteur(m)} - w, ${hauteur(m)} + w, h));`).join(' ')} return k; }`;
  const FRAGMENT = `#version 300 es
    precision highp float; precision highp sampler2D;
    uniform sampler2D photo, alt, monde, camps, terresM, zone, terresZ, avant, terresA, fines, finesA, fig;
    uniform vec2 c; uniform float r, lat0, lon0, dim;                      // centre du globe, rayon (points d'écran), vue
    uniform float baseA, near, eraA, detA, avA, figA, figI, presA, finA, finB, loin, trait; // les fondus, la largeur d'un trait
    uniform vec4 dbox, pbox, box;                                          // cadres, en radians depuis le centre de la vue
    uniform vec4 frect, prect, fpos; uniform vec2 fech;                    // altitudes fines : cadres et place dans l'image, en points de tuile
    out vec4 sortie;
    const float PI = 3.14159265358979;
    const vec2 M[4] = vec2[4](vec2(-.394, -.106), vec2(-.106, .394), vec2(.106, -.394), vec2(.394, .106)); // les mesures d'un point d'écran
    ${paliers('mer', [[13, 30, 52], [-200, [19, 47, 78]], [-50, [31, 72, 108]]])}
    ${paliers('terre', [[66, 63, 48], [100, [92, 82, 55]], [500, [122, 104, 68]], [1500, [158, 138, 94]], [3000, [182, 166, 126]]])}
    // de très près, des paliers plus serrés : une vallée se détache de ses collines
    ${paliers('pres', [[52, 56, 44], [150, [64, 63, 47]], [300, [79, 73, 51]], [500, [94, 84, 57]], [700, [109, 95, 62]], [900, [125, 107, 70]], [1200, [142, 122, 81]], [1600, [158, 138, 94]], [2200, [171, 153, 109]], [3000, [190, 176, 138]]])}
    // une altitude lue entre les points de l'image, sans angles : courbe douce sur 4 × 4 points (n : image réduite n fois de moitié)
    float courbe(sampler2D s, vec2 p, float n){
      vec2 T = vec2(textureSize(s, int(n))); p -= .5; vec2 f = fract(p), b = p - f, f2 = f * f, f3 = f2 * f, g = 1. - f;
      vec2 w0 = g * g * g / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3, A = w0 + w1, B = w2 + w3, u = (b - .5 + w1 / A) / T, v = (b + 1.5 + w3 / B) / T;
      return A.y * (A.x * textureLod(s, u, n).r + B.x * textureLod(s, vec2(v.x, u.y), n).r) + B.y * (A.x * textureLod(s, vec2(u.x, v.y), n).r + B.x * textureLod(s, v, n).r);
    }
    // le monde entier, sans les formes plus petites que 2^n points de l'image
    float monts(vec2 uv, float n){
      n = clamp(n, 0., 6.); float b = floor(n), f = n - b, h = courbe(alt, uv * vec2(textureSize(alt, int(b))), b);
      return f > .01 ? mix(h, courbe(alt, uv * vec2(textureSize(alt, int(b) + 1)), b + 1.), f) : h;
    }
    vec4 lue(sampler2D s, vec2 uv, vec2 dx, vec2 dy){ vec4 k = vec4(0.); for (int i = 0; i < 4; i++) k += textureGrad(s, uv + dx * M[i].x + dy * M[i].y, dx, dy); return k * .25; }
    float bord(vec2 v){ vec2 e = min(v, 1. - v); return smoothstep(0., .03, min(e.x, e.y)); }
    vec2 dans(vec4 b, vec2 l){ return vec2(b.z - b.x > 6.28 ? mod(l.x - b.x, 2. * PI) : l.x - b.x, b.w - l.y) / (b.zw - b.xy); }
    void pose(inout vec4 traits, inout float sol, inout float reste, sampler2D s, sampler2D t, vec4 b, vec2 l, vec2 gx, vec2 gy, float a){ // une feuille, là où rien ne la couvre
      if (a <= 0. || b.z <= b.x) return;
      vec2 v = dans(b, l); float k = a * bord(v) * reste; if (k <= 0.) return;
      vec2 e = vec2(1., -1.) / (b.zw - b.xy);
      traits += lue(s, v, gx * e, gy * e) * k; sol += textureGrad(t, v, gx * e, gy * e).r * k; reste -= k;
    }
    float fine(sampler2D s, vec4 cadre, vec2 place, vec2 d, float sinon, float a){ // les tuiles d'altitude, là où elles sont arrivées
      if (a <= 0.) return sinon;
      vec2 e = min(d - cadre.xy, cadre.zw - d); float k = a * smoothstep(3., 40., min(e.x, e.y));
      return k > 0. ? mix(sinon, courbe(s, place + d, 0.), k) : sinon;
    }
    void main(){
      vec2 p = (gl_FragCoord.xy - c) / r; float d = length(p), edge = clamp((1. - d) * r + .5, 0., 1.);
      float halo = d > .985 ? exp(-max(d - 1., 0.) * 22.) * .55 : 0.; vec4 col = vec4(vec3(.30, .55, 1.) * halo, halo);
      // lu aussi juste à l'extérieur du disque : la carte graphique compare les points voisins pour choisir la bonne finesse
      vec2 q = d > .99995 ? p * .99995 / d : p; float z = sqrt(1. - dot(q, q)), S = sin(lat0), C = cos(lat0);
      // écart au centre de la vue, calculé pour rester précis même quand un point d'écran ne fait que quelques mètres
      float A = z * C - q.y * S, X = length(vec2(q.x, A)), Y = z * S + q.y * C;
      float dlon = atan(q.x, A), dlat = A > 0. ? atan(q.y - S * q.x * q.x / (X + A), X * C + Y * S) : asin(clamp(Y, -1., 1.)) - lat0;
      vec2 l = vec2(dlon, dlat), gx = dFdx(l), gy = dFdy(l);
      float m2 = mod(dlon, 2. * PI); vec2 g2 = vec2(dFdx(m2), dFdy(m2)); if (dot(g2, g2) < gx.x * gx.x + gy.x * gy.x) { gx.x = g2.x; gy.x = g2.y; } // derrière le pôle : pas de couture
      if (edge <= 0.) { sortie = col * dim; return; }
      vec2 e = vec2(.5, -1.) / PI, uv = vec2((lon0 + dlon) * e.x + .5, .5 - (lat0 + dlat) / PI), ux = gx * e, uy = gy * e;
      float light = .62 + .55 * max(dot(vec3(q, z), normalize(vec3(-.45, .5, .75))), 0.); vec3 t = vec3(0.);
      vec3 ciel = vec3(.22, .45, .95) * pow(1. - z, 2.6) * .75;
      if (baseA < 1.) { vec3 ph = lue(photo, uv, ux * .8, uy * .8).rgb; ph = clamp(ph + (ph - lue(photo, uv, ux * 2.6, uy * 2.6).rgb) * .55, 0., 1.); t = ph * light + ciel; }   // netteté : sans adoucissement, contours relevés
      if (baseA > 0.) {
        // 1. les feuilles, de la plus fine à celle du monde entier : on s'arrête dès que le point est couvert
        vec4 traits = vec4(0.); float sol = 0., reste = 1.;
        pose(traits, sol, reste, zone, terresZ, dbox, l, gx, gy, detA); pose(traits, sol, reste, avant, terresA, pbox, l, gx, gy, avA);
        if (reste > .002) {
          vec4 k = loin < 1. ? lue(monde, uv, ux, uy) : vec4(0.); float s = textureGrad(terresM, uv, ux, uy).r;
          if (loin > 0.) { // grossie (pendant un vol) : la côte est retracée au bord des terres, avec un trait toujours aussi fin
            vec2 Z = vec2(textureSize(terresM, 0)); float a = courbe(terresM, uv * Z, 0.), w = max(length(vec2(courbe(terresM, (uv + ux) * Z, 0.), courbe(terresM, (uv + uy) * Z, 0.)) - a), 1e-5);
            float d = (a - .5) / w, cote = clamp(trait + .5 - abs(d), 0., 1.) * .95;
            k = mix(k, vec4(vec3(.808, .761, .612) * cote, cote), loin); s = mix(s, clamp(d + .5, 0., 1.), loin);
          }
          if (eraA > 0.) k = mix(k, lue(camps, uv, ux, uy), eraA);
          traits += k * reste; sol += s * reste;
        }
        // 2. l'altitude : le monde entier, puis les tuiles fines, sans les formes trop petites pour se voir à cette distance.
        // Sous la couleur d'un camp, à peine adouci
        vec2 T = vec2(textureSize(alt, 0)); float pas = max(length(ux * T), length(uy * T)), teinte = smoothstep(.2, .5, traits.a) * eraA;
        float h = monts(uv, log2(pas * mix(1.3, 1.8, teinte)));
        float fa = finA, fb = finB;
        if (fa > 0. || fb > 0.) {
          float s = sin(lat0 + dlat), dm = atanh(clamp(2. * cos(lat0 + dlat * .5) * sin(dlat * .5) / (1. - s * S), -.999999, .999999)); // écart en projection de Mercator
          h = fine(fines, frect, fpos.xy, vec2(dlon, -dm) * fech.x, fine(finesA, prect, fpos.zw, vec2(dlon, -dm) * fech.y, h, fb), fa);
        }
        // 3. la couleur de chaque palier, bord adouci sur un point d'écran : une limite nette, mais qui ne saute jamais
        float w = max(fwidth(h) * .75, .0005); vec3 n = terre(h, w); if (presA > 0.) n = mix(n, pres(h, w), presA);
        n = mix(mer(h, w), n, sol) * (1. - traits.a) + traits.rgb;
        t = mix(t, n * mix(1.15 * light, 1., max(near, eraA)) + ciel * (1. - .8 * near), baseA);
      }
      if (figA > 0.) {
        vec2 v = dans(box, l); vec3 eteinte = mix(t, vec3(dot(t, vec3(.3, .55, .15))) * .34, figA * .85); // autour de la zone : la Terre s'éteint
        vec2 b = min(v, 1. - v); float k = smoothstep(0., .07, min(b.x, b.y));
        if (k > 0. && figI > 0.) { vec2 g = vec2(1., -1.) / (box.zw - box.xy); vec4 f = textureGrad(fig, v, gx * g, gy * g); t = mix(eteinte, f.rgb + (1. - f.a) * eteinte, figA * k); }
        else t = mix(eteinte, t, k);
      }
      sortie = mix(col, vec4(t, 1.), edge) * dim;
    }`;
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(['c', 'r', 'lat0', 'lon0', 'dim', 'baseA', 'near', 'eraA', 'detA', 'avA', 'figA', 'figI', 'presA', 'finA', 'finB', 'loin', 'trait', 'dbox', 'pbox', 'box', 'frect', 'prect', 'fpos', 'fech'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    for (const [nom, i] of Object.entries(UNITE)) { // un point transparent en attendant chaque image
      gl.uniform1i(gl.getUniformLocation(prog, nom), i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    const image = (src, then) => { const im = new Image(); im.onload = () => { then(im); kick(); }; im.src = src; };
    // la Terre vue de l'espace : deux fois plus fine sur ordinateur
    image(phone() ? 'assets/terre-2k.webp' : 'assets/terre-4k.webp', (im) => { texture('photo', im, { boucle: true }); texReady = true; });
    image('assets/altitudes-monde.webp', (im) => { texture('alt', im, { gris: true, boucle: true }); reliefReady = true; });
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
  let folded = false;
  let W = 0, H = 0, R = 0, CX = 0, CY = 0, DPR = 1;
  // où se place le globe (centre, rayon, place libre pour zoomer) selon l'écran, le panneau et la frise
  function geom() {
    const pn = $('.gpanel'), fr = $('.gfrise'), fh = fr.hidden ? 0 : fr.offsetHeight || 52;
    const ph = folded ? 56 : pn.offsetHeight; // en bas sur téléphone : le panneau, ou juste son bouton
    if (explore) { const ah = H - (fh ? fh + 24 : 0); return { cx: W / 2, cy: ah / 2, base: Math.min(W * 0.44, ah * 0.45), sw: W * 0.42, sh: ah * 0.42 }; }
    const h = H - barre; // la place visible sous la barre
    if (phone()) { const free = Math.max(160, h - ph - fh - 8); return { cx: W / 2, cy: barre + free / 2 + 4, base: Math.min(W * 0.45, free * 0.47), sw: W * 0.44, sh: free * 0.44 }; }
    const left = folded ? 0 : pn.offsetLeft + pn.offsetWidth + 8, aw = W - left, ah = h - (fh ? fh + 24 : 0);
    const under = scene?.zoomId ? 56 : C.era ? Math.max(92, legend.hidden ? 0 : legend.offsetTop + legend.offsetHeight - barre) : 0; // la légende d'un zoom ou d'une époque occupe le haut
    return { cx: left + aw / 2, cy: barre + (ah + under) / 2 + 4, base: Math.min(aw * 0.42, ah * 0.45, (ah - under) * 0.485), sw: aw * 0.42, sh: (ah - under) * 0.44 };
  }
  const header = $('header.top');
  let barre = 0;
  function layout() {
    const top = Math.max(header?.offsetHeight || 0, Math.round(wrap.getBoundingClientRect().top + scrollY));
    wrap.style.setProperty('--top', (explore ? 0 : top) + 'px');
    barre = explore || !header ? 0 : Math.round(header.getBoundingClientRect().bottom + scrollY); // la carte passe aussi derrière la barre en verre
    wrap.style.setProperty('--barre', barre + 'px');
    W = stage.clientWidth; H = stage.clientHeight; DPR = Math.min(devicePixelRatio || 1, 2);
    // la carte aussi nette que les noms : elle ne se redessine que quand elle change
    glc.width = Math.round(W * DPR); glc.height = Math.round(H * DPR); ov.width = Math.round(W * DPR); ov.height = Math.round(H * DPR); drawn = '';
    if (gl) gl.viewport(0, 0, glc.width, glc.height);
    kick();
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

  /* ---------- le panneau : une liste par onglet, puis la fiche de ce qu'on choisit ---------- */
  let tab = 'axes', active = -1, hoverStep = -1, shownAt = 0, sceneAt = 0;
  const link = ([label, url]) => `<a class="gfiche" href="${esc(url)}">Voir la fiche : ${esc(label)}</a>`;
  const figures = (list) => `<dl>${list.map(([v, l]) => `<div><dt>${esc(v)}</dt><dd>${esc(l)}</dd></div>`).join('')}</dl>`;
  // la première « phase » de Tsushima est le voyage de la flotte russe, montré sur le globe
  for (const b of D.batailles) b.list = [...(b.trajets ? [{ t: 'Octobre 1904 à mai 1905', d: 'La flotte russe fait presque le tour du monde. Une partie passe par Suez, le reste contourne l\'Afrique.', globe: true }] : []), ...b.phases];
  function openZoom(box, id) {
    box.innerHTML = `<p>${esc(D.zooms[id].texte)}</p>${arrowList(D.zooms[id].fleches)}${codesFor([D.zooms[id].texte, D.zooms[id].fleches])}`;
    box.removeAttribute('hidden'); showZoom(id);
    card.classList.add('zooming'); card.scrollTo({ top: box.previousElementSibling.offsetTop - 50, behavior: reduce ? 'instant' : 'smooth' });
  }
  const INTRO = {
    axes: 'Les six grandes routes du commerce mondial. Choisis-en une, dans la liste ou sur le globe.',
    batailles: 'Six batailles, de 1905 à 1967, phase par phase.',
    chrono: ['Choisis une époque ou un chapitre.', 'Touche un événement : la carte s\'y rend et le raconte.', 'Avance avec la frise en bas. Tu peux aussi toucher un pays sur le globe.'],
  };
  const annee = (b) => (String(b.date).match(/\d{4}/) || [''])[0];
  function renderList() {
    const intro = $('.gintro');
    intro.innerHTML = Array.isArray(INTRO[tab]) ? `<b>Comment ça marche</b><ol>${INTRO[tab].map((t) => `<li>${esc(t)}</li>`).join('')}</ol>` : esc(INTRO[tab] || ''); intro.hidden = !INTRO[tab];
    $('.gfilters').hidden = tab !== 'chrono';
    listEl.className = `glist ${tab}`;
    if (tab === 'chrono') return filterList();
    listEl.innerHTML = D[tab].map((s, i) => `<li><button type="button" data-open="${i}"><b>${tab === 'axes' ? i + 1 : esc(annee(s))}</b><span><strong>${esc(s.titre)}</strong><small>${esc(s.sous)}</small></span></button></li>`).join('');
  }
  function setMode(chrono) {
    wrap.classList.toggle('chrono', chrono);
    $('.gfrise').hidden = !chrono;
  }
  function build(which, keep) {
    tab = which; active = -1; hoverStep = -1; C.era = ''; evEra = ''; C.pays = null; $('.gpays').hidden = true; C.sel = -1; C.hover = -1; placesKey = null; $('.gepoques').hidden = true;
    $('.gtitle').textContent = unfold.firstChild.textContent = { chrono: 'Chronologie', axes: 'Grands axes', batailles: 'Grandes batailles' }[which];
    clearInterval(auto); stopPlay(); scene = null; figTo = 0; legend.hidden = true; held = false;
    setMode(which === 'chrono');
    panel.classList.remove('open'); card.hidden = true; card.classList.remove('zooming');
    for (const b of $('.gper').children) b.setAttribute('aria-pressed', String(b.dataset.era === ''));
    layout(); renderList(); listBox.scrollTop = 0;
    if (keep) { Object.assign(view, keep); flight = null; kick(); } else overview();
  }
  const overview = () => flyTo(tab === 'chrono' ? 30 : 25, tab === 'chrono' ? 20 : 45, 1);
  let phase = 0, auto = 0;
  // ouvrir la fiche d'un axe ou d'une bataille ; -1 : revenir à la liste
  function open(i) {
    if (i >= 0 && folded) fold(false);
    active = i; held = false; hoverStep = -1; shownAt = performance.now(); clearInterval(auto);
    scene = null; figTo = 0; legend.hidden = true;
    panel.classList.toggle('open', i >= 0); card.hidden = i < 0; card.classList.remove('zooming');
    const list = D[tab], s = list[i];
    history.replaceState(null, '', '#' + (s ? s.id : tab));
    if (!s) { overview(); kick(); return; }
    const top = `<div class="gtop"><button type="button" class="gback">Tous les événements</button><span>${i + 1} sur ${list.length}</span></div>`;
    const nav = '<div class="gnp"><button type="button" data-step="-1">Précédent</button><button type="button" data-step="1">Suivant</button></div>';
    card.innerHTML = top + (tab === 'axes'
      ? `<h2>${esc(s.titre)}</h2><p class="gsous">${esc(s.sous)}</p><p>${esc(s.texte)}</p>${s.zooms ? `<p class="gzooms">${s.zooms.map((z) => `<button type="button" data-zoom="${esc(z)}">${esc(D.zooms[z].bouton)}</button>`).join('')}</p><div class="gzoomtxt" hidden></div>` : ''}${figures(s.chiffres)}${s.actu ? `<p class="gactu">${esc(s.actu)}</p>` : ''}<p class="glinks">${s.fiches.map(link).join('')}</p>`
      : `<h2>${esc(s.titre)}</h2><p class="gsous">${esc(s.sous)}, ${esc(s.date)}</p><p>${esc(s.texte)}</p><ol class="gphases">${s.list.map((p, k) => `<li><button type="button" data-ph="${k}"><b>${esc(p.t)}</b><span>${esc(p.d)}</span></button></li>`).join('')}</ol>${figures(s.chiffres)}<p class="gactu">${esc(s.bilan)}</p>${codesFor([s.texte, s.lieux, s.phases])}<p class="glinks">${link(s.fiche)}</p>`) + nav;
    card.scrollTop = 0;
    if (tab === 'axes') { showMap(null); flyTo(s.vue[0], s.vue[1], s.vue[2]); }
    else {
      setPhase(0);
      if (!reduce) auto = setInterval(() => { if (document.hidden || held) return; setPhase((phase + 1) % s.list.length); }, 4600);
    }
    kick();
  }
  function setPhase(k) {
    held = false;
    const b = D.batailles[active], p = b.list[k]; phase = k;
    card.querySelectorAll('[data-ph]').forEach((el, j) => el.setAttribute('aria-pressed', String(j === k)));
    if (p.globe) { showMap(null); flyTo(b.vue[0], b.vue[1], b.vue[2]); shownAt = performance.now(); }
    else showMap(b, b.phases.indexOf(p));
    kick();
  }

  /* ---------- un champ de bataille : la carte garde ses couleurs dans son cadre, la Terre s'éteint autour ---------- */
  let scene = null, figTo = 0, figA = 0, figTex = null, figI = 0, boxDeg = [0, 0, 1, 1];
  // la boîte de la bataille au centre, autant de marge autour
  function poserCadre([w, s, e, n], image) {
    const mx = (e - w) * 0.5, my = (n - s) * 0.5;
    boxDeg = [w - mx, s - my, e + mx, n + my]; figI = image ? 1 : 0; if (image) boxDeg = [w, s, e, n];
    figTo = 1; if (scene) scene.ready = true;
    kick();
  }
  const images = new Map();
  // une image toute prête (la cuvette de Diên Biên Phu) : chargée une fois, posée si la scène est toujours la même
  function loadFigure(src, bbox, still) {
    let im = images.get(src);
    if (!im) { im = new Image(); images.set(src, im); im.src = 'assets/' + src; }
    const pose = () => { figTex = texture('fig', im, { tex: figTex }); poserCadre(bbox, true); };
    if (im.complete && im.naturalWidth) pose(); else im.addEventListener('load', () => { if (still()) pose(); }, { once: true });
  }
  const CODES = D.codes || [];
  // les noms de code et surnoms présents dans un texte, avec leur explication
  function codesFor(data) {
    const txt = JSON.stringify(data);
    const found = CODES.filter((c) => c.noms.some((n) => new RegExp(`(?<![\\p{L}])${n}(?![\\p{L}])`, 'u').test(txt)));
    return found.length ? `<div class="gcodes"><h3>Que veulent dire ces noms ?</h3>${found.map((c) => `<p><b>${esc(c.titre)}</b>${esc(c.texte)}</p>`).join('')}</div>` : '';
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
      if (b.img) loadFigure(b.img, b.bbox, () => scene?.id === b.id); // Diên Biên Phu : la cuvette, c'est le sujet
      else poserCadre(b.bbox, false);
      flyTo((s + n) / 2, (w + e) / 2, z);
    }
    legend.hidden = false; legend.className = 'glegend bataille';
    legend.innerHTML = `<b>${esc(scene.P.t)}</b><span class="a">${esc(b.camps.a)}</span><span class="b">${esc(b.camps.b)}</span>${(b.legende || []).map(([c, l]) => `<i style="--c:${esc(c)}">${esc(l)}</i>`).join('')}${b.note ? `<small>${esc(b.note)}</small>` : ''}`;
    kick();
  }
  function showZoom(id) {
    const z = D.zooms[id];
    scene = { zoomId: id, z, max: 1e9 }; sceneAt = performance.now(); figTo = 0; placeLegend(id, true);
    flyTo(z.vue[0], z.vue[1], zoomFor(z.bbox) * (z.vue[2] || 1)); kick();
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
  // comme dans un jeu : un trait hors de l'écran n'est pas dessiné. Chaque trait garde son centre, son étendue et sa longueur.
  const extents = new WeakMap();
  function extent(pts) {
    let x = extents.get(pts);
    if (x) return x;
    let X = 0, Y = 0, Z = 0, len = 0;
    for (const [la, lo] of pts) { X += Math.cos(la * RAD) * Math.cos(lo * RAD); Y += Math.cos(la * RAD) * Math.sin(lo * RAD); Z += Math.sin(la * RAD); }
    const c = { lat: Math.atan2(Z, Math.hypot(X, Y)) / RAD, lon: Math.atan2(Y, X) / RAD };
    let r = 0;
    pts.forEach(([la, lo], i) => { r = Math.max(r, angle(c, { lat: la, lon: lo })); if (i) len += angle({ lat: pts[i - 1][0], lon: pts[i - 1][1] }, { lat: la, lon: lo }); });
    extents.set(pts, (x = { c, r, len }));
    return x;
  }
  let cap = 90; // l'angle de la Terre visible à l'écran, en degrés
  const inView = (pts, lat, lon) => { const x = extent(pts); return angle({ lat, lon }, x.c) <= cap + x.r + 1; };
  // trace la ligne sur la sphère ; renvoie les deux derniers points. « cut » : sauter les morceaux hors écran (jamais pour une surface)
  function trace(c, pts, lat, lon, part = 1, cut = false) {
    const n = Math.max(2, Math.ceil(pts.length * part));
    let prev = null, last = null, q = null, qo = 0, down = false;
    c.beginPath();
    if (cut && !inView(pts, lat, lon)) return [null, null];
    for (let i = 0; i < n && i < pts.length; i++) {
      const [x, y, z] = project(pts[i][0], pts[i][1], lat, lon);
      if (z <= 0.02) { q = null; down = false; continue; }
      const o = cut ? (x < -40 ? 1 : x > W + 40 ? 2 : 0) | (y < -40 ? 4 : y > H + 40 ? 8 : 0) : 0;
      if (q && !(o & qo)) { if (!down) { c.moveTo(q[0], q[1]); down = true; } c.lineTo(x, y); } else down = false;
      q = [x, y]; qo = o;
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
    drawPlace(c, now, scene.z, lat, lon);
    drawArrows(c, scene.z.fleches || [], now, lat, lon);
  }
  // un passage (canal ou détroit) : son tracé exact, ses ports, ses eaux ; plus on zoome, plus il y en a
  function drawPlace(c, now, z, lat, lon) {
    const rel = view.z / zoomFor(z.bbox), taken = [], grow = reduce || !scene ? 1 : inOut(clamp((now - sceneAt - 800) / 2200));
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    if (z.fleuves) keyRivers(c, z.fleuves, lat, lon);
    for (const r of z.routes) {
      trace(c, curve(r), lat, lon, grow, true);
      c.strokeStyle = 'rgba(255,186,73,.26)'; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#ffc45e'; c.lineWidth = 2; c.stroke();
      if (!reduce) { flowing = true; c.setLineDash([1, 17]); c.lineDashOffset = -now / 38; c.strokeStyle = '#fff6dd'; c.lineWidth = 4; c.stroke(); c.setLineDash([]); }
    }
    if (z.canal && RELIEF.geo) { // le canal lui-même, d'après la carte, par-dessus la route
      c.beginPath();
      for (const { nom, p } of RELIEF.geo.canaux) {
        if (nom !== z.canal) continue;
        for (let i = 0; i < p.length; i += 2) { const [x, y] = project(p[i + 1], p[i], lat, lon); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      }
      c.strokeStyle = 'rgba(6,14,24,.85)'; c.lineWidth = 9; c.stroke(); c.strokeStyle = '#8fe0ff'; c.lineWidth = 4.5; c.stroke();
      if (!reduce) { flowing = true; c.setLineDash([1, 14]); c.lineDashOffset = -now / 40; c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); c.setLineDash([]); }
    }
    for (const l of z.lignes || []) { trace(c, curve(l), lat, lon, 1, true); c.setLineDash([7, 6]); c.lineWidth = 1.6; c.strokeStyle = 'rgba(244,238,220,.7)'; c.stroke(); c.setLineDash([]); }
    c.textBaseline = 'middle';
    // niveau 1 : les grands repères ; les suivants apparaissent quand on zoome
    for (const [name, a, b, level] of z.points) {
      if (level === 2 && rel < 1.1) continue;
      if (level === 3 && rel < 2.2) continue;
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
    if (z.fleuves) riverNames(c, z.fleuves.map((k) => [k]), [(z.bbox[1] + z.bbox[3]) / 2, (z.bbox[0] + z.bbox[2]) / 2], lat, lon, taken);
    c.restore();
  }
  // le passage qui est sous nos yeux quand on zoome assez près, sans avoir rien à cliquer
  const PLACES = Object.entries(D.zooms);
  let local = null;
  function localPlace() {
    if (scene || tab === 'batailles') return null;
    for (const [id, z] of PLACES) {
      const [w, s, e, n] = z.bbox, mx = (e - w) * 0.25, my = (n - s) * 0.25, lo = ((view.lon - w + 540) % 360) - 180 + w;
      if (view.lat >= s - my && view.lat <= n + my && lo >= w - mx && lo <= e + mx && view.z >= zoomFor(z.bbox) * 0.5) return id;
    }
    return null;
  }
  // la légende du passage : ce qu'on voit à l'écran, expliqué
  const reperes = (z) => `<ul class="grep">${(z.reperes || []).map(([k, n, t]) => `<li class="${esc(k)}"><strong>${esc(n)}</strong> <span>${esc(t)}</span></li>`).join('')}</ul>`;
  function placeLegend(id, arrows) {
    const z = D.zooms[id], types = arrows ? [...new Set((z.fleches || []).map((a) => a[2]))] : [];
    legend.hidden = false; legend.className = 'glegend lieu'; legend.dataset.lieu = id;
    const auto = [
      ...(z.routes.length ? [['route', 'Trait jaune à petits points', z.canal ? 'le chemin des navires, qui emprunte le canal (dans les deux sens).' : 'le chemin des navires (dans les deux sens).']] : []),
      ...(z.reperes || []),
      ['relief', 'Couleurs', "plus la terre est claire, plus elle est haute ; en mer, le bleu clair est peu profond."],
    ];
    legend.innerHTML = `<b>${esc(z.titre)}</b>${reperes({ reperes: auto })}${types.length ? `<p>${[['r', 'Offensive'], ['b', 'Riposte'], ['o', 'Flux ou aide']].filter(([k]) => types.includes(k)).map(([k, l]) => `<span class="${k}">${l}</span>`).join('')}</p>` : ''}`;
  }
  // de près : l'événement ouvert, ou à une époque celui qui est au centre de l'écran
  let focusI = -1;
  function focusEvent() {
    if (tab !== 'chrono' || scene || wide()) return -1;
    if (C.sel >= 0) return C.sel;
    if (!C.era) return -1;
    const g = geom(), seen = Math.asin(Math.min(1, Math.min(g.sw, g.sh) / 2 / (g.base * view.z))) / RAD;
    let best = -1, d = seen;
    for (const i of C.list) { const e = D.events[i], a = angle(view, { lat: e.p[0], lon: e.p[1] }) - (e.fl ? seen * 0.3 : 0); if (a < d) { d = a; best = i; } }
    return best;
  }
  // de quoi cadrer au plus près les figurés d'un événement : son centre et son rayon, en degrés
  function extentOf(e) {
    const pts = [e.p, ...(e.fl || []).flatMap((a) => a[3])];
    const lat = pts.reduce((t, p) => t + p[0], 0) / pts.length, lon = pts.reduce((t, p) => t + p[1], 0) / pts.length;
    return { lat, lon, theta: Math.max(...pts.map((p) => angle({ lat, lon }, { lat: p[0], lon: p[1] }))) };
  }
  function eventLegend(i) {
    const e = D.events[i], close = 6371 / R < 0.1, key = `${i}|${C.era}|${C.sel}|${close}`;
    if (!legend.hidden && legend.dataset.ev === key && legend.classList.contains('ev')) return;
    legend.hidden = false; legend.className = C.sel >= 0 ? 'glegend ev sel' : 'glegend ev'; legend.dataset.ev = key; delete legend.dataset.lieu; delete legend.dataset.cle;
    const rivers = (e?.k || []).map(([k]) => RELIEF.geo?.cles[k]?.nom).filter(Boolean);
    const items = [
      ...(!close && C.era && C.sel < 0 && e?.fl?.some((a) => a[2] === 'r') ? [['combat', 'Croix rouge', 'un combat.']] : []),
      ...(rivers.length ? [['fleuve', rivers.join(', '), 'trait bleu épais, le cours d\'eau qui a compté.']] : []),
      ['terre', 'Couleurs du sol', 'plus la terre est claire, plus elle est haute.'],
    ];
    const tight = e?.fl && extentOf(e).theta < 3 ? `<button type="button" data-close="${i}">Voir de près</button>` : ''; // un combat dans une petite zone
    legend.innerHTML = `${e ? `<small>${esc(e.d)}</small><b>${esc(e.t)}</b>${e.fl ? arrowList(e.fl) : `<p class="gx">${esc(e.x)}</p>`}` : '<b>Le terrain</b>'}${reperes({ reperes: items })}<div class="gepb">${tight}${C.era
      ? `${e && C.sel < 0 ? `<button type="button" data-open="${i}">Ouvrir la fiche</button>` : ''}<button type="button" data-era="monde">Voir les camps</button></div>`
      : '</div><p class="gloin">Les camps de l\'époque reviennent en dézoomant (échelle de 500 km).</p>'}`;
  }
  function localLegend(id) {
    wrap.classList.toggle('lieu', !!(id || scene?.zoomId));
    if (scene) { focusI = -1; wrap.classList.remove('evl'); return; }
    focusI = focusEvent();
    // sur la carte d'un passage, sa propre légende reste, sauf pour un événement qui a des flèches à expliquer
    const ev = tab === 'chrono' && !wide() && (C.era || focusI >= 0) && !(id && !D.events[focusI]?.fl);
    wrap.classList.toggle('evl', ev);
    if (ev) { eventLegend(focusI); return; }
    if (legend.classList.contains('ev')) { legend.hidden = true; legend.className = 'glegend'; delete legend.dataset.ev; if (C.era) eraLegend(); }
    if (id) { if (legend.hidden || legend.dataset.lieu !== id) placeLegend(id); return; }
    if (legend.dataset.lieu) { delete legend.dataset.lieu; legend.hidden = true; if (C.era) eraLegend(); }
    // vue d'ensemble : une petite clé dit ce que sont les points et les lignes
    const surf = tab === 'chrono' && C.sel >= 0 && paintId() ? EPOQUES.find((q) => q.id === paintId()) : null; // un événement ouvert, vu de loin
    const cle = surf ? `<b>Qui tient quoi (carte vers ${surf.fond})</b>${surf.camps.map((k) => `<i style="--c:${esc(k.couleur)}">${esc(k.nom)}</i>`).join('')}` : C.era ? '' : tab === 'chrono' && C.sel < 0 ? '<span class="pt">Événement : touche un point pour l\'ouvrir</span>' : tab === 'axes' ? '<span class="o">Route commerciale : les petits points qui avancent suivent le trajet</span>' : '';
    const has = legend.classList.contains('cle') && !legend.hidden;
    const nom = surf ? surf.id : tab;
    if (cle && (!has || legend.dataset.cle !== nom)) { legend.hidden = false; legend.className = 'glegend cle'; legend.dataset.cle = nom; legend.innerHTML = cle; }
    else if (!cle && has) legend.hidden = true;
  }

  /* ---------- dessin ---------- */
  let raf = 0, held = false, explore = false;
  // « liveUntil » : les traits animés s'arrêtent après 10 s sans rien toucher ; ensuite plus aucun dessin
  let liveUntil = 0, busyDraw = true, flowing = false, lastPaint = 0;
  const kick = () => { liveUntil = performance.now() + 10000; if (!raf) raf = requestAnimationFrame(frame); };
  // des zones ou des flèches à l'écran : plus de photo (floue de près), même vu de loin, seulement le relief
  const figured = () => !!(paintId() || scene
    || (tab !== 'chrono' && (tab === 'axes' || active >= 0))
    || (tab === 'chrono' && C.sel >= 0 && D.events[C.sel].fl));
  const smoothZ = (z) => { const k = clamp((z - 1.15) / 0.4); return k * k * (3 - 2 * k); };
  let lastNow = 0, baseA = 0, pres = 0, presA = 0;
  function frame(now) {
    raf = 0;
    if (!W || document.hidden) return;
    if (!busyDraw && now - lastPaint < 30) { raf = requestAnimationFrame(frame); return; } // seuls les traits bougent : 30 images par seconde suffisent
    lastPaint = now;
    const dt = Math.min(64, lastNow ? now - lastNow : 16); lastNow = now;
    const ease = (ms) => 1 - Math.exp(-dt / ms);
    if (flight) {
      const f = flight, k = clamp((now - f.t0) / f.dur), e = inOut(k);
      view.lat = f.from.lat + f.dlat * e; view.lon = f.from.lon + f.dlon * e;
      view.z = Math.exp(lerp(Math.log(f.from.z), Math.log(f.z), e) - f.dip * Math.sin(Math.PI * e)) * (1 - 0.16 * Math.sin(Math.PI * e) * Math.min(1, f.dist / 70));
      if (k >= 1) flight = null;
    }
    if (scene?.ready) figTo = view.z > scene.max ? 0 : 1; // zoomé bien au-delà de la carte : la vue détaillée prend le relais
    const lat = view.lat, lon = view.lon;
    const g = geom(); R = g.base * view.z; CX = g.cx; CY = g.cy;
    const far = Math.hypot(Math.max(CX, W - CX), Math.max(CY, H - CY)) + 40; cap = far >= R ? 90 : Math.asin(far / R) / RAD;
    follow(now);
    // la photo laisse place à la carte dès que la Terre commence à remplir l'écran, ou qu'il y a des figurés
    const near = smoothZ(view.z), carte = reliefReady && MONDE.pret ? (figured() ? 1 : near) : 0, epoqueVue = paintId() && ERA.id === paintId() ? 1 : 0;
    const large = (W * 6371) / R; if (large < 420) pres = 1; else if (large > 520) pres = 0; // moins de 500 km de large : paliers serrés
    // les fondus finis sont calés net : sinon la carte se redessinerait sans fin pour rien
    let fading = false;
    const fondu = (v, to, ms) => { const n = v + (to - v) * ease(ms); if (Math.abs(to - n) < 0.004) return to; fading = true; return n; };
    figA = fondu(figA, figTo, 220); baseA = fondu(baseA, carte, 90); ERA.a = fondu(ERA.a, epoqueVue, 170); presA = fondu(presA, pres, 200);
    // une feuille ou des tuiles faites pour une vue bien plus proche (l'arrivée d'un vol) n'apparaissent qu'en s'en approchant
    const ppd = R * RAD * DPR, cle = cleFeuille(), voulu = (f, v, ms) => { if (!f || f.a === v) return; f.a = v > f.a ? Math.min(v, f.a + dt / ms) : Math.max(v, f.a - dt / 120); fading = true; };
    for (const f of [DET.cur, DET.prev]) voulu(f, f && DET.on && f.cle === cle ? 1 - clamp((f.ppd / ppd - 2.4) / 2) : 0, 200);
    for (const f of [FIN.cur, FIN.prev]) voulu(f, f ? 1 - clamp(f.z - finesse(lat, ppd) - 0.9) : 0, 350);
    const loin = clamp((ppd / PPD0 - 1.4) / 0.9);
    const f0 = placeFine(FIN.cur, lat, lon), f1 = placeFine(FIN.prev, lat, lon);
    const state = [CX, CY, R, lat, lon, figA, figI, baseA, near, ERA.a, DET.cur?.a, DET.prev?.a, presA, FIN.cur?.a, FIN.prev?.a, ...boxDeg, texV, glc.width, glc.height].join();
    if (gl && texReady && state !== drawn) {
      drawn = state;
      // les cadres sont donnés depuis le centre de la vue : la carte ne tremble pas, même vue de très près
      const depuis = (b) => { if (!b) return [0, 0, 0, 0]; const k = Math.round((lon - (b[0] + b[2]) / 2) / 360) * 360; return [(b[0] + k - lon) * RAD, (b[1] - lat) * RAD, (b[2] + k - lon) * RAD, (b[3] - lat) * RAD]; };
      gl.uniform2f(U.c, CX * DPR, (H - CY) * DPR); gl.uniform1f(U.r, R * DPR);
      gl.uniform1f(U.lat0, lat * RAD); gl.uniform1f(U.lon0, lon * RAD); gl.uniform1f(U.dim, 1);
      for (const [k, v] of [['figA', figA], ['figI', figI], ['baseA', baseA], ['near', near], ['eraA', ERA.a], ['detA', DET.cur?.a || 0], ['avA', DET.prev?.a || 0], ['presA', presA], ['finA', FIN.cur?.a || 0], ['finB', FIN.prev?.a || 0], ['loin', loin], ['trait', 0.575 * DPR]]) gl.uniform1f(U[k], v);
      gl.uniform4fv(U.box, depuis(boxDeg)); gl.uniform4fv(U.dbox, depuis(DET.cur?.deg)); gl.uniform4fv(U.pbox, depuis(DET.prev?.deg));
      gl.uniform4fv(U.frect, f0.cadre); gl.uniform4fv(U.prect, f1.cadre); gl.uniform4f(U.fpos, ...f0.place, ...f1.place); gl.uniform2f(U.fech, f0.ech, f1.ech);
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    flowing = false; apparait = false; pasFondu = dt / 220;
    drawRoutes(now, lat, lon);
    busyDraw = !!flight || fading || apparait || now - sceneAt < 5000 || now - shownAt < 4000 || now - DET.moved < 250;
    if (!raf && (busyDraw || (flowing && !reduce && now < liveUntil))) raf = requestAnimationFrame(frame);
  }
  const cache = new Map();
  const dense = (r) => cache.get(r) || (cache.set(r, densify(r)), cache.get(r));
  function drawRoutes(now, lat, lon) {
    const c = ov.getContext('2d'); c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
    hidden = () => false;
    if (!explore) { // pas de nom sous le panneau ni sous la frise
      const pn = $('.gpanel'), fr = $('.gfrise'), fh = fr.hidden ? 0 : fr.offsetHeight + 24;
      const left = phone() || folded ? 0 : pn.offsetLeft + pn.offsetWidth + 4, low = phone() ? H - (folded ? 56 : pn.offsetHeight) - fh + 18 : H - fh;
      hidden = (x, y) => x < left || y > low;
    }
    if (!placesBox.hidden) { // pas de nom sous les boutons d'époques
      const a = placesBox.getBoundingClientRect(), o = stage.getBoundingClientRect(), before = hidden;
      const l = a.left - o.left - 8, r = a.right - o.left + 8, t = a.top - o.top - 4, b = a.bottom - o.top + 4;
      hidden = (x, y) => before(x, y) || (x > l && x < r && y > t && y < b);
    }
    if (!legend.hidden && !phone()) { // ni sous la légende
      const a = legend.getBoundingClientRect(), o = stage.getBoundingClientRect(), before = hidden;
      const l = a.left - o.left - 4, r = a.right - o.left + 4, t = a.top - o.top - 4, b = a.bottom - o.top + 4;
      hidden = (x, y) => before(x, y) || (x > l && x < r && y > t && y < b);
    }
    badges = [];
    local = localPlace();
    localLegend(local);
    paintWorld();
    drawNames(c, lat, lon, !scene && !local);
    drawScale(c);
    drawContent(c, now, lat, lon);
    if (local) drawPlace(c, now, D.zooms[local], lat, lon);
  }
  function drawContent(c, now, lat, lon) {
    if (tab === 'chrono') { (scene?.zoomId ? drawZoom : drawChrono)(c, now, lat, lon); return; }
    if (scene) { (scene.zoomId ? drawZoom : drawBattle)(c, now, lat, lon); return; }
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (active < 0) return drawOverview(c, now, lat, lon);
    const s = D[tab][active], routes = tab === 'axes' ? s.routes : s.trajets || [];
    const points = tab === 'axes' ? s.points : [[s.titre, s.lieu[0], s.lieu[1]]];
    const grow = reduce ? 1 : clamp((now - shownAt - 350) / 2200);
    for (const r of routes) drawRoute(c, now, r, lat, lon, grow, 1);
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

  function drawRoute(c, now, r, lat, lon, grow, strength) {
    trace(c, dense(r), lat, lon, grow, true);
    c.setLineDash([]); c.strokeStyle = `rgba(255,186,73,${0.28 * strength})`; c.lineWidth = 7; c.stroke();
    c.strokeStyle = `rgba(255,196,94,${0.35 + 0.65 * strength})`; c.lineWidth = 2.2; c.stroke();
    if (!reduce && strength > 0.7) { flowing = true; c.setLineDash([1, 17]); c.lineDashOffset = -now / 38; c.strokeStyle = '#fff6dd'; c.lineWidth = 4.2; c.stroke(); c.setLineDash([]); }
  }
  // la vue d'ensemble : tous les axes (ou toutes les batailles), numérotés comme dans la liste, et qu'on peut toucher
  let badges = [];
  function drawOverview(c, now, lat, lon) {
    const list = D[tab], grow = reduce ? 1 : clamp((now - shownAt - 200) / 1800);
    if (tab === 'axes') list.forEach((s, i) => { if (i !== hoverStep) for (const r of s.routes) drawRoute(c, now, r, lat, lon, grow, hoverStep < 0 ? 0.8 : 0.25); });
    if (tab === 'axes' && hoverStep >= 0) for (const r of list[hoverStep].routes) drawRoute(c, now, r, lat, lon, 1, 1);
    const taken = [];
    list.forEach((s, i) => {
      let at = null;
      if (tab === 'batailles') at = project(s.lieu[0], s.lieu[1], lat, lon);
      else for (const f of [0.5, 0.3, 0.7, 0.15, 0.85]) { // un endroit de la route qui n'a pas déjà un numéro
        const pts = dense(s.routes[0]), p = pts[Math.floor((pts.length - 1) * f)], q = project(p[0], p[1], lat, lon);
        if (q[2] > 0.15 && !badges.some((b) => Math.hypot(b.x - q[0], b.y - q[1]) < 34)) { at = q; break; }
      }
      if (!at || at[2] <= 0.1) return;
      let [x, y] = at;
      while (badges.some((b) => Math.hypot(b.x - x, b.y - y) < 27)) y += 28;
      if (hidden(x, y)) return;
      badges.push({ x, y, i });
    });
    c.save(); c.textBaseline = 'middle';
    for (const { x, y, i } of badges) {
      const on = i === hoverStep;
      c.beginPath(); c.arc(x, y, on ? 14 : 12, 0, 6.2832); c.fillStyle = on ? '#fff6dd' : '#ffc45e'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#0a0d16'; c.stroke();
      c.fillStyle = '#0a0d16'; c.textAlign = 'center'; c.font = '700 12.5px Inter, system-ui, sans-serif'; c.fillText(String(i + 1), x, y + 0.5);
      c.textAlign = 'left';
      if (!phone() || on) { c.font = `600 ${on ? 14 : 12.5}px Inter, system-ui, sans-serif`; label(c, taken, list[i].titre, x + 8, y); }
    }
    c.restore();
  }
  const badgeAt = (cx, cy, far) => {
    const box = stage.getBoundingClientRect(), x = cx - box.left, y = cy - box.top;
    let best = -1, d = far;
    for (const b of badges) { const h = Math.hypot(b.x - x, b.y - y); if (h < d) { d = h; best = b.i; } }
    return best;
  };

  /* ---------- les feuilles : le monde entier, puis la zone visible en détail ---------- */
  const PPD0 = Math.min(phone() ? 2048 : 4096, maxTex) / 360; // finesse de la feuille du monde, en points par degré
  const MONDE = { pret: false, job: null };
  const DET = { cur: null, prev: null, on: false, moved: 0, busy: 0, job: 0, done: 0, quickAt: 0 };
  const ERA = { tex: null, id: '', want: '', a: 0, job: 0 };
  const lier = (nom, tex) => { gl.activeTexture(gl.TEXTURE0 + UNITE[nom]); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE0); };
  // ce qu'on dessine à une échelle donnée (kilomètres pour un point) : de loin, seulement les grands fleuves
  const details = (kmpp) => ({ fleuves: kmpp > 12 ? 2 : kmpp > 5 ? 3 : kmpp > 1.5 ? 4 : 6, canaux: kmpp < 2.5 });
  const feuilleMonde = (plus) => { const b = geom().base, w = Math.round(PPD0 * 360); return RELIEF.feuille({ bbox: [-180, -90, 180, 90], W: w, H: w / 2, px: PPD0 / (b * RAD), ...details(6371 / b), ...plus }); };
  function peindreMonde() {
    MONDE.job = MONDE.job || feuilleMonde().then((f) => {
      if (!f) { MONDE.job = null; return; }
      texture('monde', f.traits, { boucle: true }); texture('terresM', f.terres, { gris: true, boucle: true }); MONDE.pret = true; kick();
    });
  }
  // la partie utile de la Terre à l'écran : [ouest, sud, est, nord]. Tout près du bord du globe et derrière les pôles, la Terre
  // est vue de biais : la feuille du monde y suffit
  function visibleBox(at) {
    const g = geom(), r = g.base * at.z, so = Math.sin(at.lat * RAD), co = Math.cos(at.lat * RAD), pn = $('.gpanel');
    const g0 = phone() || folded || explore ? 0 : pn.offsetLeft + pn.offsetWidth - 40; // rien à peindre derrière le panneau
    let w = 0, e = 0, s = 90, n = -90;
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
      let x = (g0 + (i / 20) * (W - g0) - g.cx) / r, y = (g.cy - (j / 20) * H) / r;
      const d = Math.hypot(x, y); if (d > 0.95) { x *= 0.95 / d; y *= 0.95 / d; }
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const la = Math.asin(clamp(z * so + y * co, -1, 1)) / RAD, lo = Math.atan2(x, z * co - y * so) / RAD;
      w = Math.min(w, lo); e = Math.max(e, lo); s = Math.min(s, la); n = Math.max(n, la);
    }
    return [at.lon + Math.max(w, -90), Math.max(s, -86), at.lon + Math.min(e, 90), Math.min(n, 86)];
  }
  // la grille d'une feuille : une finesse prise parmi des paliers fixes, des bords calés tous les 64 points. Deux feuilles
  // peintes l'une après l'autre ont exactement les mêmes points : on passe de l'une à l'autre sans que rien ne bouge
  function grille(vis, lat, ppd, marge) {
    const max = Math.min(phone() ? 2048 : 4096, maxTex), proche = clamp(0, vis[1], vis[3]) * 0.4 + lat * 0.6, cale = (v, k, f) => f((v * k) / 64) * 64;
    const serre = 2 ** (Math.ceil(4 * Math.log2(Math.max(0.2, Math.cos(proche * RAD)))) / 4); // un degré de longitude est plus court loin de l'équateur
    for (let n = Math.ceil(4 * Math.log2(ppd / 1.03)); ; n--) for (const m of [marge, 0.09, 0.04]) {
      const ky = 2 ** (n / 4), kx = ky * serre, mx = (vis[2] - vis[0]) * m, my = (vis[3] - vis[1]) * m;
      const i0 = cale(vis[0] - mx, kx, Math.floor), i1 = cale(vis[2] + mx, kx, Math.ceil), j0 = cale(vis[1] - my, ky, Math.floor), j1 = cale(vis[3] + my, ky, Math.ceil);
      if (i1 - i0 <= max && j1 - j0 <= max) return { deg: [i0 / kx, j0 / ky, i1 / kx, j1 / ky], W: i1 - i0, H: j1 - j0, ppd: ky, n };
    }
  }
  const covers = (b, v) => {
    const shift = Math.round((b[0] + b[2] - v[0] - v[2]) / 720) * 360;
    return v[1] >= b[1] && v[3] <= b[3] && v[0] + shift >= b[0] && v[2] + shift <= b[2];
  };
  let placesAt = 0, placesLater = 0;
  // une bataille ne garde que les fleuves qui ont compté
  const bataille = (z) => (scene?.b && !scene.b.img && z <= scene.max ? scene.b : null);
  const cleFeuille = (z = view.z) => paintId(z) + (bataille(z) ? '|' + scene.id : '');
  // la feuille suit la vue, même pendant un mouvement, ou attend déjà à l'arrivée d'un vol
  function follow(now) {
    const moving = !!flight || pointers.size > 0 || now - DET.moved < 130;
    if (!moving) { if (now - placesAt > 240) { placesAt = now; updatePlaces(); } else { clearTimeout(placesLater); placesLater = setTimeout(kick, 260); } }
    const at = flight ? { lat: flight.from.lat + flight.dlat, lon: flight.from.lon + flight.dlon, z: flight.z } : view;
    if (!gl || !(at.z > 1.1 || figured())) return; // la photo suffit
    peindreMonde();
    const vis = visibleBox(at), ppd = geom().base * at.z * RAD * DPR; // un point de la carte pour un point de l'écran
    suivreRelief(now, at, vis, ppd);
    DET.on = R * RAD * DPR > PPD0 * 1.12; // sinon la feuille du monde est déjà assez fine
    if (ppd <= PPD0 * 1.12) return;
    const cle = cleFeuille(at.z), c = DET.cur, q = c ? c.ppd / ppd : 0, main = moving && !flight;
    if (c && c.cle === cle && covers(c.deg, vis) && (main ? q > 0.62 && q < 2.4 : q > 0.88 && q < 1.35)) return;
    if ((DET.busy && now - DET.busy < 1500) || (main && now - DET.quickAt < 120)) return;
    const G = grille(vis, at.lat, ppd, main ? 0.2 : 0.12);
    if (c && c.cle === cle && c.n === G.n && covers(c.deg, vis)) return; // on ne ferait pas mieux
    paintDet(now, G, cle, at.z);
  }
  function paintDet(now, G, cle, z) {
    const job = ++DET.job, b = bataille(z), kmpp = (6371 * RAD * DPR) / G.ppd;
    DET.busy = DET.quickAt = now;
    RELIEF.feuille({ bbox: G.deg, W: G.W, H: G.H, px: DPR, ...details(kmpp), ...(b ? { fleuves: 0, cles: (b.fleuves || []).map(([k]) => k) } : {}), ...(paintId(z) ? paintEra(paintId(z)) : {}) }).then((f) => {
      DET.busy = 0;
      // dépassée : une feuille plus récente est déjà à l'écran, ou l'on n'est plus à la même époque
      if (!f || job < DET.done || cle !== cleFeuille(flight ? flight.z : view.z)) return;
      DET.done = job;
      const vieille = DET.prev, c = DET.cur;
      DET.prev = c;
      if (c) { lier('avant', c.tex); lier('terresA', c.sol); }
      DET.cur = { ...G, cle, a: 0, tex: texture('zone', f.traits, { tex: vieille?.tex }), sol: texture('terresZ', f.terres, { tex: vieille?.sol, gris: true }) };
      kick();
    });
  }

  /* ---------- le relief de près : des tuiles d'altitude, rangées comme un carrelage dans une seule image ---------- */
  // quand on avance, seules les tuiles nouvelles sont posées : les autres ne changent pas d'un point
  const [CX_T, CY_T] = phone() ? [8, 8] : [16, 8];
  const FIN = { cur: null, prev: null, job: 0, attend: '', rate: 0 };
  const finesse = (lat, ppd) => Math.log2((ppd * Math.cos(lat * RAD)) / (2.4 * (256 / 360))); // le niveau de tuiles qui convient
  const modulo = (v, n) => ((v % n) + n) % n;
  const mercY = (lat) => (1 - Math.asinh(Math.tan(clamp(lat, -85, 85) * RAD)) / Math.PI) / 2;
  function suivreRelief(now, at, vis, ppd) {
    const ideal = finesse(at.lat, ppd), c = FIN.cur;
    if (ideal < 4.5 || now - FIN.rate < 6000) return; // de loin, les altitudes du monde suffisent ; hors ligne aussi
    let z = clamp(c && Math.abs(ideal - c.z) < 0.8 ? c.z : Math.round(ideal), 5, 12), k;
    for (; ; z--) {
      const n = 2 ** z, m = 0.35, x = (lo) => ((lo + 180) / 360) * n;
      k = { z, x0: Math.floor(x(vis[0]) - m), x1: Math.floor(x(vis[2]) + m), y0: Math.max(0, Math.floor(mercY(vis[3]) * n - m)), y1: Math.min(n - 1, Math.floor(mercY(vis[1]) * n + m)) };
      if (k.x1 - k.x0 < CX_T && k.y1 - k.y0 < CY_T) break;
    }
    const tour = c && c.z === z ? Math.round((c.x0 + c.x1 - k.x0 - k.x1) / 2 / 2 ** z) * 2 ** z : 0; k.x0 += tour; k.x1 += tour;
    if (c && c.z === z && k.x0 >= c.x0 && k.x1 <= c.x1 && k.y0 >= c.y0 && k.y1 <= c.y1) { FIN.attend = ''; FIN.job++; return; }
    const cle = Object.values(k).join(); if (FIN.attend === cle) return;
    FIN.attend = cle; const job = ++FIN.job, liste = [];
    for (let y = k.y0; y <= k.y1; y++) for (let x = k.x0; x <= k.x1; x++) liste.push({ x, y, p: RELIEF.tuile(z, modulo(x, 2 ** z), y) });
    Promise.all(liste.map((l) => l.p)).then((alts) => {
      if (job !== FIN.job) return;
      FIN.attend = '';
      if (alts.some((a) => !a)) { FIN.rate = performance.now(); return; }
      carreler(k, liste, alts);
    });
  }
  function carreler(k, liste, alts) {
    let c = FIN.cur;
    if (!c || c.z !== k.z || k.x0 > c.x1 || k.x1 < c.x0 || k.y0 > c.y1 || k.y1 < c.y0) { // autre finesse ou autre région : une image à part, puis un fondu
      const libre = FIN.prev || { tex: gl.createTexture(), neuve: true };
      FIN.prev = c; if (c) lier('finesA', c.tex);
      c = FIN.cur = { tex: libre.tex, posees: new Map(), a: 0 }; lier('fines', c.tex); gl.activeTexture(gl.TEXTURE0 + UNITE.fines);
      if (libre.neuve) {
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, CX_T * 256, CY_T * 256);
        for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, q, v);
      }
    }
    gl.activeTexture(gl.TEXTURE0 + UNITE.fines); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    liste.forEach(({ x, y }, i) => {
      const a = modulo(x, CX_T), b = modulo(y, CY_T), place = b * CX_T + a, nom = x + '/' + y;
      if (c.posees.get(place) === nom) return;
      c.posees.set(place, nom); gl.texSubImage2D(gl.TEXTURE_2D, 0, a * 256, b * 256, 256, 256, gl.RED, gl.HALF_FLOAT, alts[i]);
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.activeTexture(gl.TEXTURE0);
    Object.assign(c, k); texV++; kick();
  }
  // où sont ces tuiles par rapport au centre de la vue, en points de tuile
  function placeFine(c, lat, lon) {
    if (!c) return { cadre: [0, 0, 0, 0], place: [0, 0], ech: 0 };
    const n = 2 ** c.z * 256, y = mercY(lat) * n; let x = ((lon + 180) / 360) * n; x += Math.round((((c.x0 + c.x1 + 1) / 2) * 256 - x) / n) * n;
    return { cadre: [c.x0 * 256 - x, c.y0 * 256 - y, (c.x1 + 1) * 256 - x, (c.y1 + 1) * 256 - y], place: [modulo(x, CX_T * 256), modulo(y, CY_T * 256)], ech: n / (2 * Math.PI) };
  }

  /* ---------- les noms de la géographie, l'échelle ---------- */
  // un nom ou un point n'apparaît ni ne disparaît jamais d'un coup : un court fondu, et celui qui est déjà là garde sa place
  // tant qu'il ne gêne pas vraiment. Sinon, dès qu'on déplace la carte, ils clignotent
  const LIEUX = new Map(), POINTS = new Map(), TITRES = new Map(), larges = new Map();
  let pasFondu = 1, apparait = false;
  function fondre(vus, choisis, dessine) {
    for (const [cle, o] of choisis) { const v = vus.get(cle); if (v) Object.assign(v, o, { la: true }); else vus.set(cle, { ...o, a: 0, la: true }); }
    for (const [cle, v] of vus) {
      if (!choisis.has(cle)) v.la = false;
      const but = v.la ? 1 : 0;
      if (v.a !== but) { v.a = v.la ? Math.min(1, v.a + pasFondu) : Math.max(0, v.a - pasFondu); apparait = true; }
      if (v.a > 0) dessine(v, v.a * v.a * (3 - 2 * v.a)); else if (!v.la) vus.delete(cle);
    }
  }
  const largeur = (c, texte) => { const k = c.font + texte; let w = larges.get(k); if (w === undefined) larges.set(k, (w = c.measureText(texte).width)); return w; };
  document.fonts?.addEventListener?.('loadingdone', () => larges.clear());
  let named = []; // places prises par les noms de la géographie
  function drawNames(c, lat, lon, montre) {
    named = [];
    const geo = RELIEF.geo, kmpp = 6371 / R, era = paintId(), ph = phone(), cand = [];
    const put = (rang, name, la, lo, font, color, dot) => {
      const [x, y, z] = project(la, lo, lat, lon);
      if (z <= 0.15 || x < 0 || x > W || y < 0 || y > H || hidden(x, y)) return;
      const cle = `${name}|${la}`, vu = !!LIEUX.get(cle)?.la;
      cand.push({ cle, vu, rang: vu ? rang - 0.5 : rang, name, lieu: [la, lo], font, color, dot, x, y });
    };
    if (montre && geo && view.z >= 1.6 && baseA >= 0.5) {
      const serif = (px) => `italic 400 ${px}px "Source Serif 4", Georgia, serif`, sans = (g, px) => `${g} ${px}px Inter, system-ui, sans-serif`;
      if (kmpp < 2.5) { const done = new Set(); for (const { nom, p } of geo.canaux) { if (nom && !done.has(nom)) { done.add(nom); const k = p.length >> 2 << 1; put(0, nom, p[k + 1], p[k], sans(600, ph ? 11.5 : 12.5), '#d9efff'); } } }
      // les noms de pays sont ceux d'aujourd'hui : jamais sur un événement d'avant 1992 (pas de « République populaire de Chine » en 1934)
      const ancien = C.sel >= 0 && D.events[C.sel].y < 1992;
      if (!ancien && (!era || kmpp < 3)) { const max = kmpp > 6 ? 2 : kmpp > 3 ? 3 : kmpp > 2 ? 4 : 6; if (kmpp > 0.6) for (const [name, a, b, rank] of geo.pays) { if (rank > max) break; put(10 + rank, name.toUpperCase(), a, b, sans(700, ph ? 11 : 12.5), 'rgba(244,236,212,.8)'); } }
      const cities = kmpp > 6 ? -1 : kmpp > 3 ? 1 : kmpp > 1.6 ? 2 : kmpp > 0.8 ? 4 : kmpp > 0.35 ? 5 : 6;
      if (!era || kmpp < 1.6) for (const [name, a, b, rank] of geo.villes) { if (rank > cities) break; put(30 + rank, name, a, b, sans(500, ph ? 11 : 12), '#efe6c8', true); }
      const seas = kmpp > 6 ? 1 : kmpp > 3 ? 3 : kmpp > 1.5 ? 5 : 9, land = kmpp > 6 ? 1 : kmpp > 3 ? 2 : kmpp > 1.5 ? 3 : 6;
      for (const [name, a, b, rank] of geo.mers) if (rank <= seas) put(50 + rank, name, a, b, serif(ph ? 12 : 13.5), '#a9cdf0');
      for (const [name, a, b, rank] of geo.reliefs) if (rank <= land) put(70 + rank, name, a, b, serif(ph ? 11.5 : 12.5), '#d3c69c');
    }
    cand.sort((p, q) => p.rang - q.rang);
    const choisis = new Map();
    c.save(); c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const n of cand) {
      if (choisis.size > (ph ? 40 : 90)) break;
      if (choisis.has(n.cle)) continue;
      c.font = n.font;
      const w = largeur(c, n.name), tx = n.dot ? n.x + 7 : n.x - w / 2, dy = n.vu ? 11 : 15, dx = n.vu ? 0 : 7;
      if (named.some((t) => Math.abs(t[1] - n.y) < dy && tx < t[0] + t[2] + dx && tx + w + dx > t[0])) continue;
      named.push([tx, n.y, w]); choisis.set(n.cle, n);
    }
    fondre(LIEUX, choisis, (n, a) => {
      const [x, y, z] = project(n.lieu[0], n.lieu[1], lat, lon);
      if (z <= 0.02) return;
      c.globalAlpha = a * clamp((z - 0.02) * 6); c.font = n.font;
      const tx = n.dot ? x + 7 : x - largeur(c, n.name) / 2;
      if (n.dot) { c.beginPath(); c.arc(x, y, 2.7, 0, 6.2832); c.fillStyle = '#f3ead0'; c.fill(); }
      c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,18,.78)'; c.strokeText(n.name, tx, y); c.fillStyle = n.color; c.fillText(n.name, tx, y);
    });
    c.restore();
  }
  function drawScale(c) {
    if (view.z < 1.7) return;
    const kmpp = 6371 / R, nice = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].filter((v) => v <= 120 * kmpp).pop() || 1, len = nice / kmpp;
    const pn = $('.gpanel'), fr = $('.gfrise'), fh = fr.hidden ? 0 : fr.offsetHeight + 8;
    const x = phone() || explore || folded ? 12 : pn.offsetLeft + pn.offsetWidth + 16;
    const y = H - fh - (phone() && !explore ? (folded ? 56 : pn.offsetHeight) + 62 : 30); // sur téléphone, au-dessus des boutons de zoom
    c.save(); c.lineWidth = 2; c.strokeStyle = '#f3ead0'; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y); c.lineTo(x + len, y); c.lineTo(x + len, y - 6); c.stroke();
    c.font = '600 11.5px Inter, system-ui, sans-serif'; c.textBaseline = 'bottom'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,18,.8)';
    c.strokeText(`${nice} km`, x + 5, y - 3); c.fillStyle = '#f3ead0'; c.fillText(`${nice} km`, x + 5, y - 3); c.restore();
  }

  /* ---------- les époques : la carte du monde par camps, et les boutons d'un lieu ---------- */
  const EPOQUES = D.epoques || [];
  const epoque = () => EPOQUES.find((p) => p.id === C.era) || null;
  // les surfaces (qui tient quoi) : celles de l'époque choisie, sinon celles de l'année de l'événement ouvert ;
  // pas sur la carte d'un passage, et seulement vues de loin (échelle de 500 km et plus) : de près, le relief
  // et la légende de l'événement
  let evEra = '';
  const wide = (z = view.z) => (6371 / (geom().base * z)) * 120 >= 500;
  const paintId = (z) => (wide(z) ? C.era || (local || tab !== 'chrono' ? '' : evEra) : '');
  function paintEra(id = paintId()) {
    const p = EPOQUES.find((q) => q.id === id); if (!p) return {};
    p.map = p.map || new Map(p.camps.flatMap((c) => c.pays.map((n) => [n, c.couleur])));
    return { front: p.fond, camps: (n) => p.map.get(n), zones: (p.zones || []).map(([i, pts]) => [p.camps[i].couleur, pts]) };
  }
  function paintWorld() {
    const id = paintId();
    if (!id || ERA.id === id || ERA.want === id) return;
    const job = ++ERA.job; ERA.want = id;
    feuilleMonde(paintEra()).then((f) => { if (job === ERA.job && f) { ERA.tex = texture('camps', f.traits, { tex: ERA.tex, boucle: true }); ERA.id = id; kick(); } });
  }
  function eraLegend() {
    const p = C.sel >= 0 ? null : epoque();
    if (!p) { if (legend.classList.contains('epoque')) legend.hidden = true; return; }
    legend.hidden = false; legend.className = 'glegend epoque'; delete legend.dataset.lieu;
    legend.innerHTML = `<b>${esc(p.court)} : ${esc(p.titre)}</b><small>${esc(p.resume)}</small>${p.camps.map((c) => `<i style="--c:${esc(c.couleur)}">${esc(c.nom)}</i>`).join('')}<p class="gkey"><span class="r">Offensive</span><span class="zb">Riposte</span><span class="o">Flux ou aide</span><span class="x">Combat</span></p><div class="gepb"><button type="button" data-era="monde">Voir le monde</button><button type="button" data-era="">Revenir à aujourd'hui</button></div>`;
  }
  function setEra(id) {
    if (tab !== 'chrono') {
      const keep = { ...view };
      if (explore) setExplore(false);
      history.replaceState(null, '', '#chronologie'); build('chrono', keep);
    }
    stopPlay(); if (C.sel >= 0) select(-1);
    C.era = id; C.hover = -1; sceneAt = performance.now(); placesKey = null;
    for (const b of $('.gper').children) b.setAttribute('aria-pressed', String(b.dataset.era === id));
    paintWorld(); filterList(); listBox.scrollTop = 0; eraLegend(); placesAt = 0; kick();
  }
  const placesBox = $('.gepoques');
  let placesKey = '';
  // en zoomant sur un lieu : les époques qui l'ont marqué, d'après les événements situés tout près
  function updatePlaces() {
    const kmpp = 6371 / (geom().base * view.z), near = kmpp * geom().sw * 2.2 <= 2700; // on voit moins de 2 700 km de large
    legend.classList.toggle('near', near);
    const show = tab !== 'batailles' && near && !(tab === 'chrono' && (C.sel >= 0 || C.pays)) && !(phone() && active >= 0);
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
    const near = e.target.closest('[data-close]');
    if (near) {
      const x = extentOf(D.events[Number(near.dataset.close)]), g = geom(), half = Math.max(0.06, x.theta * 1.5);
      flyTo(x.lat, x.lon, clamp(Math.min(g.sw, g.sh) * 0.45 / (g.base * Math.sin(half * RAD)), 1.5, 2500)); return;
    }
    const o = e.target.closest('[data-open]');
    if (o) { const keep = { ...view }; select(Number(o.dataset.open)); flight = null; Object.assign(view, keep); kick(); return; } // la fiche s'ouvre sans bouger la carte
    const b = e.target.closest('[data-era]'); if (!b) return;
    if (b.dataset.era === 'monde') { if (C.sel >= 0) select(-1); flyTo(view.lat, view.lon, 1); } else setEra('');
  });

  /* ---------- tourner et zoomer à la main (souris, pavé tactile, doigts) ---------- */
  let settle = 0;
  const grab = () => { flight = null; held = true; stopPlay(); DET.moved = performance.now(); clearTimeout(settle); settle = setTimeout(kick, 220); };
  function zoomBy(k) { grab(); view.z = clamp(view.z * k, 0.7, 2500); kick(); }
  function panBy(dx, dy) { grab(); const r = geom().base * view.z; view.lon -= (dx / r) / RAD / Math.max(0.3, Math.cos(view.lat * RAD)); view.lat = clamp(view.lat + (dy / r) / RAD, -85, 85); kick(); }
  // zoomer vers le point visé : ce qui est sous le curseur reste sous le curseur
  function zoomAt(k, cx, cy) {
    const box = stage.getBoundingClientRect(), g = geom(), before = view.z;
    zoomBy(k);
    const real = view.z / before;
    if (view.z > 1.4 && cx != null) panBy(-(cx - box.left - g.cx) * (real - 1), -(cy - box.top - g.cy) * (real - 1));
  }
  const pointers = new Map();
  const free = (e) => !e.target.closest('.gtools, .gpanel, .gfrise, .gepoques, .glegend, a, button');
  let down = null;
  wrap.addEventListener('pointerdown', (e) => {
    if (!free(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    down = pointers.size === 1 ? [e.clientX, e.clientY] : null;
    if (e.pointerType === 'mouse') { e.preventDefault(); wrap.classList.add('grabbing'); }
  });
  // jusqu'où un point répond : la main de la souris et le clic doivent dire la même chose
  const portee = (e) => (e.pointerType === 'mouse' ? (view.z < 2.5 ? 12 : 16) : view.z < 2.5 ? 15 : 26); // vu de loin, à côté du point c'est le pays
  wrap.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || pointers.size) return;
    const on = free(e);
    if (tab === 'chrono') C.hover = on ? hit(e.clientX, e.clientY, portee(e)) : -1;
    else if (active < 0 && on) hoverStep = badgeAt(e.clientX, e.clientY, 20);
    wrap.style.cursor = on && (tab === 'chrono' ? C.hover >= 0 : hoverStep >= 0 && active < 0) ? 'pointer' : '';
    kick();
  });
  wrap.addEventListener('dblclick', (e) => { if (free(e)) zoomAt(1.8, e.clientX, e.clientY); });
  addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (pointers.size === 1) {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) return; // un simple clic ne déplace rien
      down = null;
      panBy(dx, dy);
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
    if (down && pointers.has(e.pointerId) && !scene?.zoomId) {
      const far = portee(e);
      if (tab === 'chrono') { const i = hit(e.clientX, e.clientY, far); if (i >= 0) select(i); else if (C.sel < 0 && view.z < 12) toucherPays(e.clientX, e.clientY); }
      else if (active < 0) { const i = badgeAt(e.clientX, e.clientY, far + 4); if (i >= 0) open(i); }
    }
    down = null; lift(e);
  });
  addEventListener('pointercancel', lift);
  // deux doigts sur le globe : il suit dans tous les sens ; pincer (ou Ctrl + molette) zoome.
  // Sur le panneau et les légendes, deux doigts font défiler leur contenu, comme d'habitude.
  wrap.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.012), e.clientX, e.clientY); return; }
    if (e.target.closest('.gpanel, .gepoques, .glegend')) return;
    e.preventDefault();
    const k = e.deltaMode === 1 ? 16 : 1;
    panBy(-e.deltaX * k, -e.deltaY * k);
  }, { passive: false });
  wrap.addEventListener('gesturestart', (e) => e.preventDefault()); // Safari : le pincement zoome le globe, pas la page
  let pinch = 1;
  wrap.addEventListener('gesturechange', (e) => { e.preventDefault(); if (!pointers.size) zoomAt(e.scale / pinch, e.clientX, e.clientY); pinch = e.scale; });
  wrap.addEventListener('gestureend', () => { pinch = 1; });
  function setExplore(on) {
    explore = on; wrap.classList.toggle('explore', on); document.documentElement.classList.toggle('glock', on);
    explorer.textContent = on ? 'Fermer' : 'Plein écran';
    layout();
    if (tab === 'chrono' && C.sel >= 0) select(C.sel);
  }
  explorer.addEventListener('click', () => setExplore(!explore));
  $('.gtools').addEventListener('click', (e) => { const b = e.target.closest('[data-zm]'); if (b) zoomBy(+b.dataset.zm); });
  addEventListener('keydown', (e) => {
    if (!e.target.closest?.('input, select') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && (tab === 'chrono' || active >= 0)) { e.preventDefault(); stopPlay(); step(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (e.key !== 'Escape') return;
    if (tab === 'chrono' && C.sel >= 0) { select(-1); if (C.pays) allerPays(); else flyTo(view.lat, view.lon, 1); }
    else if (C.pays && tab === 'chrono') { quitterPays(); flyTo(view.lat, view.lon, 1); } else if (tab !== 'chrono' && active >= 0) open(-1); else if (explore) setExplore(false);
  });

  /* ---------- les flèches datées (événements et zooms) : numérotées comme dans la liste ---------- */
  const TYPE = { r: '#ff6a58', b: '#7db4ff', o: '#ffc45e' };
  const unwrap = (pts) => pts.reduce((out, [la, lo]) => { if (out.length) lo += Math.round((out[out.length - 1][1] - lo) / 360) * 360; out.push([la, lo]); return out; }, []);
  const curves = new Map();
  const curve = (pts) => curves.get(pts) || (curves.set(pts, smooth(unwrap(pts))), curves.get(pts));
  function arrow(c, pts, type, lat, lon, grow, k, now) {
    const [prev, last] = trace(c, curve(pts), lat, lon, grow, true);
    if (!last) return;
    k *= lerp(1, 0.62, clamp((view.z - 5) / 2)); // de près, la flèche s'affine pour laisser voir la carte
    c.lineWidth = 7.5 * k; c.strokeStyle = 'rgba(6,10,18,.65)'; c.stroke(); c.lineWidth = 3.8 * k; c.strokeStyle = TYPE[type]; c.stroke();
    if (!reduce && now) { flowing = true; c.setLineDash([2, 16]); c.lineDashOffset = -now / 42; c.lineWidth = 3.8 * k; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke(); c.setLineDash([]); }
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
  const arrowList = (fl) => (fl?.length ? `<ol class="garrows">${fl.map(([t, d, k, , m]) => `<li class="${k}"><div><b>${esc(d)}</b><span>${esc(t)}</span>${m ? `<em>${esc(m)}</em>` : ''}</div></li>`).join('')}</ol>` : '');

  /* ---------- la chronologie : tous les événements, filtres, fiche et frise ---------- */
  const panel = $('.gpanel'), card = $('.gcard'), listEl = $('.glist'), listBox = $('.gliste'), frise = $('.gfrise'), bar = $('.gbar'), ticks = $('.gticks'), cursor = $('.gcur'), play = $('.gplay');
  const C = { era: '', chap: '', arrows: false, q: '', sel: -1, hover: -1, list: [], play: 0, x: new Map(), pays: null };
  const RANK = D.events.map((e) => (e.z || e.b ? 3 : e.fl ? 2 : 1));
  let shown = []; // les points réellement à l'écran
  const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const when = (e) => e.y + Math.max(0, MOIS.findIndex((m) => e.d.includes(m))) / 12;
  const SCALE = [[1670, 0], [1850, 0.05], [1914, 0.22], [1946, 0.57], [1992, 0.87], [2027, 1]];
  const scaleAll = (y) => { for (let i = 1; i < SCALE.length; i++) if (y <= SCALE[i][0]) { const [a, p] = SCALE[i - 1], [b, q] = SCALE[i]; return lerp(p, q, clamp((y - a) / (b - a))); } return 1; };
  function filterList() {
    const q = plain(C.q);
    const ep = epoque();
    C.list = D.events.map((e, i) => i).filter((i) => { const e = D.events[i]; return (!ep || (e.y <= ep.fin && (e.fin || e.y) >= ep.debut)) && (!C.chap || e.c === C.chap) && (!C.arrows || e.fl) && (!C.pays || C.pays.ids.has(i)) && (!q || plain(`${e.t} ${e.x} ${e.d}`).includes(q)); });
    let part = '';
    listEl.innerHTML = C.list.map((i) => {
      const e = D.events[i], p = e.y < 1914 ? 'Avant 1914' : e.y < 1945 ? '1914 à 1945' : e.y < 1991 ? '1945 à 1991' : 'Depuis 1991';
      const head = p === part ? '' : `<li class="gpart">${(part = p)}</li>`;
      return `${head}<li><button type="button" data-ev="${i}"${e.fl ? ' class="fl"' : ''}><b>${e.y}</b><span>${esc(e.t)}</span></button></li>`;
    }).join('') || '<li class="gvide">Aucun événement avec ces filtres.</li>';
    const ys = C.list.map((i) => when(D.events[i])), lo = Math.min(...ys), hi = Math.max(...ys);
    const at = !C.era && !C.chap && !C.q ? scaleAll : (y) => (hi > lo ? (y - lo) / (hi - lo) : 0.5);
    C.x = new Map(C.list.map((i) => [i, 0.01 + 0.98 * at(when(D.events[i]))]));
    const marks = at === scaleAll ? [1850, 1914, 1945, 1991] : C.list.length ? [...new Set([Math.floor(lo), Math.floor((lo + hi) / 2), Math.floor(hi)])] : [];
    ticks.innerHTML = C.list.map((i) => `<i style="left:${(C.x.get(i) * 100).toFixed(2)}%"></i>`).join('') + marks.map((y) => `<em style="left:${(clamp(0.01 + 0.98 * at(y), 0.03, 0.97) * 100).toFixed(1)}%">${y}</em>`).join('');
    if (C.sel >= 0 && !C.list.includes(C.sel)) select(-1); else markCurrent();
    if (C.pays) montrerPays();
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
  // cadrer un événement en entier : tous ses figurés dans la place que laissent le panneau, la légende et la
  // frise, ni trop loin ni trop près
  function fit(e) {
    const arrows = (e.fl || []).flatMap((a) => a[3]);
    const zone = e.z && D.zooms[e.z];
    let place = false, pts = [e.p, ...arrows], least = arrows.length ? 0.1 : 7; // demi-hauteur minimale, en degrés
    if (zone) {
      const [w, s, x, n] = zone.bbox, mx = (x - w) / 2, my = (n - s) / 2;
      const inside = pts.every(([la, lo]) => la >= s - my * 0.3 && la <= n + my * 0.3 && lo >= w - mx * 0.3 && lo <= x + mx * 0.3); // sinon on cadre les flèches
      if (inside || /canal|détroit/i.test(e.t)) { place = true; pts = [[s, w], [s, x], [n, w], [n, x]]; least = 0; }
    }
    let X = 0, Y = 0, Z = 0;
    for (const [la, lo] of pts) { X += Math.cos(la * RAD) * Math.cos(lo * RAD); Y += Math.cos(la * RAD) * Math.sin(lo * RAD); Z += Math.sin(la * RAD); }
    const lat = Math.atan2(Z, Math.hypot(X, Y)) / RAD, lon = Math.atan2(Y, X) / RAD;
    const theta = Math.max(...pts.map(([la, lo]) => angle({ lat, lon }, { lat: la, lon: lo })));
    if (theta > 70) return { lat, lon, theta, z: 1, place };
    // un fait sans flèche mais avec des villes nommées autour : on cadre sur elles
    if (!arrows.length && !place && e.n) {
      const far = Math.max(0, ...e.n.map(([, la, lo]) => angle({ lat, lon }, { lat: la, lon: lo })));
      if (far) least = clamp(far * 1.35, 1.6, 7);
    }
    return { ...cadre(pts, lat, lon, least, 0.4, C.sel >= 0), theta, place };
  }
  // le centre et le zoom qui font tenir ces points dans la place libre ; marge : part de cette place de chaque côté
  function cadre(pts, lat, lon, least, marge, avecLegende) {
    // l'emprise vue de face, en rayons de globe (x vers la droite, y vers le haut)
    const o = lat * RAD, xs = [], ys = [];
    for (const [la, lo] of pts) {
      const a = la * RAD, d = (lo - lon) * RAD;
      xs.push(Math.cos(a) * Math.sin(d));
      ys.push(Math.cos(o) * Math.sin(a) - Math.sin(o) * Math.cos(a) * Math.cos(d));
    }
    const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
    const floor = Math.sin(least * RAD), hx = Math.max(1e-4, (Math.max(...xs) - Math.min(...xs)) / 2, floor), hy = Math.max(1e-4, (Math.max(...ys) - Math.min(...ys)) / 2, floor);
    // la place libre à l'écran ; la légende de l'événement (vue de près) en prend une partie
    const g = geom(), pn = $('.gpanel'), fr = $('.gfrise'), low = fr.hidden ? 0 : fr.offsetHeight + 24, h = H - barre;
    const frame = (legende) => {
      let l = 0, r = W, t = barre, b = H - low;
      if (!explore && phone()) { b = H - (folded ? 56 : pn.offsetHeight) - low; if (legende) t = barre + (C.sel >= 0 ? 72 : h * 0.22); if (b - t < 120) t = barre; }
      else if (!explore) { l = folded ? 0 : pn.offsetLeft + pn.offsetWidth + 8; if (legende && W - l > 640) r = W - 306; }
      const R = Math.min((r - l) * marge / hx, Math.max(60, b - t) * marge / hy);
      return { R, x: (l + r) / 2, y: (t + b) / 2 };
    };
    let f = frame(avecLegende);
    if (avecLegende && wide(f.R / g.base)) f = frame(false);
    const z = clamp(f.R / g.base, 0.95, 600), R = g.base * z;
    // le point à mettre au centre du globe pour que l'emprise tombe au milieu de la place libre
    const ux = mx + (g.cx - f.x) / R, uy = my - (g.cy - f.y) / R, rho = Math.hypot(ux, uy);
    if (rho < 1e-9 || rho > 0.9) return { lat, lon, z };
    const c = Math.asin(rho);
    return {
      lat: Math.asin(Math.cos(c) * Math.sin(o) + uy * Math.sin(c) * Math.cos(o) / rho) / RAD,
      lon: lon + Math.atan2(ux * Math.sin(c), rho * Math.cos(o) * Math.cos(c) - uy * Math.sin(o) * Math.sin(c)) / RAD,
      z,
    };
  }

  /* ---------- un pays : on le touche, la carte s'en approche et la liste ne garde que ses événements ---------- */
  // frontières d'aujourd'hui ; noms français pris sur la carte, complétés ici
  const NOMS = { Somalia: 'Somalie', Sudan: 'Soudan', Israel: 'Israël', Indonesia: 'Indonésie', Netherlands: 'Pays-Bas', 'New Zealand': 'Nouvelle-Zélande', 'Equatorial Guinea': 'Guinée équatoriale', 'Western Sahara': 'Sahara occidental', 'French Guiana': 'Guyane', Guadeloupe: 'Guadeloupe', Martinique: 'Martinique', Trinidad: 'Trinité-et-Tobago', 'Antigua and Barbuda': 'Antigua-et-Barbuda', 'Saint Vincent and the Grenadines': 'Saint-Vincent-et-les-Grenadines' };
  let carte = null, proprietaire = null;
  const chargerPays = () => Promise.all([RELIEF.load(), RELIEF.front(2010), RELIEF.front(1960)]).then(([geo, front, avant]) => {
    if (!geo || !front) return (carte = null);
    // la Suisse manque dans les frontières récentes : on la reprend de celles de 1960
    const manque = (avant || []).filter((f) => f.nom === 'Switzerland' && !front.some((q) => q.nom === f.nom));
    return (carte = { geo, front: [...manque, ...front] });
  });
  function dedans(lat, lon, rings) {
    let c = false;
    for (const r of rings) {
      if (lat < r.s || lat > r.n || lon > r.e) continue;
      const p = r.p;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if ((p[i + 1] > lat) !== (p[j + 1] > lat) && lon < (p[j] - p[i]) * (lat - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
      }
    }
    return c;
  }
  // à quel pays appartient chaque événement (un port ou une côte juste hors du trait : le pays le plus proche)
  function proprietaires() {
    return proprietaire || (proprietaire = D.events.map((e) => {
      const [la, lo] = e.p, ici = carte.front.find((f) => dedans(la, lo, f.l));
      if (ici) return ici.nom;
      let nom = '', d = 0.8 * 0.8;
      const k = Math.cos(la * RAD);
      for (const f of carte.front) for (const r of f.l) {
        if (la < r.s - 1 || la > r.n + 1 || lo < r.w - 1 || lo > r.e + 1) continue;
        for (let i = 0; i < r.p.length; i += 2) { const dx = (r.p[i] - lo) * k, dy = r.p[i + 1] - la, v = dx * dx + dy * dy; if (v < d) { d = v; nom = f.nom; } }
      }
      return nom;
    }));
  }
  const aire = (r) => { let a = 0; const p = r.p; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(a) * Math.cos(((r.s + r.n) / 2) * RAD); };
  // le point de la Terre sous la souris (rien dans le ciel)
  function sous(cx, cy) {
    const box = stage.getBoundingClientRect(), g = geom(), r = g.base * view.z, x = (cx - box.left - g.cx) / r, y = (g.cy - (cy - box.top)) / r;
    if (Math.hypot(x, y) > 0.995) return null;
    const z = Math.sqrt(1 - x * x - y * y), so = Math.sin(view.lat * RAD), co = Math.cos(view.lat * RAD);
    return [Math.asin(clamp(z * so + y * co, -1, 1)) / RAD, ((view.lon + Math.atan2(x, z * co - y * so) / RAD + 540) % 360) - 180];
  }
  function toucherPays(cx, cy) {
    const p = sous(cx, cy); if (!p) return;
    chargerPays().then(() => {
      if (!carte || tab !== 'chrono' || C.sel >= 0) return;
      const f = carte.front.find((q) => dedans(p[0], p[1], q.l)); if (!f) return;
      const grand = f.l.reduce((a, b) => (aire(b) > aire(a) ? b : a)), touche = f.l.find((r) => dedans(p[0], p[1], [r]));
      const ring = touche && aire(touche) > aire(grand) * 0.1 ? touche : grand;
      const label = carte.geo.pays.filter(([, a, b]) => dedans(a, b, f.l)).sort((a, b) => a[3] - b[3])[0];
      const ids = new Set(proprietaires().flatMap((n, i) => (n === f.nom ? [i] : [])));
      C.pays = { nom: NOMS[f.nom] || (label ? label[0] : f.nom), rings: f.l, ring, ids };
      stopPlay(); C.hover = -1; if (folded) fold(false);
      filterList(); listBox.scrollTop = 0; montrerPays(); allerPays();
    });
  }
  function montrerPays() {
    const box = $('.gpays'), p = C.pays;
    box.hidden = !p; $('.gintro').hidden = !!p || !INTRO[tab];
    if (!p) return;
    const n = C.list.length;
    box.innerHTML = `<h2>${esc(p.nom)}</h2><p>${n ? `${n} événement${n > 1 ? 's' : ''} ici, sur les frontières d'aujourd'hui.` : 'Aucun événement placé ici avec ces filtres.'}</p><button type="button">Tous les pays</button>`;
  }
  // on s'approche en douceur, en gardant un peu des voisins autour
  function allerPays() {
    const r = C.pays.ring, pts = [];
    for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i + 1], r.p[i]]);
    const lat = (r.s + r.n) / 2, lon = (r.w + r.e) / 2, big = Math.max(...pts.map(([la, lo]) => angle({ lat, lon }, { lat: la, lon: lo })));
    const f = big > 60 ? { lat, lon, z: 1.1 } : cadre(pts, lat, lon, 4, 0.3, false);
    flyTo(f.lat, f.lon, f.z);
    if (flight) flight.dur = Math.max(flight.dur, 1900);
  }
  function quitterPays() { C.pays = null; filterList(); montrerPays(); }
  // le contour du pays choisi, en or
  function contourPays(c, lat, lon) {
    c.save(); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#ffcf7d'; c.fillStyle = 'rgba(255,207,125,.1)';
    for (const r of C.pays.rings) {
      let pen = false, whole = true;
      c.beginPath();
      for (let i = 0; i < r.p.length; i += 2) {
        const [x, y, z] = project(r.p[i + 1], r.p[i], lat, lon);
        if (z <= 0) { pen = false; whole = false; continue; }
        if (pen) c.lineTo(x, y); else { c.moveTo(x, y); pen = true; }
      }
      if (whole) { c.closePath(); c.fill(); }
      c.stroke();
    }
    c.restore();
  }
  // en lien avec l'événement ouvert : les clés d'analyse et les autres événements qui comptent (globe-liens.txt)
  function liens(e) {
    if (!e.l) return '';
    const [cles, vers] = e.l;
    return `<section class="gliens"><h3>En lien avec cet événement</h3>${cles.map(([k, x]) => `<p><b>${esc(k)}</b> ${esc(x)}</p>`).join('')}${vers.length ? `<ul>${vers.map(([i, x]) => `<li><button type="button" data-lien="${i}"><i>${D.events[i].y}</i><span><b>${esc(D.events[i].t)}</b><small>${esc(x)}</small></span></button></li>`).join('')}</ul>` : ''}</section>`;
  }
  function select(i, keepPlay) {
    if (!keepPlay) stopPlay();
    if (i >= 0 && folded && !C.play && !keepPlay) fold(false);
    evEra = i >= 0 ? EPOQUES.find((q) => D.events[i].y >= q.debut && D.events[i].y <= q.fin)?.id || '' : '';
    C.sel = i; sceneAt = performance.now(); scene = null; figTo = 0; legend.hidden = true; held = false; eraLegend();
    panel.classList.toggle('open', i >= 0); card.hidden = i < 0; card.classList.remove('zooming');
    markCurrent();
    if (i < 0) { kick(); return; }
    const e = D.events[i], pos = C.list.indexOf(i);
    card.innerHTML = `<div class="gtop"><button type="button" class="gback">Tous les événements</button><span>${pos + 1} sur ${C.list.length}</span></div>
      <p class="gdate">${esc(e.d)}</p><h2>${esc(e.t)}</h2><p class="gaccroche">${esc(e.x)}</p>${e.rc ? `<p class="grecit">${esc(e.rc)}</p>` : ''}<a class="gfiche" href="${esc(e.f[1])}">Voir le cours : ${esc(e.f[0])}</a>${arrowList(e.fl)}<div class="gnoms">${codesFor([e.t, e.x, e.rc, e.fl, e.n])}</div>
      ${liens(e)}
      ${e.z || e.b ? `<p class="gzooms">${e.z ? `<button type="button" data-zoom="${esc(e.z)}">${esc(D.zooms[e.z].bouton)}</button>` : ''}${e.b ? `<button type="button" data-bat="${esc(e.b)}">Voir la bataille phase par phase</button>` : ''}</p>` : ''}
      <div class="gzoomtxt" hidden></div>
      <div class="gnp"><button type="button" data-step="-1">Précédent</button><button type="button" data-step="1">Suivant</button></div>`;
    card.scrollTop = 0;
    const row = listEl.querySelector(`[data-ev="${i}"]`);
    if (row) listBox.scrollTop = row.offsetTop - listBox.clientHeight / 2;
    const f = fit(e);
    // sur téléphone, la carte est petite : sa légende n'y garde que les noms, les explications sont dans la fiche
    if (f.place && phone()) card.querySelector('.gnoms').insertAdjacentHTML('beforebegin', reperes(D.zooms[e.z]));
    if (f.place && e.fl) card.querySelector('.gnoms').insertAdjacentHTML('beforebegin', '<p class="gzooms"><button type="button" data-world>Voir sa route dans le monde</button></p>');
    flyTo(f.lat, f.lon, f.z);
  }
  function step(d) {
    if (tab !== 'chrono') { if (active >= 0) open((active + d + D[tab].length) % D[tab].length); return; }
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
  function keyRivers(c, list, lat, lon) {
    const geo = RELIEF.geo; if (!geo) return;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [k] of list) for (const { p } of geo.cles[k]?.l || []) {
      c.beginPath(); let pen = false;
      for (let i = 0; i < p.length; i += 2) {
        const [x, y, z] = project(p[i + 1], p[i], lat, lon);
        if (z <= 0.05) { pen = false; continue; }
        if (pen) c.lineTo(x, y); else c.moveTo(x, y);
        pen = true;
      }
      c.lineWidth = 5.5; c.strokeStyle = 'rgba(6,14,24,.75)'; c.stroke(); c.lineWidth = 2.8; c.strokeStyle = '#7cc0f4'; c.stroke();
    }
    c.restore();
  }
  function drawChrono(c, now, lat, lon) {
    const sel = C.sel >= 0 ? D.events[C.sel] : null, taken = sel ? [] : [...named], ph = phone(), ep = sel ? null : epoque();
    if (C.pays && !sel) contourPays(c, lat, lon);
    if (ep && view.z < 2.6) { // le nom des grandes puissances de l'époque
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${ph ? 12 : 15}px Inter, system-ui, sans-serif`;
      for (const [name, a, b] of ep.etiquettes) {
        const [x, y, z] = project(a, b, lat, lon);
        if (z <= 0.3) continue;
        const tw = c.measureText(name.toUpperCase()).width; taken.push([x - tw / 2, y, tw]);
        c.globalAlpha = clamp((z - 0.3) * 2); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(6,10,18,.6)'; c.strokeText(name.toUpperCase(), x, y); c.fillStyle = '#f2f5fb'; c.fillText(name.toUpperCase(), x, y);
      }
      c.restore();
    }
    const det = sel || (ep && focusI >= 0 ? D.events[focusI] : null); // l'événement dont on montre le détail
    if (ep && !sel && !wide()) { if (det?.fl) drawArrows(c, det.fl, now, lat, lon); }
    else if (ep && !sel) { // à une époque, vue de loin : toutes les offensives en même temps
      const grow = reduce ? 1 : inOut(clamp((now - sceneAt - 250) / 1500)), k = lerp(0.62, 1, clamp((view.z - 1.5) / 4.5)), petite = ph ? 18 : 26;
      c.lineCap = 'round'; c.lineJoin = 'round';
      // vues de loin, les toutes petites flèches attendent qu'on zoome
      if (grow > 0) for (const i of C.list) for (const [, , type, pts] of D.events[i].fl || []) {
        const a = clamp((extent(curve(pts)).len * RAD * R - petite) / 14);
        if (a > 0) { c.globalAlpha = a; arrow(c, pts, type, lat, lon, grow, i === C.hover ? k * 1.5 : k, i === C.hover ? now : 0); }
      }
      c.globalAlpha = 1;
    }
    // sur la carte d'un passage, son tracé exact remplace les grandes flèches de commerce venues du monde entier
    if (sel?.fl) drawArrows(c, local ? sel.fl.filter((a) => a[2] !== 'o') : sel.fl, now, lat, lon);
    if (det?.k) { keyRivers(c, det.k, lat, lon); riverNames(c, det.k, det.p, lat, lon, taken); }
    if (det?.n && !flight) { // villes et fleuves autour d'un événement local
      c.textBaseline = 'middle';
      for (const [name, a, b] of det.n) {
        const [x, y, z] = project(a, b, lat, lon);
        if (z <= 0.05) continue;
        const water = name[0] === '*';
        c.font = water ? `italic 400 ${ph ? 12.5 : 14}px "Source Serif 4", Georgia, serif` : `500 ${ph ? 11 : 12}px Inter, system-ui, sans-serif`;
        if (water) label(c, taken, name.slice(1), x, y, { center: true, color: '#a9cdf0' });
        else if (name !== det.t) { c.fillStyle = '#e6dfc8'; c.fillRect(x - 3, y - 3, 6, 6); label(c, taken, name, x, y, { color: '#e6dfc8' }); }
      }
    }
    // comme des points d'intérêt dans un jeu : les grands repères d'abord, jamais les uns sur les autres ;
    // les autres apparaissent en zoomant. Un événement ouvert laisse la place à ses seuls figurés.
    const near = local ? 46 : sel ? 32 : (view.z < 1.6 ? 58 : view.z < 3 ? 46 : view.z < 8 ? 34 : 22) - (ph ? 6 : 0);
    const main = !sel && !ep && !C.chap && !C.q && !C.arrows && !C.pays && view.z < 1.6;
    const cand = [], points = new Map(), titres = new Map();
    for (const i of sel ? [] : C.list) {   // un événement ouvert est seul sur la carte : ses liens sont à gauche
      if (i === focusI && D.events[i].n && 6371 / R < 0.1) continue; // de très près, ses repères suffisent
      const e = D.events[i];
      if (main && RANK[i] < 2) continue;
      const [x, y, z] = project(e.p[0], e.p[1], lat, lon), vu = !!POINTS.get(i)?.la;
      if (z <= (view.z < 1.6 ? 0.2 : 0.05) || x < 0 || x > W || y < 0 || y > H || hidden(x, y)) continue;
      const war = !!(ep && e.fl?.some((a) => a[2] === 'r'));
      cand.push({ i, e, x, y, war, vu, w: (i === C.hover ? 100 : 0) + (war ? 10 : 0) + RANK[i] + (vu ? 0.5 : 0) });
    }
    cand.sort((p, q) => q.w - p.w || p.i - q.i);
    shown = sel ? [C.sel] : [];
    c.save(); c.textBaseline = 'middle'; c.font = `600 ${ph ? 11 : 12}px Inter, system-ui, sans-serif`;
    const kept = [], places = [];
    for (const o of cand) {
      const { i, x, y, war, vu } = o, n2 = (vu ? near * 0.82 : near) ** 2;
      if (kept.some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < n2)) continue;
      kept.push([x, y]); shown.push(i); points.set(i, { i, war });
      // les noms apparaissent en zoomant (à une époque : ceux des combats tout de suite), là où il reste de la place
      if (!local && (war ? !ph || view.z > 2 : view.z > (C.pays ? 1.2 : 3))) places.push({ ...o, vu: !!TITRES.get(i)?.la });
    }
    places.sort((p, q) => Math.floor(q.w) - Math.floor(p.w) || q.vu - p.vu);
    for (const { i, e, x, y, vu } of places) {
      if (titres.size >= (ph ? 9 : ep ? 24 : 30)) break;
      const w = largeur(c, e.t), gauche = x + 9 + w > W - 6, tx = gauche ? x - 9 - w : x + 9, dy = vu ? 12 : 17, dx = vu ? -4 : 2;
      if (hidden(tx, y) || hidden(tx + w, y) || taken.some((t) => Math.abs(t[1] - y) < dy && tx < t[0] + t[2] + dx && tx + w + dx > t[0])) continue;
      taken.push([tx, y, w]); titres.set(i, { i, gauche });
    }
    fondre(POINTS, points, ({ i, war }, a) => {
      const e = D.events[i], [x, y, z] = project(e.p[0], e.p[1], lat, lon);
      if (z <= 0.02) return;
      c.globalAlpha = a * clamp((z - 0.02) * 6);
      if (war) { // un combat : pastille rouge barrée
        const r = ph ? 5.5 : 7;
        c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = '#d8483c'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#fff6dd'; c.stroke();
        c.beginPath(); c.moveTo(x - r * 0.45, y - r * 0.45); c.lineTo(x + r * 0.45, y + r * 0.45); c.moveTo(x + r * 0.45, y - r * 0.45); c.lineTo(x - r * 0.45, y + r * 0.45); c.stroke();
      } else { c.beginPath(); c.arc(x, y, ph ? 3 : RANK[i] > 1 ? 4.2 : 3, 0, 6.2832); c.fillStyle = '#ffd58a'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(40,24,0,.85)'; c.stroke(); }
    });
    c.lineJoin = 'round'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(6,10,18,.85)'; c.fillStyle = '#f7f1e2';
    fondre(TITRES, titres, ({ i, gauche }, a) => {
      const e = D.events[i], [x, y, z] = project(e.p[0], e.p[1], lat, lon);
      if (z <= 0.02) return;
      c.globalAlpha = a * clamp((z - 0.02) * 6);
      const tx = gauche ? x - 9 - largeur(c, e.t) : x + 9;
      c.strokeText(e.t, tx, y); c.fillText(e.t, tx, y);
    });
    c.restore();
    if (sel) {
      const [x, y, z] = project(sel.p[0], sel.p[1], lat, lon);
      if (z > 0.02) {
        const pulse = reduce ? 0 : (now % 1800) / 1800; flowing = flowing || !reduce;
        c.beginPath(); c.arc(x, y, 7 + pulse * 16, 0, 6.2832); c.lineWidth = 2; c.strokeStyle = `rgba(255,236,190,${0.8 * (1 - pulse)})`; c.stroke();
        c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.fillStyle = '#fff6dd'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#8a4b00'; c.stroke();
        c.font = `700 ${ph ? 12.5 : 14}px Inter, system-ui, sans-serif`;
        if (!local) label(c, taken, sel.t, x, y - 18, { center: true }); // sur un passage, la fiche à gauche dit déjà le titre
      }
    }
    if (C.hover >= 0 && C.hover !== C.sel) {
      const e = D.events[C.hover], [x, y, z] = project(e.p[0], e.p[1], lat, lon);
      if (z > 0.05) { c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.lineWidth = 2; c.strokeStyle = '#fff6dd'; c.stroke(); c.font = '600 12.5px Inter, system-ui, sans-serif'; label(c, [], `${e.y}, ${e.t}`, x, y - 16, { center: true, color: '#cfe0ff' }); }
    }
  }
  // l'événement le plus proche du clic
  function hit(cx, cy, far) {
    const box = stage.getBoundingClientRect(), x = cx - box.left, y = cy - box.top;
    let best = -1, d = far;
    for (const i of shown) {
      const e = D.events[i], [px, py, pz] = project(e.p[0], e.p[1], view.lat, view.lon);
      if (pz <= 0.05) continue;
      const h = Math.hypot(px - x, py - y) - (i === C.sel ? 4 : 0);
      if (h < d) { d = h; best = i; }
    }
    if (best >= 0 || !C.era || C.sel >= 0 || !wide()) return best;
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
  chapSel.addEventListener('change', () => { C.chap = chapSel.value; stopPlay(); select(-1); filterList(); listBox.scrollTop = 0; });
  $('.gfonly').addEventListener('change', (e) => { C.arrows = e.target.checked; stopPlay(); filterList(); });
  $('.gq').addEventListener('input', (e) => { C.q = e.target.value.trim(); stopPlay(); filterList(); });
  $('.gpays').addEventListener('click', (e) => { if (e.target.closest('button')) { select(-1); quitterPays(); flyTo(view.lat, view.lon, 1); } });
  listEl.addEventListener('click', (e) => {
    const ev = e.target.closest('[data-ev]'); if (ev) return select(+ev.dataset.ev);
    const b = e.target.closest('[data-open]'); if (b) open(+b.dataset.open);
  });
  listEl.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-open]'); hoverStep = b ? +b.dataset.open : -1; kick(); });
  listEl.addEventListener('pointerleave', () => { hoverStep = -1; kick(); });
  // survoler un événement lié le montre sur la carte (un cercle et son nom)
  card.addEventListener('pointerover', (e) => { const li = e.target.closest('[data-lien]'), h = li ? +li.dataset.lien : -1; if (tab === 'chrono' && h !== C.hover) { C.hover = h; kick(); } });
  card.addEventListener('pointerleave', () => { if (tab === 'chrono' && C.hover >= 0) { C.hover = -1; kick(); } });
  card.addEventListener('click', (e) => {
    if (e.target.closest('.gback')) {
      if (tab === 'chrono') { select(-1); if (C.pays) allerPays(); else flyTo(view.lat, view.lon, 1); } else toChrono();
      return;
    }
    const st = e.target.closest('[data-step]'); if (st) { stopPlay(); step(+st.dataset.step); return; }
    const li = e.target.closest('[data-lien]');
    if (li) {   // un événement lié : on l'ouvre, en levant les filtres s'il n'est pas dans la liste
      const i = +li.dataset.lien; stopPlay(); C.hover = -1;
      if (!C.list.includes(i)) { C.q = ''; C.chap = ''; C.era = ''; C.arrows = false; C.pays = null; $('.gpays').hidden = true; $('.gq').value = ''; $('.gchap').value = ''; $('.gfonly').checked = false; perBox.querySelectorAll('[data-era]').forEach((b) => b.setAttribute('aria-pressed', String(!b.dataset.era))); C.sel = -1; filterList(); }
      select(i); return;
    }
    if (e.target.closest('[data-world]')) { const ev = D.events[C.sel]; const f = fit({ ...ev, z: '' }); flyTo(f.lat, f.lon, f.z); return; }
    const zb = e.target.closest('[data-zoom]');
    if (zb) { stopPlay(); openZoom(card.querySelector('.gzoomtxt'), zb.dataset.zoom); return; }
    const ph = e.target.closest('[data-ph]');
    if (ph) { clearInterval(auto); setPhase(+ph.dataset.ph); return; }
    const bt = e.target.closest('[data-bat]');
    if (bt) { stopPlay(); build('batailles'); open(D.batailles.findIndex((b) => b.id === bt.dataset.bat)); }
  });
  const toChrono = () => { history.replaceState(null, '', '#chronologie'); if (explore) setExplore(false); build('chrono'); };
  // le panneau se replie pour laisser toute la place à la Terre ; on s'en souvient d'une visite à l'autre
  function fold(on, quiet) {
    folded = on; wrap.classList.toggle('plie', on); unfold.hidden = !on;
    try { localStorage.setItem('globe-plie', on ? '1' : ''); } catch (e) { /* rien à retenir */ }
    if (!quiet) layout();
  }
  $('.gfold').addEventListener('click', () => fold(true));
  unfold.addEventListener('click', () => fold(false));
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

  /* ---------- la page : onglets, taille, départ ---------- */
  addEventListener('resize', () => layout());
  addEventListener('scroll', () => kick(), { passive: true });
  document.addEventListener('visibilitychange', () => { lastNow = 0; kick(); });

  /* ---------- départ : #axes, #batailles, #chronologie ou l'identifiant d'un axe ou d'une bataille ---------- */
  const h = decodeURIComponent(location.hash.slice(1));
  const which = h === 'batailles' || D.batailles.some((b) => b.id === h) ? 'batailles' : h === 'axes' || D.axes.some((x) => x.id === h) ? 'axes' : 'chrono';
  try { if (localStorage.getItem('globe-plie')) fold(true, true); } catch (e) { /* panneau ouvert */ }
  const at = which === 'chrono' ? -1 : D[which].findIndex((s) => s.id === h);
  RELIEF.load().then(() => { kick(); setTimeout(peindreMonde, 700); }); // la carte prête avant le premier zoom
  document.fonts?.ready.then(() => kick());
  layout(); build(which);
  setTimeout(chargerPays, 2500); // les frontières prêtes avant le premier toucher
  if (at >= 0) open(at);
  addEventListener('load', () => layout());
})();
