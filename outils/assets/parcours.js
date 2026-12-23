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
  const img = (n, p) => `assets/parcours/${n}${p ? '-p' : ''}.webp`;
  const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  let stop = () => {};

  /* ---------- 1. les modules : de grandes cartes, un événement par module, qu'on fait défiler naturellement ---------- */
  
  function modules() {
    view.innerHTML = `<div class="mods">${D.modules.map((m) => `
      <a class="mod" href="#m${m.n}">
        <span class="mod-img${m.photo ? '' : ' sans'}">${m.photo ? `<img src="assets/parcours/${m.photo}" alt="" loading="lazy" draggable="false">` : ''}<span class="mod-annee">${esc(m.annee)}</span>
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
    const carte = (t, style = '') => `
      <${t.nb ? `a href="#m${m.n}-t${t.n}"` : 'div'} class="th${t.nb ? '' : ' todo'}" style="${style}">
        ${t.visuel ? `<img src="${img(t.visuel, true)}" alt="" width="720" height="720">` : ''}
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

  /* ---------- 3. le globe : une sphère dessinée par la carte graphique ---------- */
  function globe(canvas) {
    const gl = !window.HGG_SANS_3D && canvas.getContext('webgl', { premultipliedAlpha: true, antialias: true });
    if (!gl) return null;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D A,B;uniform float mixe,lat0,lon0,px;
      void main(){vec2 q=v/.88;float d=dot(q,q);
        if(d>1.){float h=sqrt(d)-1.;float a=max(0.,1.-h/.135);a*=a*.55;gl_FragColor=vec4(vec3(.45,.66,1.)*a,a);return;}
        float z=sqrt(1.-d),c=cos(lat0),s=sin(lat0);float y=q.y*c+z*s,z1=-q.y*s+z*c;
        vec2 uv=vec2((lon0+atan(q.x,z1))/6.2831853+.5,.5-asin(clamp(y,-1.,1.))/3.14159265);
        vec3 col=mix(texture2D(A,uv).rgb,texture2D(B,uv).rgb,mixe);
        float l=.62+.66*max(0.,dot(vec3(q,z),vec3(-.45,.45,.77)));
        col=col*l+vec3(.36,.6,1.)*pow(1.-z,2.4);
        float a=clamp((1.-sqrt(d))/px,0.,1.);gl_FragColor=vec4(col*a,a);}`));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {}; for (const k of ['A', 'B', 'mixe', 'lat0', 'lon0', 'px']) U[k] = gl.getUniformLocation(prog, k);
    gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
    const TEX = {};
    const texture = (nom) => {
      if (TEX[nom]) return TEX[nom];
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 34, 66, 255]));
      const o = TEX[nom] = { t, ok: false };
      const i = new Image();
      i.src = img(nom);
      // l'image est décodée à part avant d'être posée : pas d'à-coup pendant le défilement
      i.decode().then(() => {
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        o.ok = true; o.pret?.();
      }).catch(() => {});
      return o;
    };
    return {
      charge: texture,
      dessine(a, b, m, lat, lon) {
        const S = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
        if (!S) return;
        if (canvas.width !== S) { canvas.width = canvas.height = S; gl.viewport(0, 0, S, S); }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture(a).t);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texture(b).t);
        gl.uniform1f(U.mixe, m); gl.uniform1f(U.lat0, lat); gl.uniform1f(U.lon0, lon); gl.uniform1f(U.px, 3 / S);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      fin() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
  }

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
      <div class="voy-act"><a class="voy-lire rev" href="${c.href}">Lire la fiche<svg viewBox="0 0 24 10" aria-hidden="true"><path d="M0 5h23M18.8 1 23 5l-4.2 4"/></svg></a>${c.ess ? `<a class="voy-ess rev" href="${c.ess.href}">L'essentiel <b>${c.ess.n}</b></a>` : ''}</div>
      <p class="voy-dl">${c.pdf ? `<a href="${c.pdf}" download title="Prête à imprimer">↓ PDF</a>` : ''}<a href="${c.html}" download title="Interactive, s'ouvre dans le navigateur">↓ HTML</a></p>
      ${c.liens.length ? `<p class="voy-liens">${c.liens.map((l) => `<a href="#${l.h}">${esc(l.t)}</a>`).join('')}</p>` : ''}`;
    view.innerHTML = `<div class="voy">
      <div class="voy-stage">
        <div class="voy-scene">
          <span class="voy-orbite" aria-hidden="true"></span>
          <canvas class="voy-globe" aria-hidden="true"></canvas>
          <img class="voy-fixe" alt="" draggable="false">
          <div class="voy-noms" aria-hidden="true"></div>
          <figure class="voy-courbe"></figure>
        </div>
        ${C.map((c) => `<article class="voy-tx${c.todo ? ' todo' : ''}">
          <small>${t.eco ? 'Éco · ' : ''}Chapitre ${c.n}${t.total ? ` sur ${t.total}` : ''}</small>
          ${c.epoque ? `<p class="voy-ep">${esc(c.epoque)}</p>` : ''}
          <h3>${c.todo ? esc(c.titre) : `<a class="rev" href="${c.href}">${esc(c.titre)}</a>`}</h3>
          ${c.stats ? `<p class="voy-st">${esc(c.stats)}</p>` : ''}
          ${bouton(c)}
        </article>`).join('')}
        <div class="voy-leg"></div>
        <nav class="voy-rail" aria-label="Aller à un chapitre">${C.map((c, i) => `<button type="button" data-i="${i}" aria-label="Chapitre ${c.n} : ${esc(c.titre)}"><i></i><span>${esc(c.court)}</span></button>`).join('')}</nav>
      </div>
      <div class="voy-pas" aria-hidden="true">${'<div class="voy-step"></div>'.repeat(C.length)}</div>
    </div>`;
    const voy = view.firstElementChild, steps = [...voy.querySelectorAll('.voy-step')], textes = [...voy.querySelectorAll('.voy-tx')], scene = voy.querySelector('.voy-scene');
    const canvas = voy.querySelector('canvas'), fixe = voy.querySelector('.voy-fixe'), noms = voy.querySelector('.voy-noms');
    const courbe = voy.querySelector('.voy-courbe'), leg = voy.querySelector('.voy-leg'), rail = [...voy.querySelectorAll('.voy-rail button')];
    const G = globe(canvas);
    if (!G) voy.classList.add('sans3d');
    // un chapitre « courbe » garde le globe du voisin derrière lui, en transparence
    const carte = (i) => C[i].courbe ? (C[i - 1] && !C[i - 1].courbe ? C[i - 1].visuel : C[i + 1] && !C[i + 1].courbe ? C[i + 1].visuel : 'globe') : C[i].visuel;
    // toutes les cartes du thème sont préparées dès l'arrivée
    if (G) C.forEach((c, k) => { const o = G.charge(carte(k)); if (!o.ok) o.pret = () => relance(); });
    const rad = Math.PI / 180;
    let actif = -1, raf = 0, vu = true, tour = 0, tire = null, dLat = 0, dLon = 0, t0 = performance.now(), lisse = null, avant = 0;
    // libre : l'élève tourne le globe lui-même ; il reste où on l'a mis jusqu'à ce que la page défile vers un autre chapitre
    let libre = false, balance = 1, vLat = 0, vLon = 0, latBase = 0, visee = null;

    function choisir(i) {
      actif = i;
      const c = C[i];
      rail.forEach((b, k) => b.setAttribute('aria-current', k === i));
      // le texte du chapitre prend la place du précédent, toujours à hauteur du globe
      textes.forEach((x, k) => { x.classList.toggle('on', k === i); x.classList.toggle('avant', k < i); });
      leg.innerHTML = c.courbe ? '' : `${legende(c.legende)}${c.note ? `<p>${esc(c.note)}</p>` : ''}`;
      noms.innerHTML = c.courbe ? '' : c.lieux.map(([n, , , cote]) => `<span class="${cote || ''}"><b>${esc(n)}</b></span>`).join('');
      courbe.innerHTML = c.courbe ? COURBES[c.visuel]() : '';
      scene.classList.toggle('courbe', !!c.courbe);
      if (!G) fixe.src = img(carte(i), true);
      // l'adresse suit le chapitre affiché, sans écraser un lien qu'on vient de cliquer vers un autre endroit
      if (location.hash.startsWith(`#m${m.n}-t${t.n}`)) history.replaceState(history.state, '', `#m${m.n}-t${t.n}-c${c.n}`);
    }
    function image(now) {
      raf = 0;
      const h = steps[0].offsetHeight, haut = steps[0].getBoundingClientRect().top;
      const vise = clamp((scene.parentNode.getBoundingClientRect().top - haut) / h, 0, C.length - 1);
      const dt = Math.min(64, avant ? now - avant : 16); avant = now;
      lisse = lisse === null || calm || Math.abs(vise - lisse) > 2.5 ? vise : lisse + (vise - lisse) * (1 - Math.exp(-dt / 140));
      const p = lisse;
      const i = Math.min(Math.floor(p), C.length - 1), j = Math.min(i + 1, C.length - 1);
      const pres = Math.round(p);
      if (pres !== actif) choisir(pres);
      // on reste un moment sur chaque chapitre, puis le globe tourne vers le suivant
      let f = clamp((p - i - 0.2) / 0.6, 0, 1); f = f * f * (3 - 2 * f);
      const [la, lo] = C[i].vue, [lb, lp] = C[j].vue;
      const dl = ((lp - lo + 540) % 360) - 180;
      if (visee === null || Math.abs(vise - visee) > 0.04) { if (libre) { libre = false; dLon -= Math.round(dLon / (2 * Math.PI)) * 2 * Math.PI; } visee = vise; }
      if (libre) {
        // l'élan continue un peu après le geste
        if (!tire) { dLat += vLat * dt; dLon += vLon * dt; const k = Math.exp(-dt / 260); vLat *= k; vLon *= k; }
      } else { const k = Math.exp(-dt / 270); dLat *= k; dLon *= k; vLat = vLon = 0; }
      balance += ((libre ? 0 : 1) - balance) * (1 - Math.exp(-dt / 500));
      tour = calm ? 0 : Math.sin((now - t0) / 4200) * 0.14 * balance;
      latBase = (la + (lb - la) * f) * rad;
      dLat = clamp(latBase + dLat, -1.3, 1.3) - latBase;
      const lat = latBase + dLat;
      const lon = (lo + dl * f) * rad + dLon + tour;
      if (!calm) scene.style.setProperty('--vol', `${1 - Math.sin(f * Math.PI) * 0.16}`);
      if (G) G.dessine(carte(i), carte(j), f, lat, lon);
      // les noms de lieux suivent la rotation
      const S = canvas.clientWidth || scene.clientWidth, cs = Math.cos(lat), sn = Math.sin(lat), stable = f < 0.06 || f > 0.94;
      C[actif].lieux.forEach(([, a, b], k) => {
        const e = noms.children[k]; if (!e) return;
        const d = b * rad - (G ? lon : C[actif].vue[1] * rad);
        const x = Math.cos(a * rad) * Math.sin(d), y1 = Math.sin(a * rad), z1 = Math.cos(a * rad) * Math.cos(d);
        const c0 = G ? cs : Math.cos(C[actif].vue[0] * rad), s0 = G ? sn : Math.sin(C[actif].vue[0] * rad);
        const y = y1 * c0 - z1 * s0, z = y1 * s0 + z1 * c0;
        e.style.transform = `translate(${(0.5 + x * 0.44) * S}px,${(0.5 - y * 0.44) * S}px)`;
        e.style.opacity = stable && z > 0.3 ? 1 : 0;
      });
      if (vu && !document.hidden && (!calm || Math.abs(vise - lisse) > 0.001 || Math.abs(vLat) + Math.abs(vLon) > 1e-6 || (!libre && Math.abs(dLat) + Math.abs(dLon) > 0.001))) raf = requestAnimationFrame(image);
    }
    const relance = () => { if (!raf) raf = requestAnimationFrame(image); };
    const oeil = new IntersectionObserver((e) => { vu = e[0].isIntersecting; if (vu) relance(); });
    oeil.observe(voy);
    addEventListener('scroll', relance, { passive: true });
    addEventListener('resize', relance);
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
      scrollTo({ top: scrollY + voy.getBoundingClientRect().top - barre + i * steps[0].offsetHeight, behavior: doux && !calm ? 'smooth' : 'instant' });
    };
    rail.forEach((b) => b.addEventListener('click', () => aller(+b.dataset.i)));
    const i0 = C.findIndex((c) => c.n === depart);
    if (i0 > 0) requestAnimationFrame(() => aller(i0, false));
    relance();
    stop = () => {
      cancelAnimationFrame(raf); raf = 1; vu = false; oeil.disconnect(); G?.fin();
      removeEventListener('scroll', relance); removeEventListener('resize', relance); removeEventListener('wheel', suivreGeste); document.removeEventListener('visibilitychange', relance);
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
  const nuages = [...document.querySelectorAll('.ciel3d img[data-p]')];
  if (!nuages.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let mx = 0, my = 0, x = 0, y = 0, raf = 0;
  const bouge = () => {
    raf = 0; x += (mx - x) * 0.07; y += (my - y) * 0.07;
    for (const n of nuages) { const p = +n.dataset.p; n.style.setProperty('--x', `${(x * p * 46).toFixed(1)}px`); n.style.setProperty('--y', `${(y * p * 22 + scrollY * p * 0.22).toFixed(1)}px`); }
    if (Math.abs(mx - x) + Math.abs(my - y) > 0.002) relance();
  };
  const relance = () => { if (!raf && scrollY < innerHeight * 1.4) raf = requestAnimationFrame(bouge); };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; relance(); }, { passive: true });
  addEventListener('scroll', relance, { passive: true });
  relance();
})();

