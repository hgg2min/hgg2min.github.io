// Accueil : accès aux fiches en trois temps. Les modules (galerie illustrée), les thèmes d'un module (frise),
// puis les chapitres d'un thème (un voyage au défilement autour d'un globe). L'adresse retient l'endroit :
// #m1 (thèmes du module 1), #m1-t1 (voyage du thème 1), #m1-t1-c5 (chapitre 5).
(() => {
  const box = document.getElementById('parcours');
  if (!box) return;
  const D = JSON.parse(document.getElementById('parcours-data').textContent);
  const view = box.querySelector('.pc-view'), fil = box.querySelector('.pc-fil');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const img = (n, p) => `assets/parcours/${n}${p ? '-p' : ''}.webp`;
  const pl = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  let stop = () => {};

  /* ---------- 1. les modules : une galerie de couvertures illustrées ---------- */
  let courant = 0;
  function modules() {
    const M = D.modules;
    view.innerHTML = `<div class="gal" tabindex="0" role="listbox" aria-label="Choisir un module">${M.map((m, i) => `
      <a class="gal-c" href="#m${m.n}" data-i="${i}" role="option">
        <span class="gal-img"><img src="${img(m.visuel, true)}" alt="" width="720" height="720" draggable="false"></span>
        <span class="gal-tx"><small>Module ${m.n}</small><b>${esc(m.titre)}</b><i>${m.nb ? pl(m.nb, 'fiche') : 'Bientôt'}</i></span>
      </a>`).join('')}</div>
      <div class="gal-nav"><button type="button" class="fl" data-d="-1" aria-label="Module précédent">←</button>
        <div class="gal-pts">${M.map((m, i) => `<button type="button" data-i="${i}" aria-label="Module ${m.n}"></button>`).join('')}</div>
        <button type="button" class="fl" data-d="1" aria-label="Module suivant">→</button></div>`;
    const gal = view.querySelector('.gal'), cards = [...gal.children], n = cards.length;
    const place = (drag = 0) => {
      const w = cards[0].offsetWidth, ecart = Math.min(w * 0.78, (gal.clientWidth - w * 0.6) / 2);
      cards.forEach((c, i) => {
        let d = i - courant; if (d > n / 2) d -= n; if (d < -n / 2 + (n % 2 ? 0 : 1)) d += n;
        const a = Math.abs(d), x = d > 1 ? ecart * (1 + (d - 1) * 0.55) : d < -1 ? -ecart * (1 + (-d - 1) * 0.55) : d * ecart;
        c.style.transform = `translateX(calc(-50% + ${x + drag}px)) scale(${1 - Math.min(a, 2) * 0.17}) rotateY(${-clamp(d, -1, 1) * 14}deg)`;
        c.style.zIndex = 10 - a * 2 + (d > 0 ? 0 : 1);
        c.style.opacity = a > 1 ? 0.55 : 1;
        c.classList.toggle('on', d === 0); c.setAttribute('aria-selected', d === 0);
      });
      view.querySelectorAll('.gal-pts button').forEach((b, i) => b.setAttribute('aria-current', i === courant));
    };
    const go = (i) => { courant = ((i % n) + n) % n; place(); };
    view.querySelectorAll('.gal-nav .fl').forEach((b) => b.addEventListener('click', () => go(courant + +b.dataset.d)));
    view.querySelectorAll('.gal-pts button').forEach((b) => b.addEventListener('click', () => go(+b.dataset.i)));
    let x0 = null, bouge = 0;
    gal.addEventListener('pointerdown', (e) => { x0 = e.clientX; bouge = 0; });
    const move = (e) => { if (x0 === null) return; bouge = e.clientX - x0; if (Math.abs(bouge) > 6) { gal.classList.add('tire'); place(bouge * 0.6); } };
    const up = () => { if (x0 === null) return; x0 = null; gal.classList.remove('tire'); if (Math.abs(bouge) > 50) go(courant - Math.sign(bouge)); else place(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    // un clic sur une couverture de côté la ramène au centre ; au centre, il ouvre le module
    cards.forEach((c, i) => c.addEventListener('click', (e) => {
      if (Math.abs(bouge) > 8) { e.preventDefault(); return; }
      if (i !== courant && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(i); }
    }));
    let roue = 0, repos = 0;
    gal.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (performance.now() < repos) return;
      roue += e.deltaX;
      if (Math.abs(roue) > 60) { go(courant + Math.sign(roue)); roue = 0; repos = performance.now() + 420; }
    }, { passive: false });
    gal.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') go(courant + 1); else if (e.key === 'ArrowLeft') go(courant - 1);
      else if (e.key === 'Enter' && e.target === gal) location.hash = `m${M[courant].n}`; else return;
      e.preventDefault();
    });
    addEventListener('resize', place);
    place();
    stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('resize', place); };
  }

  /* ---------- 2. les thèmes d'un module : sur une frise quand ils sont datés ---------- */
  function themes(m) {
    const dates = m.themes.filter((t) => t.de);
    // frise schématique : les périodes les plus étudiées ont plus de place que l'échelle stricte ne leur en donnerait
    const REPERES = [[1870, 0], [1913, 17], [1945, 40], [1991, 69], [2027, 100]];
    const pos = (an) => {
      const a = clamp(an, REPERES[0][0], REPERES.at(-1)[0]), i = Math.max(1, REPERES.findIndex((r) => r[0] >= a));
      const [x0, y0] = REPERES[i - 1], [x1, y1] = REPERES[i];
      return y0 + ((a - x0) / (x1 - x0)) * (y1 - y0);
    };
    const carte = (t, style = '') => `
      <${t.nb ? `a href="#m${m.n}-t${t.n}"` : 'div'} class="th${t.eco ? ' eco' : ''}${t.nb ? '' : ' todo'}" style="${style}">
        ${t.visuel ? `<img src="${img(t.visuel, true)}" alt="" width="720" height="720" loading="lazy">` : ''}
        <span class="th-tx"><small>${t.eco ? 'En parallèle de tous les thèmes' : `Thème ${t.n}`}${t.periode ? ` · ${esc(t.periode)}` : ''}</small><b>${esc(t.titre)}</b>
        <i>${t.nb ? `${pl(t.nb, 'fiche')} →` : 'À venir'}</i></span>
      </${t.nb ? 'a' : 'div'}>`;
    const officiel = m.themes.some((t) => t.points.length) ? `<details class="pc-prog"><summary>Au programme officiel</summary>${m.themes.map((t) => `<h4>${t.eco ? '' : `Thème ${t.n} · `}${esc(t.titre)}</h4><ul>${t.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`).join('')}</details>` : '';
    let corps;
    if (dates.length) {
      const hgg = dates.filter((t) => !t.eco), eco = dates.filter((t) => t.eco);
      // deux thèmes d'HGG qui se suivent ne se chevauchent pas sur la frise
      let fin = 0;
      const rangee = (L) => L.map((t) => { const g = Math.max(pos(t.de), fin + 0.6), w = Math.max(pos(t.a) - g, 22); fin = g + w; return carte(t, `--g:${Math.min(g, 100 - w)}%;--w:${w}%`); }).join('');
      const h = rangee(hgg); fin = 0;
      const autres = m.themes.filter((t) => !t.de);
      corps = `<div class="frise">
        <div class="frise-r">${h}</div>
        <div class="frise-axe" aria-hidden="true">${[1870, 1913, 1945, 1991].map((a) => `<span style="left:${pos(a)}%">${a}</span>`).join('')}<span class="fin">aujourd'hui</span></div>
        ${eco.length ? `<div class="frise-r">${rangee(eco)}</div>` : ''}
      </div>${autres.length ? `<div class="th-grid">${autres.map((t) => carte(t)).join('')}</div>` : ''}`;
    } else corps = `<div class="th-grid">${m.themes.map((t) => carte(t)).join('')}</div>`;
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
        vec2 uv=vec2(fract((lon0+atan(q.x,z1))/6.2831853+.5),.5-asin(clamp(y,-1.,1.))/3.14159265);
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
      i.onload = () => {
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
        for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        o.ok = true;
      };
      i.src = img(nom);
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
      <div class="voy-act"><a class="voy-lire rev" href="${c.href}">Lire la fiche</a>${c.ess ? `<a class="voy-ess rev" href="${c.ess.href}">L'essentiel <b>${c.ess.n}</b></a>` : ''}</div>
      <p class="voy-dl">${c.pdf ? `<a href="${c.pdf}" download title="Prête à imprimer">⬇ PDF</a>` : ''}<a href="${c.html}" download title="Interactive, s'ouvre dans le navigateur">⬇ HTML</a></p>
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
        <div class="voy-leg"></div>
        <nav class="voy-rail" aria-label="Aller à un chapitre">${C.map((c, i) => `<button type="button" data-i="${i}" aria-label="Chapitre ${c.n} : ${esc(c.titre)}"><i></i><span>${esc(c.court)}</span></button>`).join('')}</nav>
      </div>
      <div class="voy-pas">${C.map((c) => `
        <article class="voy-step${c.todo ? ' todo' : ''}" data-c="${c.n}">
          <div class="voy-tx">
            <small>${t.eco ? 'Éco · ' : ''}Chapitre ${c.n}${t.total ? ` sur ${t.total}` : ''}</small>
            ${c.epoque ? `<p class="voy-ep">${esc(c.epoque)}</p>` : ''}
            <h3>${c.todo ? esc(c.titre) : `<a class="rev" href="${c.href}">${esc(c.titre)}</a>`}</h3>
            ${c.stats ? `<p class="voy-st">${esc(c.stats)}</p>` : ''}
            ${bouton(c)}
          </div>
        </article>`).join('')}</div>
    </div>`;
    const voy = view.firstElementChild, steps = [...voy.querySelectorAll('.voy-step')], scene = voy.querySelector('.voy-scene');
    const canvas = voy.querySelector('canvas'), fixe = voy.querySelector('.voy-fixe'), noms = voy.querySelector('.voy-noms');
    const courbe = voy.querySelector('.voy-courbe'), leg = voy.querySelector('.voy-leg'), rail = [...voy.querySelectorAll('.voy-rail button')];
    const G = globe(canvas);
    if (!G) voy.classList.add('sans3d');
    // un chapitre « courbe » garde le globe du voisin derrière lui, en transparence
    const carte = (i) => C[i].courbe ? (C[i - 1] && !C[i - 1].courbe ? C[i - 1].visuel : C[i + 1] && !C[i + 1].courbe ? C[i + 1].visuel : 'globe') : C[i].visuel;
    const rad = Math.PI / 180;
    let actif = -1, raf = 0, vu = true, tour = 0, tire = null, dLat = 0, dLon = 0, t0 = performance.now();

    function choisir(i) {
      actif = i;
      const c = C[i];
      rail.forEach((b, k) => b.setAttribute('aria-current', k === i));
      steps.forEach((s, k) => s.classList.toggle('on', k === i));
      leg.innerHTML = c.courbe ? '' : `${c.legende.map(([col, tx]) => `<span><i style="background:${col}"></i>${esc(tx)}</span>`).join('')}${c.note ? `<p>${esc(c.note)}</p>` : ''}`;
      noms.innerHTML = c.courbe ? '' : c.lieux.map(([n, , , cote]) => `<span class="${cote || ''}"><b>${esc(n)}</b></span>`).join('');
      courbe.innerHTML = c.courbe ? COURBES[c.visuel]() : '';
      scene.classList.toggle('courbe', !!c.courbe);
      if (!G) fixe.src = img(carte(i), true);
      else [i - 1, i, i + 1].forEach((k) => C[k] && G.charge(carte(k)));
      // l'adresse suit le chapitre affiché, sans écraser un lien qu'on vient de cliquer vers un autre endroit
      if (location.hash.startsWith(`#m${m.n}-t${t.n}`)) history.replaceState(history.state, '', `#m${m.n}-t${t.n}-c${c.n}`);
    }
    function image(now) {
      raf = 0;
      const h = steps[0].offsetHeight, haut = steps[0].getBoundingClientRect().top;
      const p = clamp((scene.parentNode.getBoundingClientRect().top - haut) / h, 0, C.length - 1);
      const i = Math.min(Math.floor(p), C.length - 1), j = Math.min(i + 1, C.length - 1);
      const pres = Math.round(p);
      if (pres !== actif) choisir(pres);
      // on reste un moment sur chaque chapitre, puis le globe tourne vers le suivant
      let f = clamp((p - i - 0.2) / 0.6, 0, 1); f = f * f * (3 - 2 * f);
      const [la, lo] = C[i].vue, [lb, lp] = C[j].vue;
      const dl = ((lp - lo + 540) % 360) - 180;
      if (!tire) { dLat *= 0.94; dLon *= 0.94; }
      tour = calm || tire ? tour : Math.sin((now - t0) / 4200) * 0.14;
      const lat = clamp((la + (lb - la) * f) * rad + dLat, -1.3, 1.3);
      const lon = (lo + dl * f) * rad + dLon + tour;
      if (!calm) scene.style.setProperty('--vol', `${1 - Math.sin(f * Math.PI) * 0.16}`);
      if (G) G.dessine(carte(i), carte(j), f, lat, lon);
      // les noms de lieux suivent la rotation
      const S = canvas.clientWidth || scene.clientWidth, cs = Math.cos(lat), sn = Math.sin(lat), stable = f < 0.08 || f > 0.92;
      C[actif].lieux.forEach(([, a, b], k) => {
        const e = noms.children[k]; if (!e) return;
        const d = b * rad - (G ? lon : C[actif].vue[1] * rad);
        const x = Math.cos(a * rad) * Math.sin(d), y1 = Math.sin(a * rad), z1 = Math.cos(a * rad) * Math.cos(d);
        const c0 = G ? cs : Math.cos(C[actif].vue[0] * rad), s0 = G ? sn : Math.sin(C[actif].vue[0] * rad);
        const y = y1 * c0 - z1 * s0, z = y1 * s0 + z1 * c0;
        e.style.transform = `translate(${(0.5 + x * 0.44) * S}px,${(0.5 - y * 0.44) * S}px)`;
        e.style.opacity = stable && z > 0.3 ? 1 : 0;
      });
      if (vu && !document.hidden && !calm) raf = requestAnimationFrame(image);
    }
    const relance = () => { if (!raf) raf = requestAnimationFrame(image); };
    const oeil = new IntersectionObserver((e) => { vu = e[0].isIntersecting; if (vu) relance(); });
    oeil.observe(voy);
    addEventListener('scroll', relance, { passive: true });
    addEventListener('resize', relance);
    document.addEventListener('visibilitychange', relance);
    // tourner le globe à la souris ou au doigt
    canvas.addEventListener('pointerdown', (e) => { tire = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!tire) return; dLon -= (e.clientX - tire[0]) * 0.006; dLat += (e.clientY - tire[1]) * 0.006; tire = [e.clientX, e.clientY]; relance(); });
    canvas.addEventListener('pointerup', () => { tire = null; });
    canvas.addEventListener('pointercancel', () => { tire = null; });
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
      removeEventListener('scroll', relance); removeEventListener('resize', relance); document.removeEventListener('visibilitychange', relance);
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
    const miettes = [m || t ? '<a href="#parcours">Modules</a>' : '', m ? (t ? `<a href="#m${m.n}">Module ${m.n}</a>` : `<span>Module ${m.n}</span>`) : '', t ? `<span>${t.eco ? esc(t.titre) : `Thème ${t.n}`}</span>` : ''].filter(Boolean);
    fil.innerHTML = miettes.join('<em>›</em>');
    box.querySelector('h2').textContent = t ? t.titre : m ? m.titre : 'Le programme';
    box.querySelector('.pc-sous').textContent = t ? 'Fais défiler pour passer d\'un chapitre à l\'autre.' : m ? 'Choisis un thème sur la frise du temps.' : 'Choisis un module.';
    if (m) courant = D.modules.indexOf(m);
    if (t) voyage(m, t, c); else if (m) themes(m); else modules();
    if (defile && !(t && c > 1)) box.scrollIntoView({ behavior: calm ? 'instant' : 'smooth' });
  }
  addEventListener('hashchange', () => { if (/^#?(parcours|programme|m\d|eco-)/.test(location.hash) || !location.hash) montrer(!!location.hash); });
  montrer(false);
  if (/^#(parcours|programme|m\d|eco-)/.test(location.hash)) addEventListener('load', () => { const { t, c } = lire(location.hash.slice(1)); if (!(t && c > 1)) box.scrollIntoView({ behavior: 'instant' }); });
})();

/* ---------- au clic sur un élément de révision : la lumière s'ouvre depuis le doigt, puis la page arrive ---------- */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const CIBLES = '.rev,.rev-btn,.defi-btn,.short .sc a,.resume a,a.th,.gal-c.on';
  let voile = null;
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.(CIBLES);
    if (!a || !a.href || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.hasAttribute('download') || a.target === '_blank') return;
    const dansLaPage = a.getAttribute('href').startsWith('#');
    const v = document.createElement('div');
    v.className = 'iris'; v.innerHTML = '<i></i>';
    // au clavier il n'y a pas de position de clic : on part du milieu de l'élément
    const r = a.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    v.style.left = x + 'px'; v.style.top = y + 'px';
    document.body.appendChild(v);
    const k = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / 11;
    if (dansLaPage) { // on reste sur la page : un simple éclat
      v.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(14)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => v.remove();
      return;
    }
    e.preventDefault();
    voile = v;
    v.animate([{ transform: 'scale(.3)', opacity: .9 }, { transform: `scale(${k})`, opacity: 1 }], { duration: 430, easing: 'cubic-bezier(.55,0,.3,1)', fill: 'forwards' });
    setTimeout(() => { location.href = a.href; setTimeout(() => v.remove(), 1500); }, 400);
  });
  addEventListener('pageshow', (e) => { if (e.persisted) document.querySelectorAll('.iris').forEach((v) => v.remove()); voile = null; });
})();

