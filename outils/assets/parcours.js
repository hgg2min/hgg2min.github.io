// Accueil : accès aux fiches en trois temps. Les modules (de grandes cartes qu'on fait défiler), les thèmes d'un module (frise),
// puis les chapitres d'un thème (un voyage au défilement autour d'un globe). L'adresse retient l'endroit :
// #m1 (thèmes du module 1), #m1-t1 (voyage du thème 1), #m1-t1-c5 (chapitre 5).
(() => {
  const box = document.getElementById('parcours');
  if (!box) return;
  const D = JSON.parse(document.getElementById('parcours-data').textContent);
  // ponctuation française : jamais de « : » ni de « ? » tout seul au début d'une ligne
  const fr = (x) => { x.titre = x.titre.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); };
  for (const m of D.modules) { fr(m); for (const t of m.themes) { fr(t); (t.chapitres || []).forEach(fr); } }
  const view = box.querySelector('.pc-view'), fil = box.querySelector('.pc-fil');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // chaque image porte l'empreinte de son contenu dans son nom (build.mjs) : une image refaite est tout de suite la bonne partout
  const fichier = (nom) => 'assets/parcours/' + (D.fichiers[nom] || nom), img = (n, p) => fichier(`${n}${p ? '-p' : ''}.webp`);
  const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  let stop = () => {};

  /* ---------- 1. les modules : de grandes cartes, un événement par module, qu'on fait défiler naturellement ---------- */
  
  function modules() {
    view.innerHTML = `<div class="mods">${D.modules.map((m) => `
      <a class="mod" href="#m${m.n}">
        <span class="mod-img${m.photo ? '' : ' sans'}">${m.photo ? `<img src="${fichier(m.photo)}" alt="" loading="lazy" draggable="false">` : ''}<span class="mod-annee">${esc(m.annee)}</span>
          <span class="mod-ev">${esc(m.evenement)}</span></span>
        <small>Module ${m.n}</small><b>${esc(m.titre)}</b><i>${m.nb ? pl(m.nb, 'fiche') : 'Bientôt'}</i>
      </a>`).join('')}</div>`;
  }

  /* la légende d'une carte : une pastille de couleur et son sens */
  const legende = (L) => (L || []).map(([col, tx]) => `<span><i style="background:${col}"></i>${esc(tx)}</span>`).join('');

  /* ---------- 2. les thèmes d'un module : sur une frise quand ils sont datés ---------- */
  function themes(m) {
    // frise schématique : les périodes les plus étudiées ont plus de place que l'échelle stricte ne leur en donnerait
    const REPERES = [[1913, 0], [1945, 32], [1991, 68], [2027, 100]];
    const pos = (an) => {
      const a = clamp(an, REPERES[0][0], REPERES.at(-1)[0]), i = Math.max(1, REPERES.findIndex((r) => r[0] >= a));
      const [x0, y0] = REPERES[i - 1], [x1, y1] = REPERES[i];
      return y0 + ((a - x0) / (x1 - x0)) * (y1 - y0);
    };
    if (m.themes.some((t) => t.visuel && t.nb)) setTimeout(() => chargerTerre().catch(() => {}), 600);   // la Terre est prête avant qu'on choisisse un thème
    const carte = (t, style = '') => `
      <${t.nb ? `a href="#m${m.n}-t${t.n}"` : 'div'} class="th${t.nb ? '' : ' todo'}" style="${style}">
        ${t.visuel ? `<img src="${img(t.visuel, true)}" alt="" width="1000" height="1000">` : ''}
        <span class="th-tx"><small>Thème ${t.n}${t.periode ? ` · ${esc(t.periode)}` : ''}</small><b>${esc(t.titre)}</b>
        <i>${t.nb ? `${pl(t.nb, 'fiche')} →` : 'À venir'}</i></span>
        ${t.visuel ? `<span class="th-leg">${legende(t.chapitres.find((c) => c.visuel === t.visuel)?.legende)}</span>` : ''}
      </${t.nb ? 'a' : 'div'}>`;
    const officiel = m.themes.some((t) => t.points.length) ? `<details class="pc-prog"><summary>Au programme officiel</summary>${m.themes.map((t) => `<h4>${t.eco ? '' : `Thème ${t.n} · `}${esc(t.titre)}</h4><ul>${t.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`).join('')}</details>` : '';
    const eco = m.themes.filter((t) => t.eco);
    const themesHgg = m.themes.filter((t) => !t.eco), hgg = themesHgg.filter((t) => t.de);
    let corps;
    if (hgg.length) {
      // deux thèmes qui se suivent ne se chevauchent pas sur la frise
      let fin = 0;
      const rangee = hgg.map((t) => { const g = Math.max(pos(t.de), fin + 0.6), w = Math.max(pos(t.a) - g, 22); fin = g + w; return carte(t, `--g:${Math.min(g, 100 - w)}%;--w:${w}%`); }).join('');
      const autres = themesHgg.filter((t) => !t.de);
      corps = `<div class="frise">
        <div class="frise-r">${rangee}</div>
        <div class="frise-axe" aria-hidden="true">${[1913, 1945, 1991].map((a) => `<span style="left:${pos(a)}%">${a}</span>`).join('')}<span class="fin">aujourd'hui</span></div>
      </div>${autres.length ? `<div class="th-grid">${autres.map((t) => carte(t)).join('')}</div>` : ''}`;
    } else corps = `<div class="th-grid">${themesHgg.map((t) => carte(t)).join('')}</div>`;
    corps += eco.map((t) => `<a class="parallele" href="#m${m.n}-t${t.n}"><small>En parallèle de tous les thèmes</small><b>${esc(t.titre)}</b><i>${pl(t.nb, 'fiche')} →</i></a>`).join('');
    view.innerHTML = corps + officiel;
    stop = () => {};
  }

  /* ---------- 3. le globe : une sphère dessinée par la carte graphique ----------
     Trois images pour toute la Terre (outils/parcours/terre.py) : le relief, le numéro des pays, la distance aux frontières.
     Une carte n'est qu'une liste de couleurs, une par numéro : pays et frontières restent nets à toutes les tailles d'écran. */
  const TERRE = D.terre, CARTES = Object.keys(TERRE.cartes);
  let images = null;
  const chargerTerre = () => images ||= Promise.all(['relief.webp', 'pays.png', 'bords.webp'].map(async (f) => {
    const i = new Image(); i.fetchPriority = 'low'; i.src = fichier(`terre-${f}`); await i.decode(); return i;
  })).catch((e) => { images = null; throw e; });
  /* Un détail plus fin qu'un point d'écran scintille dès que le globe bouge. Quatre précautions :
     au repos, le globe ne bouge pas du tout ; chaque point est la moyenne de plusieurs mesures (8 sur ordinateur, 4 sur
     téléphone), placées pour qu'une ligne qui glisse d'un point à l'autre garde exactement la même lumière ; l'image est la même
     en mouvement et à l'arrêt, avec le relief dans tous ses détails.
     Les frontières sont comme peintes sur la sphère : leur épaisseur ne dépend que de la taille du globe à l'écran. */
  const MESURES = matchMedia('(pointer: fine)').matches
    ? [[-0.753, -0.753], [-0.452, -0.075], [-0.243, 0.452], [-0.075, -0.452], [0.075, 0.075], [0.243, 0.753], [0.452, -0.243], [0.753, 0.243]]
    : [[-0.394, -0.106], [-0.106, 0.394], [0.106, -0.394], [0.394, 0.106]];
  const FRAGMENT = `#extension GL_OES_standard_derivatives : enable
    precision highp float;varying vec2 v;uniform sampler2D relief,pays,bords,teintes;uniform float mixe,lat0,lon0,la,lb,taille,pas,trait;
    const vec2 T=vec2(4096.,2048.),K=1./T;
    vec4 teinte(vec2 c){float n=(floor(texture2D(pays,c).r*255./${TERRE.pas}.+.5)+.5)/128.;return mix(texture2D(teintes,vec2(n,la)),texture2D(teintes,vec2(n,lb)),mixe);}
    vec4 douce(vec2 p){vec2 t=p-.5,f=fract(t),b=(floor(t)+.5)*K;return mix(mix(teinte(b),teinte(b+vec2(K.x,0.)),f.x),mix(teinte(b+vec2(0.,K.y)),teinte(b+K),f.x),f.y);}
    float bord(vec2 p){return texture2D(bords,p*K,-1.).r*${TERRE.portee}.;}
    void main(){vec2 q=v/taille;float d=length(q),plein=clamp((1.-d)*${2048 / Math.PI}/pas/1.5+.5,0.,1.);
      float halo=clamp(1.-(d-1.)/.135,0.,1.);halo*=halo*.55;vec4 lueur=vec4(vec3(.45,.66,1.)*halo,halo);
      if(plein==0.){gl_FragColor=lueur;return;}
      if(d>.9999)q*=.9999/d;float z=sqrt(1.-dot(q,q)),c=cos(lat0),s=sin(lat0),y=q.y*c+z*s,z1=-q.y*s+z*c;
      // la longitude est comptée depuis le centre de la vue, donc continue sur tout le disque. Le raccord ne sert que derrière
      // le pôle : il faut un écart net pour le déclencher, sinon les arrondis le déclenchent au hasard sur une moitié du globe,
      // qui se couvre d'une fine grille
      float a=atan(q.x,z1)/6.2831853,a2=fract(a);vec2 gu=vec2(dFdx(a),dFdy(a)),g2=vec2(dFdx(a2),dFdy(a2));if(dot(g2,g2)<.25*dot(gu,gu)){a=a2;gu=g2;}
      vec2 uv=vec2(fract(lon0/6.2831853+.5)+a,.5-asin(clamp(y,-1.,1.))/3.14159265);
      vec2 p=uv*T,dx=vec2(gu.x,dFdx(uv.y))*T,dy=vec2(gu.y,dFdy(uv.y))*T;
      float large=max(length(dx),length(dy)),bout=.8,pole=smoothstep(.9945,.999,abs(y)),plat=y>0.?.35:.58,r,l;
      bool pres=bord(p)<3.+large;vec4 m=teinte((floor(p)+.5)*K);vec3 col=vec3(0.);vec2 w,e;float h;
      ${MESURES.map(([x, y]) => `e=dx*${x}+dy*${y};w=p+e;if(pres)m=douce(w);
        r=mix(texture2D(relief,w*K,.3).r,plat,pole);h=r-.478;l=(1.-pole)*smoothstep(1.,0.,clamp((bord(w)/pas-trait+bout)/(2.*bout),0.,1.));
        col+=mix(m.rgb*mix(.98+2.05*h,.93+1.2*h,m.a),vec3(1.),l*mix(.2,.66,m.a));`).join('')}
      col/=${MESURES.length}.;
      col=col*(.6+.7*max(0.,dot(vec3(q,z),vec3(-.45,.45,.77))))+vec3(.36,.6,1.)*pow(1.-z,2.4);
      gl_FragColor=mix(lueur,vec4(col,1.),plein);}`;
  function globe(canvas, calque) {
    const gl = !window.HGG_SANS_3D && canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
    if (!gl || !gl.getExtension('OES_standard_derivatives') || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; for (const k of ['relief', 'pays', 'bords', 'teintes', 'mixe', 'lat0', 'lon0', 'la', 'lb', 'taille', 'pas', 'trait']) U[k] = gl.getUniformLocation(prog, k);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const texture = (unite, nom, lisse, source) => {
      gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(U[nom], unite);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      if (source instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, source);
      const filtre = lisse ? gl.LINEAR : gl.NEAREST;
      for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, lisse ? gl.LINEAR_MIPMAP_LINEAR : filtre], [gl.TEXTURE_MAG_FILTER, filtre]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
      if (lisse) { gl.generateMipmap(gl.TEXTURE_2D); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
    };
    // une ligne par carte : la couleur de chaque numéro ; la mer et les pays sans couleur gardent leur teinte naturelle, sombre
    const rvb = (h) => [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)), couleurs = new Uint8Array(128 * 32 * 4);
    CARTES.forEach((nom, l) => { const T = TERRE.cartes[nom].teintes.split(','); for (let n = 0; n < 128; n++) couleurs.set(T[n] ? [...rvb(T[n]), 255] : TERRE.mer.includes(n) ? [22, 44, 92, 0] : [88, 77, 62, 0], (l * 128 + n) * 4); });
    const G = {
      pret: false,
      attend: chargerTerre().then((I) => { if (gl.isContextLost()) return; texture(0, 'relief', true, I[0]); texture(1, 'pays', false, I[1]); texture(2, 'bords', true, I[2]); texture(3, 'teintes', false, couleurs); G.pret = true; }),
      dessine(a, b, m, lat, lon, vol = 1) {
        const ppp = Math.min(devicePixelRatio || 1, 2), S = G.points || Math.round(canvas.clientWidth * ppp);
        if (!S || !G.pret) return;
        if (canvas.width !== S) { canvas.width = canvas.height = S; gl.viewport(0, 0, S, S); }
        // pas : combien de points de la carte pour un point d'écran, au centre du globe
        const u = { mixe: m, lat0: lat, lon0: lon, taille: 0.88 * vol, pas: 2048 / (Math.PI * 0.44 * S * vol), la: (CARTES.indexOf(a) + 0.5) / 32, lb: (CARTES.indexOf(b) + 0.5) / 32, trait: 0.45 * ppp };
        for (const k in u) gl.uniform1f(U[k], u[k]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (calque) tracer(calque, S, ppp, [[a, a === b ? 1 : 1 - m], ...(a === b ? [] : [[b, m]])], lat, lon, vol);
      },
      fin() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
    return G;
  }
  /* un trait en pointillé, découpé une fois pour toutes en degrés : les tirets tournent avec le globe au lieu de courir le long du trait */
  const TIRETS = new Map();
  function tirets(pts, plein = 1.35, vide = 0.8) {
    if (TIRETS.has(pts)) return TIRETS.get(pts);
    const res = []; let reste = plein, trace = true, morceau = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      let [x, y] = pts[i - 1]; const [x1, y1] = pts[i];
      for (;;) {
        const d = Math.hypot((x1 - x) * Math.cos((y + y1) * Math.PI / 360), y1 - y);
        if (d <= reste) { reste -= d; if (trace) morceau.push([x1, y1]); break; }
        x += (x1 - x) * reste / d; y += (y1 - y) * reste / d;
        if (trace) { morceau.push([x, y]); res.push(morceau); }
        trace = !trace; reste = trace ? plein : vide; morceau = [[x, y]];
      }
    }
    if (trace && morceau.length > 1) res.push(morceau);
    TIRETS.set(pts, res);
    return res;
  }
  /* les traits d'une carte (rideau de fer, routes maritimes, contour du Heartland), posés sur la sphère et coupés à l'horizon */
  function tracer(calque, S, ppp, cartes, lat, lon, vol) {
    const utiles = cartes.filter(([n, o]) => o > 0.01 && ['regions', 'traits', 'routes'].some((k) => TERRE.cartes[n]?.[k]));
    if (!utiles.length && !calque.plein) return;
    const g = calque.getContext('2d'), R = S * 0.44 * vol, rad = Math.PI / 180, cs = Math.cos(lat), sn = Math.sin(lat);
    if (calque.width !== S) calque.width = calque.height = S; else g.clearRect(0, 0, S, S);
    calque.plein = utiles.length > 0;
    g.lineCap = g.lineJoin = 'round';
    const pt = ([a, b]) => { const c = Math.cos(b * rad), s = Math.sin(b * rad), d = a * rad - lon, z = c * Math.cos(d); return [S / 2 + R * c * Math.sin(d), S / 2 - R * (s * cs - z * sn), s * sn + z * cs]; };
    const ligne = (...traits) => {
      g.beginPath();
      for (const pts of traits) {
        let av = null;
        for (const q of pts) {
          const p = pt(q);
          if (av && av[2] > 0 !== p[2] > 0) { const t = av[2] / (av[2] - p[2]), x = av[0] + (p[0] - av[0]) * t, y = av[1] + (p[1] - av[1]) * t; if (p[2] > 0) { g.moveTo(x, y); g.lineTo(p[0], p[1]); } else g.lineTo(x, y); } else if (p[2] > 0) g[av ? 'lineTo' : 'moveTo'](p[0], p[1]);
          av = p;
        }
      }
    };
    const trait = (couleur, l) => { g.strokeStyle = couleur; g.lineWidth = l * ppp; g.stroke(); };
    for (const [nom, o] of utiles) {
      const c = TERRE.cartes[nom]; g.globalAlpha = o;
      for (const t of c.regions || []) { ligne(t); trait('#ffe9a8', 2.2); }
      for (const t of c.traits || []) { ligne(t); trait('rgba(10,18,40,.5)', 4); g.lineCap = 'butt'; ligne(...tirets(t)); trait('#fff', 2.2); g.lineCap = 'round'; }
      for (const t of c.routes || []) {
        ligne(t); trait('rgba(255,201,74,.22)', 8); trait('rgba(255,201,74,.45)', 4); trait('#ffedb5', 1.7);
        for (const q of [t[0], t[t.length - 1]]) { const [x, y, z] = pt(q); if (z > 0.02) { g.beginPath(); g.arc(x, y, 4 * ppp, 0, 7); g.fillStyle = '#ffedb5'; g.fill(); } }
      }
    }
    g.globalAlpha = 1;
  }
  window.HGG_GLOBE = globe;   // sert aussi à fabriquer les vignettes (outils/parcours/generer.mjs)

  /* les deux chapitres sans carte : des courbes */
  const axe = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('');
  const COURBES = {
    'courbe-croissance': () => {
      const X = (a) => 30 + (a - 1700) * (540 / 330), P = [[1700, 300], [1820, 292], [1870, 262], [1914, 205], [1929, 214], [1935, 222], [1950, 206], [1973, 118], [2010, 70], [2030, 56]].map(([a, y]) => [X(a), y]);
      return `<figcaption>Les temps forts de la croissance moderne</figcaption><svg viewBox="0 0 600 370" role="img" aria-label="Schéma de la croissance depuis 1700">
        <rect x="${X(1914)}" y="30" width="${X(1950) - X(1914)}" height="290" class="zone creux"/><rect x="${X(1950)}" y="30" width="${X(1973) - X(1950)}" height="290" class="zone"/>
        <path class="base" d="M30 320H575"/><path class="trait" pathLength="1" d="${axe(P)}"/>
        ${[[1820, 'décollage'], [1870, 'accélération'], [1950, 'Trente Glorieuses'], [2010, 'émergents']].map(([a, t], i) => `<g class="rep"><circle cx="${X(a)}" cy="${P[[1, 2, 6, 8][i]][1]}" r="5"/><text x="${X(a)}" y="${P[[1, 2, 6, 8][i]][1] - 16}">${t}</text></g>`).join('')}
        ${[1820, 1870, 1914, 1950, 1973, 2010].map((a) => `<text class="an" x="${X(a)}" y="342">${a}</text>`).join('')}
      </svg><p>Schéma d'après la frise du cours, sans échelle.</p>`;
    },
    'courbe-1929': () => {
      const X = (a) => 40 + (a - 1921) * (520 / 11.6), Y = (v) => 320 - v * 0.7;
      const P = [[1921.6, 64], [1922.6, 100], [1924, 96], [1925, 120], [1926, 156], [1927, 156], [1928, 202], [1929, 300], [1929.7, 381], [1929.86, 199], [1930.3, 294], [1930.95, 160], [1931.2, 190], [1931.95, 74], [1932.53, 41]].map(([a, v]) => [X(a), Y(v)]);
      return `<figcaption>Wall Street, l'indice Dow Jones de 1921 à 1932</figcaption><svg viewBox="0 0 600 370" role="img" aria-label="Le Dow Jones monte jusqu'à 381 points en septembre 1929 puis tombe à 41 points en juillet 1932">
        <path class="base" d="M30 320H575"/><path class="trait" pathLength="1" d="${axe(P)}"/>
        <g class="rep"><circle cx="${X(1929.7)}" cy="${Y(381)}" r="6"/><text x="${X(1929.7) - 12}" y="${Y(381) + 6}" style="text-anchor:end">sept. 1929 : 381</text></g>
        <g class="rep"><circle cx="${X(1932.53)}" cy="${Y(41)}" r="6"/><text x="${X(1932.53) - 8}" y="${Y(41) - 16}" style="text-anchor:end">juil. 1932 : 41</text></g>
        ${[1922, 1924, 1926, 1928, 1930, 1932].map((a) => `<text class="an" x="${X(a)}" y="342">${a}</text>`).join('')}
      </svg><p>Près de 90 % de baisse en moins de trois ans.</p>`;
    },
  };

  /* ---------- 4. le voyage entre les chapitres ---------- */
  function voyage(m, t, depart) {
    const C = t.chapitres;
    const bouton = (c) => c.todo ? '<p class="voy-att">La fiche apparaîtra ici dès qu\'elle sera prête.</p>' : `
      <div class="voy-act"><a class="voy-lire rev" href="${c.href}">Lire la fiche</a>${c.ess ? `<a class="voy-ess rev" href="${c.ess.href}">L'essentiel</a>` : ''}</div>
      <p class="voy-dl">${c.pdf ? `<a href="${c.pdf}" download title="Prête à imprimer">↓ PDF</a>` : ''}<a href="${c.html}" download title="Interactive, s'ouvre dans le navigateur">↓ HTML</a></p>
      ${c.liens.length ? `<p class="voy-liens">${c.liens.map((l) => `<a href="#${l.h}">${esc(l.t)}</a>`).join('')}</p>` : ''}`;
    view.innerHTML = `<div class="voy">
      <div class="voy-stage">
        <div class="voy-scene">
          <span class="voy-orbite" aria-hidden="true"></span>
          <img class="voy-fixe" alt="" draggable="false">
          <canvas class="voy-globe" aria-hidden="true"></canvas>
          <canvas class="voy-traits" aria-hidden="true"></canvas>
          <div class="voy-noms" aria-hidden="true"></div>
          <figure class="voy-courbe"></figure>
        </div>
        <div class="voy-legs">${C.map((c) => `<div class="voy-leg">${c.courbe ? '' : `${legende(c.legende)}${c.note ? `<p>${esc(c.note)}</p>` : ''}`}</div>`).join('')}</div>
        <nav class="voy-rail" aria-label="Aller à un chapitre">${C.map((c, i) => `<button type="button" data-i="${i}" aria-label="Chapitre ${c.n} : ${esc(c.titre)}"><i></i><span>${esc(c.court)}</span></button>`).join('')}</nav>
      </div>
      <div class="voy-pas">${C.map((c) => `<div class="voy-step"><div class="voy-pose"><article class="voy-tx${c.todo ? ' todo' : ''}">
          <small>${t.eco ? 'Éco · ' : ''}Chapitre ${c.n}${t.total ? ` sur ${t.total}` : ''}</small>
          ${c.epoque ? `<p class="voy-ep">${esc(c.epoque)}</p>` : ''}
          <h3>${c.todo ? esc(c.titre) : `<a class="rev" href="${c.href}">${esc(c.titre)}</a>`}</h3>
          ${c.stats ? `<p class="voy-st">${esc(c.stats)}</p>` : ''}
          ${bouton(c)}
        </article></div></div>`).join('')}</div>
    </div>`;
    const voy = view.firstElementChild, steps = [...voy.querySelectorAll('.voy-step')], textes = [...voy.querySelectorAll('.voy-tx')], scene = voy.querySelector('.voy-scene');
    const canvas = voy.querySelector('.voy-globe'), traits = voy.querySelector('.voy-traits'), fixe = voy.querySelector('.voy-fixe'), noms = voy.querySelector('.voy-noms');
    const courbe = voy.querySelector('.voy-courbe'), legs = [...voy.querySelectorAll('.voy-leg')], rail = [...voy.querySelectorAll('.voy-rail button')];
    const G = globe(canvas, traits);
    // le temps que la Terre arrive (et sur un appareil sans 3D), l'image fixe de la carte tient sa place
    voy.classList.add(G ? 'attend' : 'sans3d');
    // un point du dessin tombe exactement sur un point de l'écran : posé entre deux points, ou étiré d'un rien par le navigateur,
    // le globe serait net par endroits et flou à d'autres, et ses détails scintilleraient en tournant
    let cote = 0;
    const caler = () => {
      const ppp = devicePixelRatio || 1, cale = (a) => Math.round(a * ppp) / ppp, r = scene.getBoundingClientRect(), haut = r.top - scene.parentNode.getBoundingClientRect().top;
      cote = cale(r.width);
      for (const e of [canvas, traits, noms]) Object.assign(e.style, { width: `${cote}px`, height: `${cote}px`, left: `${cale(r.left) - r.left}px`, top: `${cale(haut) - haut}px` });
      if (G) G.points = Math.round(cote * Math.min(ppp, 2));
    };
    caler();
    G?.attend.then(() => { relance(); requestAnimationFrame(() => voy.classList.replace('attend', 'net')); }, () => voy.classList.replace('attend', 'sans3d'));
    // un chapitre « courbe » garde le globe du voisin derrière lui, en transparence
    const carte = (i) => C[i].courbe ? (C[i - 1] && !C[i - 1].courbe ? C[i - 1].visuel : C[i + 1] && !C[i + 1].courbe ? C[i + 1].visuel : 'globe') : C[i].visuel;
    const rad = Math.PI / 180;
    let actif = -1, raf = 0, vu = true, tire = null, dLat = 0, dLon = 0, lisse = null, avant = 0;
    // libre : l'élève tourne le globe lui-même ; il reste où on l'a mis jusqu'à ce que la page défile vers un autre chapitre
    let libre = false, vLat = 0, vLon = 0, latBase = 0, visee = null;

    function choisir(i) {
      actif = i;
      const c = C[i];
      rail.forEach((b, k) => b.setAttribute('aria-current', k === i));
      textes.forEach((x, k) => x.classList.toggle('on', k === i));
      legs.forEach((x, k) => x.setAttribute('aria-hidden', k !== i));
      noms.innerHTML = c.courbe ? '' : c.lieux.map(([n, , , cote]) => `<span class="${cote || ''}"><b>${esc(n)}</b></span>`).join('');
      courbe.innerHTML = c.courbe ? COURBES[c.visuel]() : '';
      scene.classList.toggle('courbe', !!c.courbe);
      if (!G?.pret) fixe.src = img(carte(i), true);
      // l'adresse suit le chapitre affiché, sans écraser un lien qu'on vient de cliquer vers un autre endroit
      if (location.hash.startsWith(`#m${m.n}-t${t.n}`)) history.replaceState(history.state, '', `#m${m.n}-t${t.n}-c${c.n}`);
    }
    function image(now) {
      raf = 0;
      const r0 = steps[0].getBoundingClientRect(), h = r0.height, haut = r0.top;
      const vise = clamp((scene.parentNode.getBoundingClientRect().top - haut) / h, 0, C.length - 1);
      const dt = Math.min(64, avant ? now - avant : 16); avant = now;
      lisse = lisse === null || calm || Math.abs(vise - lisse) > 2.5 ? vise : lisse + (vise - lisse) * (1 - Math.exp(-dt / 140));
      const p = lisse;
      // le texte défile avec la page, à la vitesse des doigts ; il s'estompe seulement en s'éloignant du globe
      textes.forEach((x, k) => { x.style.opacity = clamp(1 - (Math.abs(k - vise) - 0.2) / 0.4, 0, 1); });
      // la légende change avec le globe : l'ancienne s'efface en montant, la nouvelle arrive par en dessous, élément après élément
      legs.forEach((x, k) => {
        const e = k - p, o = clamp(1 - (Math.abs(e) - 0.1) / 0.36, 0, 1);
        if (o === 0 && x.dataset.o === '0') return;
        x.dataset.o = o; x.style.visibility = o ? 'visible' : 'hidden';
        [...x.children].forEach((y, n) => { const r = clamp(o * (1 + n * 0.22) - n * 0.22, 0, 1); y.style.opacity = r; y.style.transform = calm ? '' : `translateY(${(Math.sign(e) * (1 - r) * 16).toFixed(1)}px)`; });
      });
      const i = Math.min(Math.floor(p), C.length - 1), j = Math.min(i + 1, C.length - 1);
      const pres = Math.round(p);
      if (pres !== actif) choisir(pres);
      // on reste un moment sur chaque chapitre, puis le globe tourne vers le suivant
      let f = clamp((p - i - 0.08) / 0.84, 0, 1); f = f * f * (3 - 2 * f);
      const [la, lo] = C[i].vue, [lb, lp] = C[j].vue;
      const dl = ((lp - lo + 540) % 360) - 180;
      if (visee === null || Math.abs(vise - visee) > 0.04) { if (libre) { libre = false; dLon -= Math.round(dLon / (2 * Math.PI)) * 2 * Math.PI; } visee = vise; }
      if (libre) {
        // l'élan continue un peu après le geste
        if (!tire) { dLat += vLat * dt; dLon += vLon * dt; const k = Math.exp(-dt / 260); vLat *= k; vLon *= k; }
      } else { const k = Math.exp(-dt / 270); dLat *= k; dLon *= k; vLat = vLon = 0; }
      latBase = (la + (lb - la) * f) * rad;
      dLat = clamp(latBase + dLat, -1.3, 1.3) - latBase;
      const lat = latBase + dLat;
      const lon = (lo + dl * f) * rad + dLon;   // pas de balancement permanent : au repos rien ne bouge, donc rien ne scintille
      const vol = calm ? 1 : 1 - Math.sin(f * Math.PI) * 0.16;   // entre deux chapitres, le globe prend un peu de recul
      if (G) G.dessine(carte(i), carte(j), f, lat, lon, vol);
      const bouge = !!tire || Math.abs(vise - lisse) > 0.001 || Math.abs(vLat) + Math.abs(vLon) > 1e-6 || (!libre && Math.abs(dLat) + Math.abs(dLon) > 0.001);
      // les noms de lieux suivent la rotation
      const S = cote, R = 0.44 * vol * S, ppp = devicePixelRatio || 1, cale = (a) => (bouge ? a : Math.round(a * ppp) / ppp), cs = Math.cos(lat), sn = Math.sin(lat), stable = f < 0.08 || f > 0.92;
      C[actif].lieux.forEach(([, a, b], k) => {
        const e = noms.children[k]; if (!e) return;
        const d = b * rad - (G ? lon : C[actif].vue[1] * rad);
        const x = Math.cos(a * rad) * Math.sin(d), y1 = Math.sin(a * rad), z1 = Math.cos(a * rad) * Math.cos(d);
        const c0 = G ? cs : Math.cos(C[actif].vue[0] * rad), s0 = G ? sn : Math.sin(C[actif].vue[0] * rad);
        const y = y1 * c0 - z1 * s0, z = y1 * s0 + z1 * c0;
        e.style.transform = `translate(${cale(S / 2 + x * R).toFixed(2)}px,${cale(S / 2 - y * R).toFixed(2)}px)`;
        e.style.opacity = stable && z > 0.3 ? 1 : 0;
      });
      if (vu && !document.hidden && bouge) raf = requestAnimationFrame(image);
    }
    const relance = () => { if (!raf) raf = requestAnimationFrame(image); };
    const retaille = () => { caler(); relance(); };
    const oeil = new IntersectionObserver((e) => { vu = e[0].isIntersecting; if (vu) relance(); });
    oeil.observe(voy);
    addEventListener('scroll', relance, { passive: true });
    addEventListener('resize', retaille);
    const mesure = new ResizeObserver(retaille); mesure.observe(scene);   // la taille du texte change aussi celle du globe
    document.addEventListener('visibilitychange', relance);
    /* Tourner le globe : deux doigts sur le pavé tactile (ou la molette) quand la souris est sur le disque, ou en le
       tirant. À côté, au-dessus, en dessous, dans les coins : la page défile normalement. */
    const surLeGlobe = (e) => { const r = canvas.getBoundingClientRect(), R = r.width * 0.44; return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) <= R ? R : 0; };
    const tourner = (dx, dy, R) => { dLon -= dx / R; dLat += dy / R; libre = true; relance(); };   // la surface suit les doigts
    canvas.addEventListener('pointerdown', (e) => {
      if (!surLeGlobe(e)) return;
      tire = [e.clientX, e.clientY, performance.now()]; vLat = vLon = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('tenu');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!tire) { if (e.pointerType === 'mouse') canvas.classList.toggle('dessus', !!surLeGlobe(e)); return; }
      const R = canvas.clientWidth * 0.44, dx = e.clientX - tire[0], dy = e.clientY - tire[1], t1 = performance.now(), dt = Math.max(8, t1 - tire[2]);
      vLon = vLon * 0.5 - (dx / R / dt) * 0.5; vLat = vLat * 0.5 + (dy / R / dt) * 0.5;
      tire = [e.clientX, e.clientY, t1]; tourner(dx, dy, R);
    });
    const lacher = () => { if (tire && performance.now() - tire[2] > 80) vLat = vLon = 0; tire = null; canvas.classList.remove('tenu'); relance(); };
    canvas.addEventListener('pointerup', lacher);
    canvas.addEventListener('pointercancel', lacher);
    // Un même geste garde son rôle jusqu'au bout : commencé à côté, il continue de faire défiler la page même si le globe
    // arrive sous la souris ; commencé sur le globe, il le fait tourner jusqu'à la fin de l'élan.
    let geste = null, dernier = 0, ici = [0, 0];
    canvas.addEventListener('wheel', (e) => {
      const R = surLeGlobe(e), bouge = Math.hypot(e.clientX - ici[0], e.clientY - ici[1]) > 4;
      if (performance.now() - dernier > 160 || (bouge && geste === 'page')) geste = null;
      if (!geste) geste = R && e.cancelable ? 'globe' : 'page';
      if (geste !== 'globe') return;
      if (e.cancelable) e.preventDefault();
      if (e.ctrlKey) return;   // écarter les doigts : ne pas agrandir toute la page
      const u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      vLat = vLon = 0; tourner(-e.deltaX * u, -e.deltaY * u, R || canvas.clientWidth * 0.44);
    }, { passive: false });
    const suivreGeste = (e) => { if (e.target !== canvas) geste = 'page'; dernier = performance.now(); ici = [e.clientX, e.clientY]; };
    addEventListener('wheel', suivreGeste, { passive: true });
    const aller = (i, doux = true) => {
      const barre = parseFloat(getComputedStyle(voy.querySelector('.voy-stage')).top) || 0;
      scrollTo({ top: scrollY + voy.getBoundingClientRect().top - barre + i * steps[0].getBoundingClientRect().height, behavior: doux && !calm ? 'smooth' : 'instant' });
    };
    rail.forEach((b) => b.addEventListener('click', () => aller(+b.dataset.i)));
    const i0 = C.findIndex((c) => c.n === depart);
    if (i0 > 0) requestAnimationFrame(() => aller(i0, false));
    relance();
    stop = () => {
      cancelAnimationFrame(raf); raf = 1; vu = false; oeil.disconnect(); mesure.disconnect(); G?.fin();
      removeEventListener('scroll', relance); removeEventListener('resize', retaille); removeEventListener('wheel', suivreGeste); document.removeEventListener('visibilitychange', relance);
    };
  }

  /* ---------- l'adresse décide de ce qu'on montre ---------- */
  function lire(h) {
    let r = /^eco-(\d+)-(\d+)$/.exec(h);
    if (r) { const m = D.modules[0], t = m.themes.find((x) => x.n === +r[1]); return t ? { m, t, c: +r[2] } : { m }; }
    r = /^m(\d+)(?:-t(\d+)(?:-c(\d+))?)?$/.exec(h);
    if (!r) return {};
    const m = D.modules.find((x) => x.n === +r[1]);
    const t = m?.themes.find((x) => x.n === +r[2] && x.nb);
    return { m, t, c: +r[3] || 0 };
  }
  let ou = null;
  function montrer(defile) {
    const h = location.hash.slice(1), { m, t, c } = lire(h);
    const cle = t ? `v${m.n}-${t.n}-${c}` : m ? `t${m.n}` : 'g';
    if (cle === ou) return;
    stop(); ou = cle;
    box.dataset.vue = t ? 'voyage' : m ? 'themes' : 'modules';
    // « Programme » : le vrai bouton du fil, pour revenir d'un clic au choix des modules
    const miettes = [m || t ? '<a class="pc-prog-b" href="#parcours"><svg viewBox="0 0 28 10" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M28 5H1M5.2 1 1 5l4.2 4"/></svg>Programme</a>' : '', m ? (t ? `<a href="#m${m.n}">Module ${m.n}</a>` : `<span>Module ${m.n}</span>`) : '', t ? `<span>${t.eco ? 'Éco' : `Thème ${t.n}`}</span>` : ''].filter(Boolean);
    fil.innerHTML = miettes.join('<em>›</em>');
    box.querySelector('h2').textContent = t ? t.titre : m ? m.titre : 'Le programme';
    box.querySelector('.pc-sous').textContent = t ? 'Fais défiler pour passer d\'un chapitre à l\'autre.' : m ? 'Choisis un thème sur la frise du temps.' : 'Choisis un module.';
    if (t) voyage(m, t, c); else if (m) themes(m); else modules();
    if (defile && !(t && c > 1)) box.scrollIntoView({ behavior: calm ? 'instant' : 'smooth' });
  }
  addEventListener('hashchange', () => { if (/^#?(parcours|programme|m\d|eco-)/.test(location.hash) || !location.hash) montrer(!!location.hash); });
  montrer(false);
  if (/^#(parcours|programme|m\d|eco-)/.test(location.hash)) addEventListener('load', () => { const { t, c } = lire(location.hash.slice(1)); if (!(t && c > 1)) box.scrollIntoView({ behavior: 'instant' }); });
})();

/* ---------- le ciel du haut de page : les nuages glissent un peu avec la souris et le défilement ---------- */
(() => {
  const plans = [...document.querySelectorAll('.vue i')];
  if (!plans.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let mx = 0, my = 0, x = 0, y = 0, raf = 0;
  const bouge = () => {
    raf = 0; x += (mx - x) * 0.07; y += (my - y) * 0.07;
    for (const n of plans) { const p = +n.dataset.p; n.style.setProperty('--x', `${(-x * p * 26).toFixed(1)}px`); n.style.setProperty('--y', `${(-y * p * 14 + scrollY * p * 0.22).toFixed(1)}px`); }
    if (Math.abs(mx - x) + Math.abs(my - y) > 0.002) relance();
  };
  const relance = () => { if (!raf && scrollY < innerHeight * 1.4) raf = requestAnimationFrame(bouge); };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; relance(); }, { passive: true });
  addEventListener('scroll', relance, { passive: true });
  relance();
})();