/* ---------- l'arrivée sur le site : on traverse les nuages jusqu'au ciel clair ---------- */
window.HGG_ARRIVEE = (pret) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pret(); return; }
  // image, position autour du centre (en largeur et hauteur d'écran), taille (largeur d'écran), distance
  const CIEL = [[5, 0.02, 0.34, 1.5, 3.2], [3, -0.22, -0.16, 0.2, 3], [3, 0.26, -0.04, 0.16, 2.8], [1, -0.34, 0.2, 0.62, 2.4], [4, 0.36, 0.22, 0.6, 2.1],
    [2, -0.18, -0.26, 0.7, 1.75], [1, 0.34, -0.2, 0.52, 1.45], [4, -0.36, 0.08, 0.6, 1.15], [2, 0.2, 0.3, 0.85, 0.9], [1, -0.22, 0.34, 0.7, 0.7]];
  const v = document.createElement('div');
  v.className = 'arrivee';
  v.innerHTML = CIEL.map(([n]) => `<img src="assets/parcours/nuage-${n}.webp" alt="">`).join('') + '<b>L\'HGG</b>';
  document.body.appendChild(v);
  const nuages = [...v.querySelectorAll('img')], marque = v.querySelector('b');
  const DUREE = 2500, doux = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  let t0 = 0, raf = 0, fini = false;
  function image(now) {
    if (!t0) t0 = now;
    const t = now - t0, avance = 2.9 * doux(t / DUREE), W = v.clientWidth, H = v.clientHeight, base = Math.max(W, H * 0.9);
    nuages.forEach((e, i) => {
      const [, x, y, l, d] = CIEL[i], reste = d - avance;
      if (reste < 0.06) { e.style.opacity = 0; return; }
      const k = Math.min(d / reste, 9), w = l * base;
      e.style.width = `${w}px`; e.style.zIndex = Math.round(100 - d * 20);
      e.style.opacity = Math.min(1, (reste - 0.06) / 0.4);
      e.style.transform = `translate(-50%,-50%) translate(${x * W * k}px,${y * H * k}px) scale(${k})`;
    });
    marque.style.opacity = 1 - doux((t - 500) / 800);
    marque.style.transform = `scale(${1 + doux(t / 1400) * 0.25})`; marque.style.zIndex = 200;
    v.style.opacity = 1 - doux((t - DUREE + 650) / 650);
    if (t >= DUREE) fin(); else raf = requestAnimationFrame(image);
  }
  const fin = () => {
    if (fini) return; fini = true; cancelAnimationFrame(raf); pret(); removeEventListener('keydown', passer);
    const o = getComputedStyle(v).opacity;
    v.animate([{ opacity: o }, { opacity: 0 }], { duration: o > 0.05 ? 300 : 1, fill: 'forwards' }).onfinish = () => v.remove();
  };
  const passer = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); fin(); } };
  v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
  setTimeout(pret, 280); // l'écran d'entrée se ferme derrière le ciel
  setTimeout(() => { if (!fini) { v.addEventListener('click', fin); addEventListener('keydown', passer); } }, 400);
  setTimeout(fin, DUREE + 1500); // filet : un onglet en arrière-plan ne dessine plus
  Promise.all(nuages.map((n) => n.decode().catch(() => {}))).then(() => { raf = requestAnimationFrame(image); });
};