/* ---------- l'arrivée sur le site : le compteur monte, les images forment une arche, puis le ciel s'ouvre ---------- */
window.HGG_ARRIVEE = (pret) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pret(); return; }
  const TUILES = [['heartland', '1904'], ['empires-1913', '1913'], ['mondialisation-1914', '1870'], ['monde-1939', '1939'], ['onu-1945', '1945'], ['guerre-froide', '1947'],
    ['non-alignes', '1961'], ['civilisations', '1993'], ['m2', 'Module 2'], ['m3', 'Module 3'], ['m4', 'Module 4'], ['m1', 'Module 1'], ['globe', 'HGG']];
  const FONDS = ['', 't-creme', '', 't-rouge', '', 't-or'];
  const N = 21;
  const v = document.createElement('div');
  v.className = 'arrivee';
  v.innerHTML = `<div class="ar-ciel"><i class="v1"></i><i class="v2"></i><i class="t2"></i><i class="t1"></i><i class="b1"></i><i class="b2"></i></div><div class="ar-blanc"></div>
    <div class="ar-arche">${Array.from({ length: N }, (_, i) => { const [n, t] = TUILES[i % TUILES.length]; return `<figure class="ar-tuile ${FONDS[i % FONDS.length]}"><img src="assets/parcours/${n}-p.webp" alt=""><figcaption>${t}</figcaption></figure>`; }).join('')}</div>
    <b class="ar-marque">L'HGG.</b>
    <div class="ar-compte"><span class="ar-chiffres">${'<span><i></i></span>'.repeat(3).replace(/<i><\/i>/g, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => `<em>${d}</em>`).join(''))}</span><small>%</small><p>Chargement des fiches</p></div>`;
  document.body.appendChild(v);
  const q = (s) => v.querySelector(s), tuiles = [...v.querySelectorAll('.ar-tuile')], cols = [...v.querySelectorAll('.ar-chiffres>span')];
  const ciel = q('.ar-ciel'), blanc = q('.ar-blanc'), marque = q('.ar-marque'), compte = q('.ar-compte'), nuages = [...ciel.children];
  const borne = (x) => Math.max(0, Math.min(1, x)), doux = (x) => { x = borne(x); return x * x * (3 - 2 * x); }, part = (t, a, b) => doux((t - a) / (b - a));
  // les temps (en ms) : le compteur et l'arche, puis le ciel, puis on traverse l'arche
  const CHARGE = 1700, OUVRE = 1850, TRAVERSE = 2850, FIN = 3600;
  let t0 = 0, raf = 0, fini = false;
  function image(now) {
    if (!t0) t0 = now;
    const t = now - t0, W = v.clientWidth, H = v.clientHeight;
    const n = 100 * doux(t / CHARGE);
    // chaque colonne de chiffres roule comme un compteur mécanique
    const col = (p) => { const x = n / p, f = x - Math.floor(x); return (Math.floor(x) % 10) + (p === 1 ? f : Math.max(0, f * p - (p - 1))); };
    [100, 10, 1].forEach((p, i) => { cols[i].style.transform = `translateY(${-(n >= 100 ? (p === 100 ? 1 : 0) : col(p))}em)`; });
    const ouvre = part(t, OUVRE, TRAVERSE + 100), traverse = part(t, TRAVERSE, FIN);
    blanc.style.opacity = 1 - part(t, OUVRE, OUVRE + 750);
    nuages.forEach((e, i) => { e.style.transform = `translateY(${(1 - part(t, OUVRE, TRAVERSE + 300)) * (16 + i * 3)}vh) scale(${1 + traverse * 0.18})`; });
    compte.style.opacity = 1 - part(t, OUVRE, OUVRE + 350);
    marque.style.opacity = 1 - traverse;
    // l'arche : un demi-anneau qui s'ouvre en éventail pendant le chargement, puis grandit jusqu'à passer derrière nous
    const portrait = H > W;
    const R = Math.min(W * (portrait ? 0.56 : 0.34), H * 0.46) * (1 + ouvre * (portrait ? 0.55 : 0.75) + traverse * 1.7);
    const cx = W / 2, cy = H * (portrait ? 0.66 : 0.8) + ouvre * H * 0.1 + traverse * H * 0.45;
    const l = R * 0.2, h = l * 1.5, ecart = 222 + ouvre * 8;
    tuiles.forEach((e, i) => {
      const rang = i - (N - 1) / 2, ordre = Math.abs(rang) / ((N - 1) / 2);
      const s = part(t, 80 + ordre * 900, 620 + ordre * 1100);
      const a = (rang / (N - 1)) * ecart * s * Math.PI / 180;
      e.style.width = `${l}px`; e.style.height = `${h}px`; e.style.setProperty('--l', `${l}px`);
      e.style.zIndex = N - Math.round(Math.abs(rang));
      e.style.opacity = borne((t - 60 - ordre * 900) / 160) * (1 - part(t, TRAVERSE + 250, FIN - 80));
      e.style.transform = `translate(${cx + R * Math.sin(a) - l / 2}px,${cy - R * Math.cos(a) * s - R * (1 - s) * 0.35 - h / 2}px) perspective(900px) rotate(${a}rad) rotateY(${(1 - s) * (rang < 0 ? -78 : 78)}deg)`;
    });
    v.style.opacity = 1 - part(t, FIN - 380, FIN);
    if (t >= FIN) fin(); else raf = requestAnimationFrame(image);
  }
  const fin = () => {
    if (fini) return; fini = true; cancelAnimationFrame(raf); pret(); removeEventListener('keydown', passer);
    const o = getComputedStyle(v).opacity;
    v.animate([{ opacity: o }, { opacity: 0 }], { duration: o > 0.05 ? 300 : 1, fill: 'forwards' }).onfinish = () => v.remove();
  };
  const passer = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); fin(); } };
  v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
  setTimeout(pret, 260);   // l'écran d'entrée se ferme derrière le voile blanc
  setTimeout(() => { if (!fini) { v.addEventListener('click', fin); addEventListener('keydown', passer); } }, 400);
  setTimeout(fin, FIN + 1500);   // filet : un onglet en arrière-plan ne dessine plus
  raf = requestAnimationFrame(image);
};
