/* L'entrée du site : un gros bouton, un silo qui s'ouvre au sol sous les gyrophares, une fusée qu'on suit
   jusque dans les nuages. Dessiné en volume avec three.js (assets/vendor, licence MIT).
   HGG_SILO(toile) rend { image(t), taille(), fin() } : image(t) dessine l'instant t (en secondes après
   l'appui ; t négatif = en attente). Tout est calculé à partir de t, sans état : on peut s'y déplacer. */
window.HGG_SILO = (toile) => {
  const T = window.THREE;
  if (!T) return null;
  let rendu;
  try { rendu = new T.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
  rendu.outputEncoding = T.sRGBEncoding;
  rendu.toneMapping = T.ACESFilmicToneMapping;
  rendu.toneMappingExposure = 1.12;
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = T.PCFSoftShadowMap;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(46, 1, 0.3, 2000);

  // ---------- petits outils ----------
  const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const doux = (a, b, t) => { const u = borne((t - a) / (b - a)); return u * u * (3 - 2 * u); };
  const melange = (a, b, u) => a + (b - a) * u;
  let graine = 7;
  const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646;
  const image = (w, h, dessin, repete) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    dessin(c.getContext('2d'), w, h);
    const tx = new T.CanvasTexture(c);
    tx.encoding = T.sRGBEncoding;
    tx.anisotropy = 8;
    if (repete) { tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(repete[0], repete[1]); }
    return tx;
  };
  const mat = (couleur, rugueux = 0.8, metal = 0, plus = {}) => new T.MeshStandardMaterial({ color: couleur, roughness: rugueux, metalness: metal, ...plus });
  const pose = (geo, m, x = 0, y = 0, z = 0, parent = scene) => {
    const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  };

  // ---------- les textures, dessinées ici (rien à télécharger) ----------
  const grain = (c, w, h, n, teintes, taille) => {
    for (let i = 0; i < n; i++) { c.fillStyle = teintes[i % teintes.length]; const s = 1 + hasard() * taille; c.fillRect(hasard() * w, hasard() * h, s, s); }
  };
  const beton = image(1024, 1024, (c, w, h) => {
    c.fillStyle = '#77756f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = hasard() * w, y = hasard() * h, r = 20 + hasard() * 110, g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hasard() > 0.5 ? 'rgba(40,38,34,.16)' : 'rgba(180,176,166,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    grain(c, w, h, 26000, ['rgba(20,20,20,.3)', 'rgba(230,226,214,.18)', 'rgba(60,56,50,.3)'], 2.5);
    c.strokeStyle = 'rgba(20,18,16,.55)'; c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); }
  }, [42, 42]);
  // la couronne jaune et noire autour du puits (dessinée à plat : la géométrie est un anneau)
  const rayures = image(1024, 1024, (c, w) => {
    const m = w / 2;
    for (let i = 0; i < 56; i++) {
      c.fillStyle = i % 2 ? '#15140f' : '#e3ab12';
      c.beginPath(); c.moveTo(m, m); c.arc(m, m, m, i / 56 * 6.2832, (i + 1) / 56 * 6.2832); c.fill();
    }
    grain(c, w, w, 9000, ['rgba(0,0,0,.35)', 'rgba(255,255,255,.14)'], 3);
  });
  const tole = image(1024, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#5d6066'); g.addColorStop(0.5, '#4a4d53'); g.addColorStop(1, '#5a5c60');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    grain(c, w, h, 14000, ['rgba(0,0,0,.22)', 'rgba(255,255,255,.1)', 'rgba(120,70,30,.14)'], 3);
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const x = i * w / 4, y = j * h / 4;
      c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 4; c.strokeRect(x, y, w / 4, h / 4);
      for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x + 18 + k * (w / 4 - 36) / 5, y + 18, 5, 0, 6.3); c.fillStyle = '#8b8e94'; c.fill(); c.lineWidth = 2; c.stroke(); }
    }
  }, [0.25, 0.25]);
  const parois = image(512, 512, (c, w, h) => {
    c.fillStyle = '#25272b'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) { c.fillStyle = '#15161a'; c.fillRect(0, y, w, 14); c.fillStyle = 'rgba(255,255,255,.09)'; c.fillRect(0, y + 14, w, 3); }
    for (let x = 0; x < w; x += 42) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x, 0, 7, h); }
    grain(c, w, h, 5000, ['rgba(0,0,0,.3)', 'rgba(255,255,255,.08)'], 3);
  }, [3, 2]);
  const halo = image(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  const bouffee = image(256, 256, (c) => {
    for (let i = 0; i < 90; i++) {
      const a = hasard() * 6.2832, d = hasard() * 70, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 22 + hasard() * 34;
      const g = c.createRadialGradient(x - r * 0.2, y - r * 0.3, 0, x, y, r), v = Math.round(190 + 60 * (1 - (y - 58) / 140));
      g.addColorStop(0, `rgba(${v},${v},${v},.34)`); g.addColorStop(0.6, `rgba(${v - 40},${v - 40},${v - 36},.18)`); g.addColorStop(1, 'rgba(120,120,125,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
  const chargeur = new T.TextureLoader();
  const nuagesTx = [1, 2, 3, 4].map((n) => { const t = chargeur.load(`assets/parcours/nuage-${n}.webp`); t.encoding = T.sRGBEncoding; return t; });

  // ---------- le ciel : crépuscule au sol, bleu du jour là-haut ----------
  const couleur = (h) => new T.Color(h).convertSRGBToLinear();
  const uCiel = { jour: { value: 0 } };
  const ciel = new T.Mesh(new T.SphereGeometry(900, 48, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: uCiel,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float jour;varying vec3 d;
      vec3 bande(float h,vec3 bas,vec3 milieu,vec3 haut){return h<.16?mix(bas,milieu,smoothstep(0.,.16,h)):mix(milieu,haut,smoothstep(.16,.7,h));}
      void main(){float h=max(d.y,0.);
        vec3 soir=bande(h,vec3(.95,.47,.20),vec3(.20,.20,.38),vec3(.015,.03,.10));
        vec3 jr=bande(h,vec3(.81,.89,.98),vec3(.53,.71,.93),vec3(.31,.57,.86));
        soir+=vec3(1.,.55,.2)*pow(max(0.,dot(d,normalize(vec3(-.55,.05,-.83)))),24.)*.8;
        gl_FragColor=vec4(mix(soir,jr,jour),1.);}`,
  }));
  scene.add(ciel);
  const etoiles = (() => {
    const p = [];
    for (let i = 0; i < 900; i++) { const a = hasard() * 6.2832, h = 0.12 + hasard() * 0.88, r = Math.sqrt(1 - h * h); p.push(Math.cos(a) * r * 800, h * 800, Math.sin(a) * r * 800); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    const e = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, fog: false }));
    scene.add(e); return e;
  })();
  scene.fog = new T.Fog(0x000000, 45, 260);
  const brumeSoir = new T.Color(0x5b3b45), brumeJour = new T.Color(0xcfe3f9);

  // ---------- la lumière ----------
  const ambiance = new T.HemisphereLight(0x8ba3d8, 0x3a2c22, 0.55); scene.add(ambiance);
  const soleil = new T.DirectionalLight(0xffb27a, 1.15);
  soleil.position.set(-30, 18, -22); soleil.castShadow = true;
  soleil.shadow.mapSize.set(1536, 1536);
  Object.assign(soleil.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 });
  soleil.shadow.bias = -0.0006;
  scene.add(soleil);
  const face = new T.DirectionalLight(0x9db4ee, 0.35); face.position.set(12, 20, 30); scene.add(face);

  // ---------- le sol, percé au-dessus du puits ----------
  const R = 4;
  const sol = pose(new T.RingGeometry(R + 1.9, 520, 96, 1), mat(0xffffff, 0.95, 0, { map: beton }), 0, 0, 0);
  sol.rotation.x = -Math.PI / 2;
  const couronne = (r1, r2, y, m) => { const o = pose(new T.RingGeometry(r1, r2, 128, 1), m, 0, y, 0); o.rotation.x = -Math.PI / 2; return o; };
  const collier = new T.Shape(); collier.absarc(0, 0, R + 1.9, 0, Math.PI * 2);
  const trou = new T.Path(); trou.absarc(0, 0, R, 0, Math.PI * 2, true); collier.holes.push(trou);
  const bord = pose(new T.ExtrudeGeometry(collier, { depth: 0.34, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 96 }), mat(0x6e6c66, 0.9, 0, { map: beton.clone() }), 0, -0.02, 0);
  bord.rotation.x = -Math.PI / 2; bord.material.map.repeat.set(0.09, 0.09); bord.material.map.needsUpdate = true;
  couronne(R, R + 0.75, 0.42, mat(0xffffff, 0.75, 0.1, { map: rayures }));
  couronne(10.4, 10.65, 0.012, mat(0xc9c5b8, 0.9));
  couronne(14, 14.12, 0.012, mat(0xc99a12, 0.9));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, b = pose(new T.BoxGeometry(0.34, 0.03, 9), mat(0xc99a12, 0.9), Math.sin(a) * 15, 0.015, Math.cos(a) * 15);
    b.rotation.y = a;
  }

  // ---------- le puits ----------
  const puits = new T.Mesh(new T.CylinderGeometry(R, R, 17, 72, 1, true), mat(0x9a9ca4, 0.7, 0.45, { map: parois, side: T.BackSide }));
  puits.position.y = -8.45; puits.receiveShadow = true; scene.add(puits);
  pose(new T.CircleGeometry(R, 72), mat(0x0c0c0e, 1), 0, -17, 0).rotation.x = -Math.PI / 2;
  const veilleuses = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.2832 + k * 0.26, m = new T.MeshBasicMaterial({ color: 0xff3b1f });
    const o = new T.Mesh(new T.BoxGeometry(0.5, 0.14, 0.08), m);
    o.position.set(Math.sin(a) * (R - 0.06), -1.2 - k * 3, Math.cos(a) * (R - 0.06)); o.rotation.y = a; scene.add(o); veilleuses.push(o);
  }
  const fond = new T.PointLight(0xff5a1f, 0, 30, 1.4); fond.position.set(0, -6, 2.4); scene.add(fond);

  // ---------- les deux lourds battants ----------
  const metal = mat(0xaeb2ba, 0.52, 0.72, { map: tole });
  const acier = mat(0x3a3d43, 0.45, 0.8);
  const bande = image(256, 64, (c, w, h) => {
    c.fillStyle = '#e3ab12'; c.fillRect(0, 0, w, h); c.fillStyle = '#15140f';
    for (let x = -64; x < w; x += 64) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, h); c.lineTo(x + 96, 0); c.lineTo(x + 64, 0); c.fill(); }
  }, [6, 1]);
  const battants = [1, -1].map((cote) => {
    const g = new T.Group();
    const s = new T.Shape(); s.moveTo(0.02, -R - 0.12); s.absarc(0.02, 0, R + 0.12, -Math.PI / 2, Math.PI / 2); s.lineTo(0.02, -R - 0.12);
    const plaque = pose(new T.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 64 }), metal, 0, 0, 0, g);
    plaque.rotation.x = -Math.PI / 2;
    pose(new T.BoxGeometry(0.55, 0.05, 2 * R - 0.3), mat(0xffffff, 0.6, 0.2, { map: bande }), 0.45, 0.505, 0, g);
    bande.rotation = Math.PI / 2;
    for (const z of [-2.1, 0, 2.1]) {
      const l = Math.sqrt((R - 0.2) ** 2 - z * z) - 1.1;
      pose(new T.BoxGeometry(l, 0.2, 0.34), acier, 0.95 + l / 2, 0.56, z, g);
      pose(new T.CylinderGeometry(0.19, 0.19, 0.3, 16), acier, 0.95 + l, 0.6, z, g);
    }
    for (const z of [-1.05, 1.05]) pose(new T.TorusGeometry(0.28, 0.08, 8, 20, Math.PI), acier, 1.7, 0.5, z, g);
    if (cote < 0) g.rotation.y = Math.PI;
    g.position.y = 0.44;
    scene.add(g);
    return g;
  });

  // ---------- les gyrophares ----------
  const faisceau = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false,
    uniforms: { force: { value: 0 }, teinte: { value: new T.Color(1, 0.55, 0.06) } },
    vertexShader: 'varying vec2 u;varying vec3 n;varying vec3 v;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform float force;uniform vec3 teinte;varying vec2 u;varying vec3 n;varying vec3 v;void main(){float c=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(teinte,force*pow(u.y,1.6)*c*c*.5);}',
  });
  const halot = (teinte, t) => { const s = new T.Sprite(new T.SpriteMaterial({ map: halo, color: teinte, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); s.scale.setScalar(t); scene.add(s); return s; };
  const gyros = [0, 1, 2, 3].map((i) => {
    const a = Math.PI / 4 + i * Math.PI / 2, x = Math.sin(a) * 7.3, z = Math.cos(a) * 7.3;
    pose(new T.CylinderGeometry(0.34, 0.46, 0.3, 20), acier, x, 0.15, z);
    pose(new T.CylinderGeometry(0.12, 0.16, 1.5, 12), acier, x, 1.0, z);
    pose(new T.CylinderGeometry(0.4, 0.4, 0.16, 24), acier, x, 1.82, z);
    const verre = new T.MeshStandardMaterial({ color: 0x7a4a08, roughness: 0.15, metalness: 0.1, emissive: 0xff8a00, emissiveIntensity: 0, transparent: true, opacity: 0.92 });
    pose(new T.SphereGeometry(0.34, 24, 16, 0, 6.2832, 0, Math.PI / 2), verre, x, 1.9, z);
    pose(new T.CylinderGeometry(0.34, 0.34, 0.14, 24), verre, x, 1.95, z);
    const tete = new T.Group(); tete.position.set(x, 2.1, z); scene.add(tete);
    const jets = [0, Math.PI].map((d) => {
      const g = new T.ConeGeometry(1.15, 9, 28, 1, true); g.translate(0, -4.5, 0); g.rotateZ(Math.PI / 2);
      const o = new T.Mesh(g, faisceau()), axe = new T.Group(); axe.rotation.y = d; o.rotation.z = -0.13; axe.add(o); tete.add(axe); return o;
    });
    const lampe = new T.SpotLight(0xff8a00, 0, 34, 0.42, 0.6, 1); lampe.position.set(x, 2.1, z); scene.add(lampe, lampe.target);
    return { x, z, verre, tete, jets, lampe, h: halot(0xff9a12, 2.4), phase: i * 1.7 };
  });
  const rouge = new T.PointLight(0xff1a0a, 0, 24, 1.6); rouge.position.set(0, 3, 0); scene.add(rouge);

  // ---------- le décor du site de lancement ----------
  const sombre = mat(0x35373d, 0.85, 0.2);
  const fenetre = new T.MeshBasicMaterial({ color: 0xffd58a });
  const blockhaus = new T.Group(); blockhaus.position.set(-21, 0, -16); blockhaus.rotation.y = 0.55; scene.add(blockhaus);
  pose(new T.BoxGeometry(11, 3, 6), mat(0x55534d, 0.95), 0, 1.5, 0, blockhaus);
  pose(new T.BoxGeometry(11.6, 0.4, 6.6), sombre, 0, 3.2, 0, blockhaus);
  for (let i = 0; i < 6; i++) pose(new T.BoxGeometry(1.1, 0.55, 0.05), fenetre, -4 + i * 1.6, 1.9, 3.03, blockhaus);
  const parabole = new T.Group(); parabole.position.set(19, 0, -19); scene.add(parabole);
  pose(new T.CylinderGeometry(0.5, 0.9, 4, 14), sombre, 0, 2, 0, parabole);
  const plat = pose(new T.SphereGeometry(3, 32, 12, 0, 6.2832, 0, 0.75), mat(0xb9bcc4, 0.5, 0.4, { side: T.DoubleSide }), 0, 6.6, 0, parabole);
  plat.rotation.set(Math.PI - 0.75, 0, -0.35);
  const mats = [];
  for (const [x, z] of [[-15, 6], [16, 4], [-9, -30], [11, -32]]) {
    pose(new T.CylinderGeometry(0.1, 0.2, 9, 8), sombre, x, 4.5, z);
    pose(new T.BoxGeometry(1.5, 0.5, 0.4), sombre, x, 9, z);
    const s = halot(0xcfe0ff, 3.2); s.position.set(x, 9, z + 0.4); mats.push(s);
  }
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * 6.2832, x = Math.sin(a) * 30, z = Math.cos(a) * 30;
    if (z > 12) continue;
    pose(new T.CylinderGeometry(0.07, 0.07, 1.6, 6), sombre, x, 0.8, z);
    const b = pose(new T.BoxGeometry(2.65, 0.06, 0.04), sombre, Math.sin(a + 0.044) * 30, 1.45, Math.cos(a + 0.044) * 30); b.rotation.y = a + 0.044;
  }
  // les montagnes : deux crêtes à contre-jour, de plus en plus brumeuses
  for (const [rayon, haut, teinte] of [[235, 30, 0x4a2c46], [185, 17, 0x221a2e]]) {
    const n = 360, pts = [], idx = [], phases = [hasard() * 6.3, hasard() * 6.3, hasard() * 6.3, hasard() * 6.3];
    for (let i = 0; i <= n; i++) {
      const a = i / n * 6.2832;
      const h = haut * (0.5 + 0.22 * Math.sin(a * 7 + phases[0]) + 0.14 * Math.sin(a * 17 + phases[1]) + 0.08 * Math.sin(a * 41 + phases[2]) + 0.04 * Math.sin(a * 97 + phases[3]));
      pts.push(Math.sin(a) * rayon, -2, Math.cos(a) * rayon, Math.sin(a) * rayon, h, Math.cos(a) * rayon);
      if (i < n) idx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setIndex(idx);
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: teinte, side: T.DoubleSide, fog: false })));
  }

  // ---------- la fusée ----------
  const fusee = new T.Group(); scene.add(fusee);
  const blanc = mat(0xe9e7e0, 0.34, 0.35), noir = mat(0x17181b, 0.42, 0.5), grenat = mat(0x9d1c14, 0.35, 0.4);
  const corps = (r1, r2, h, y, m) => pose(new T.CylinderGeometry(r1, r2, h, 48), m, 0, y + h / 2, 0, fusee);
  corps(0.42, 0.66, 0.6, 0, noir);
  corps(0.95, 0.95, 4.6, 0.6, blanc);
  corps(0.965, 0.965, 0.34, 1.2, noir);
  corps(0.965, 0.965, 0.55, 5.2, noir);
  corps(0.82, 0.95, 0.35, 5.75, acier);
  corps(0.82, 0.82, 2.6, 6.1, blanc);
  corps(0.835, 0.835, 0.22, 7.9, grenat);
  const ogive = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24; ogive.push(new T.Vector2(0.82 * Math.cos(u * Math.PI / 2) ** 0.85 + 0.001, u * 2.4)); }
  pose(new T.LatheGeometry(ogive, 48), grenat, 0, 8.7, 0, fusee);
  const aileron = new T.Shape(); aileron.moveTo(0, 0); aileron.lineTo(1.05, -0.35); aileron.lineTo(1.05, 0.55); aileron.lineTo(0, 2); aileron.lineTo(0, 0);
  for (let i = 0; i < 4; i++) {
    const g = new T.Group(); g.rotation.y = i * Math.PI / 2 + Math.PI / 4; fusee.add(g);
    pose(new T.ExtrudeGeometry(aileron, { depth: 0.1, bevelEnabled: false }), noir, 0.92, 0.75, -0.05, g);
    pose(new T.BoxGeometry(0.06, 7.6, 0.16), acier, 0.96, 4.4, 0, g);
  }
  const flamme = new T.Group(); fusee.add(flamme);
  const jetDeFeu = (r, h, teinte, force) => {
    const g = new T.ConeGeometry(r, h, 32, 1, true); g.rotateX(Math.PI); g.translate(0, -h / 2, 0);
    const m = faisceau(); m.uniforms.teinte.value = new T.Color(...teinte);
    m.fragmentShader = 'uniform float force;uniform vec3 teinte;varying vec2 u;varying vec3 n;varying vec3 v;void main(){float c=abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(teinte,force*pow(u.y,1.2)*(.25+c*c*c));}';
    const o = new T.Mesh(g, m); o.userData.f = force; flamme.add(o); return o;
  };
  const jets = [jetDeFeu(1.15, 7.5, [1, 0.35, 0.04], 0.75), jetDeFeu(0.7, 5.2, [1, 0.66, 0.16], 0.9), jetDeFeu(0.38, 3, [1, 0.95, 0.75], 1)];
  const coeur = halot(0xffa028, 6);
  const feu = new T.PointLight(0xff8a30, 0, 60, 1.3); scene.add(feu);
  // la gueule du puits crache le feu tant que la fusée y est encore
  const bouche = halot(0xff7a18, 1); bouche.position.set(0, 0.2, 0);

  // ---------- la fumée ----------
  const lot = (n, fabrique) => Array.from({ length: n }, (_, i) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: bouffee, transparent: true, depthWrite: false, opacity: 0, rotation: hasard() * 6.28 }));
    s.visible = false; scene.add(s); return { s, ...fabrique(i) };
  });
  const vapeur = lot(46, (i) => ({ z: -R + hasard() * 2 * R, d: hasard() < 0.5 ? -1 : 1, né: 1.15 + (i / 46) * 1.9, v: 0.4 + hasard() }));
  const nappes = lot(120, (i) => ({ a: hasard() * 6.2832, né: 2.95 + (i / 120) * 2.1 + hasard() * 0.15, v: 3.5 + hasard() * 6.5, h: hasard(), t: 1.3 + hasard() * 1.6 }));
  const HAUT0 = -11.6, DEPART = 3.45;
  const altitude = (t) => HAUT0 + 2.5 * Math.max(0, t - DEPART) ** 3 + 0.5 * doux(2.95, DEPART, t);
  const traine = lot(130, (i) => ({ né: DEPART + 0.25 + (i / 130) * 4.2, x: (hasard() - 0.5) * 1.1, z: (hasard() - 0.5) * 1.1, t: 1.5 + hasard() * 1.7 }));
  const chaud = couleur(0xffb060), gris = couleur(0x9a95a0), clair = couleur(0xf2f3f7);

  // ---------- les nuages du ciel, traversés par la fusée ----------
  const nuages = Array.from({ length: 64 }, (_, i) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: nuagesTx[i % 4], transparent: true, depthWrite: false, fog: false, opacity: 0 }));
    const a = hasard() * 6.2832, d = 6 + hasard() * 55, l = 14 + hasard() * 30;
    s.position.set(Math.sin(a) * d, 55 + (i / 64) * 130 + hasard() * 8, Math.cos(a) * d - 8);
    s.scale.set(l, l * 0.62, 1); s.visible = false; scene.add(s); return s;
  });

  // ---------- la caméra ----------
  let large = 1;
  const cible = new T.Vector3(), place = new T.Vector3();
  function cadre(t) {
    const recul = Math.max(1, 1.12 / large) ** 0.62, attente = t < 0;
    const u = doux(0, 3.1, t), tour = attente ? Math.sin(t * 0.22) * 0.1 : melange(0.02, 0.5, doux(0, 4.6, t));
    const d = melange(22, 17.5, u) * recul, h = melange(7.4, 10.8, u) * recul;
    place.set(Math.sin(tour) * d, h, Math.cos(tour) * d);
    cible.set(0, melange(1.7, -0.6, doux(0.4, 2.6, t)), 0);
    // le décollage : la caméra lève la tête, puis s'envole à la suite de la fusée
    const y = altitude(t) + 5, leve = doux(DEPART, DEPART + 1.1, t), suit = doux(DEPART + 0.9, DEPART + 2.4, t);
    cible.y = melange(cible.y, y, leve);
    place.y = melange(place.y, y - 7, suit);
    place.x = melange(place.x, Math.sin(tour) * 19 * recul, suit);
    place.z = melange(place.z, Math.cos(tour) * 19 * recul, suit);
    const secousse = doux(2.9, 3.3, t) * (1 - doux(4.6, 6.4, t)) * 0.16;
    place.x += Math.sin(t * 71) * secousse; place.y += Math.sin(t * 89 + 2) * secousse; cible.x = Math.sin(t * 57) * secousse * 0.5;
    camera.position.copy(place); camera.lookAt(cible);
  }

  function dessine(t) {
    const attente = t < 0, y = altitude(t);
    const alarme = doux(0.08, 0.5, t);
    // gyrophares
    for (const g of gyros) {
      const a = (attente ? 0 : t * 6.4) + g.phase, f = alarme;
      g.tete.rotation.y = a;
      g.jets.forEach((j) => { j.material.uniforms.force.value = f * (1 - doux(4.2, 5.4, t)); });
      g.verre.emissiveIntensity = f * 2.2 + (attente ? 0.12 : 0);
      g.lampe.intensity = f * 7;
      g.lampe.target.position.set(g.x + Math.cos(a) * 9, 0, g.z - Math.sin(a) * 9);
      const vers = Math.max(0, Math.cos(a) * (camera.position.x - g.x) - Math.sin(a) * (camera.position.z - g.z)) / Math.hypot(camera.position.x - g.x, camera.position.z - g.z);
      g.h.position.set(g.x, 2.05, g.z);
      g.h.scale.setScalar(1.6 + f * (1.4 + 5 * Math.abs(vers) ** 10));
      g.h.material.opacity = 0.1 + f * 0.85;
    }
    rouge.intensity = attente ? 0 : alarme * (0.8 + 1.4 * Math.max(0, Math.sin(t * 9))) * (1 - doux(3, 3.8, t));
    veilleuses.forEach((v, i) => { v.visible = attente || (Math.floor(t * 8) - Math.floor(i / 12)) % 3 !== 0; });
    // les battants se soulèvent, puis coulissent
    const leve = doux(0.95, 1.3, t), glisse = doux(1.3, 2.95, t);
    battants.forEach((b, i) => { b.position.x = (i ? -1 : 1) * glisse * 4.7; b.position.y = 0.44 + leve * 0.16; });
    // mise à feu
    const allume = doux(2.85, 3.25, t), vacille = 0.88 + 0.12 * Math.sin(t * 67) * Math.sin(t * 41);
    fusee.position.y = y;
    flamme.visible = allume > 0;
    jets.forEach((j, i) => { j.material.uniforms.force.value = allume * j.userData.f * vacille; j.scale.set(1, allume * (0.85 + 0.3 * vacille + 0.06 * Math.sin(t * 53 + i)) * (1 + doux(DEPART, DEPART + 1.5, t) * 0.35), 1); });
    flamme.position.y = 0.1;
    coeur.visible = allume > 0;
    coeur.position.set(0, y - 0.6, 0); coeur.scale.setScalar(allume * 7 * vacille); coeur.material.opacity = 0.9;
    const souffle = allume * doux(3.6, 4.6, t) * (1 - doux(5, 6.1, t));
    bouche.visible = souffle > 0; bouche.scale.set(13 * souffle * vacille, 7 * souffle * vacille, 1); bouche.material.opacity = 0.9 * souffle;
    feu.position.set(0, Math.max(y - 1.5, -7), 0.5); feu.intensity = allume * 5 * vacille * (1 - doux(5.4, 6.6, t));
    fond.intensity = (doux(1.3, 2.4, t) * 0.9 + allume * 3.6) * (1 - doux(4.6, 5.6, t));
    // vapeur à l'ouverture
    for (const p of vapeur) {
      const age = t - p.né;
      if (!(p.s.visible = age > 0 && age < 1.5)) continue;
      p.s.position.set(p.d * (0.2 + glisse * 1.6 + age * p.v * 1.4), 0.7 + age * p.v * 1.5, p.z);
      p.s.scale.setScalar(0.8 + age * 2.6);
      p.s.material.color.copy(gris); p.s.material.opacity = 0.4 * Math.sin(Math.PI * age / 1.5);
    }
    // grandes nappes qui sortent du puits et roulent sur le sol
    for (const p of nappes) {
      const age = t - p.né;
      if (!(p.s.visible = age > 0)) continue;
      const sorti = 1 - Math.exp(-age * 1.15), d = 3 + p.v * sorti + age * 0.5;
      p.s.position.set(Math.sin(p.a) * d, -1.2 + 1.9 * Math.min(1, age * 2.4) + p.h * 1.2 * sorti + age * p.h * 0.35, Math.cos(p.a) * d * 0.85);
      p.s.scale.setScalar(p.t * (0.8 + 1.3 * sorti) + age * 0.3);
      p.s.material.color.copy(chaud).lerp(gris, borne(age * 0.85));
      // devant la caméra, elle reste légère
      const devant = 1 - 0.6 * borne(Math.cos(p.a) * 1.6);
      p.s.material.opacity = borne(age * 5) * 0.5 * devant * (1 - doux(2, 3.6, age) * 0.7);
    }
    // le panache derrière la fusée
    for (const p of traine) {
      const age = t - p.né;
      if (!(p.s.visible = age > 0)) continue;
      const y0 = altitude(p.né) - 2.2;
      if (y0 < 0.8) { p.s.visible = false; continue; }
      p.s.position.set(p.x * (1 + age * 3), y0 - age * 1.2, p.z * (1 + age * 3));
      p.s.scale.setScalar(p.t + age * 4.2);
      p.s.material.color.copy(chaud).lerp(clair, borne(age * 2.2)).lerp(gris, borne(1 - y0 / 60) * borne(age));
      p.s.material.opacity = borne(age * 9) * 0.7 * Math.exp(-age * 0.55);
    }
    // on monte : le soir laisse place au bleu du jour, les nuages arrivent
    const jour = doux(14, 75, y);
    uCiel.jour.value = jour;
    scene.fog.color.copy(brumeSoir).lerp(brumeJour, jour);
    scene.fog.near = melange(45, 90, jour); scene.fog.far = melange(260, 620, jour);
    etoiles.material.opacity = 1 - jour;
    ambiance.intensity = melange(0.55, 1.15, jour);
    soleil.intensity = melange(1.15, 1.5, jour); soleil.color.setHex(0xffb27a).lerp(new T.Color(0xffffff), jour);
    for (const n of nuages) { n.visible = jour > 0.15; n.material.opacity = doux(0.15, 0.8, jour) * 0.95; }
    cadre(t);
    ciel.position.copy(camera.position); etoiles.position.copy(camera.position);
    rendu.render(scene, camera);
  }

  function taille() {
    const w = toile.clientWidth || innerWidth, h = toile.clientHeight || innerHeight;
    large = w / h;
    rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    rendu.setSize(w, h, false);
    camera.aspect = large; camera.updateProjectionMatrix();
  }
  taille();
  return {
    image: dessine,
    taille,
    // la montée est finie vers 7,4 s ; le voile blanc (nuages) commence un peu avant
    voile: (t) => doux(6.3, 7.35, t),
    DUREE: 7.45,
    fin() { rendu.dispose(); rendu.forceContextLoss(); },
  };
};
