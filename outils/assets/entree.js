/* L'entrée du site : un gros bouton rouge en 3D sur son pupitre, devant la fusée ; on l'enfonce, et le film du
   lancement part (silo, décollage, caméra accrochée à la fusée puis larguée). Il se termine sur un ciel bleu tout vide,
   et la page, qui a le même, prend la suite : la caméra redescend vers les nuages de l'accueil, HGG se pose,
   le reste accourt des deux côtés de l'écran, et on y est.
   Tout est calculé à l'avance (sources et mode d'emploi : outils/entree/) : la page ne fait qu'afficher
   deux images, onze positions du bouton, une vidéo et une piste de son. Elle marche donc de la même façon partout.
   Une seule fois par session (clé « hgg-in »). */
(() => {
  const sp = document.getElementById('splash');
  if (!sp || sp.hidden) return;
  const $ = (id) => document.getElementById(id);
  const cadre = $('sp-cadre'), fond = $('sp-fond'), pupitre = $('sp-pupitre'), image = $('sp-image'), poses = $('sp-poses'), bouton = $('sp-buzzer'), film = $('sp-film'), enceinte = $('sp-son');
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const debout = matchMedia('(max-aspect-ratio: 1/1)'); // téléphone tenu droit : images et film faits pour lui
  const POSES = 11, DERNIERE = POSES - 1;
  const ATTENTE = 10000; // ms : au-delà, si le film n'est pas arrivé, on entre sans lui
  const PRET = 2.4; // secondes avant la fin du film : l'accueil se dessine dessous, prêt à prendre la suite
  const POSE = 1.5; // secondes après la fin du film : HGG est à sa place, le reste peut accourir
  const FINALE = 13.7; // moment de la bande-son où le reste accourt (quand on passe le film)
  // qui arrive quand (secondes), et les sons de son arrivée
  const ARRIVEES = [
    ['.devise .g', 0, 'gauche', 'toc'], ['.devise .d', 0.1, 'droite', 'pop1'],
    ['.haut .search', 0.34, 'gauche', 'pop2'], ['.actions-haut', 0.46, 'droite', 'pop3'],
    ['.hero .scroll-hint', 1.2], ['.points', 1.3],
  ];
  const CHOC = 0.38; // secondes entre le départ d'un élément et le moment où il se tasse
  const FICHIERS = /* noms des fichiers : build.mjs */ {};
  const fichier = (nom) => 'assets/entree/' + (FICHIERS[nom] || nom);
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let bande = null, pose = 0, vise = 0, dessinee = -1, raf = 0, avant = 0;
  let parti = false, fini = false, depart = 0, prete = Promise.resolve(false), adresse = '';

  /* ---------- le son : une seule piste, découpée ici (fabriquée par outils/entree/scripts/son.py) ---------- */
  const SONS = { bouton: [0, 1.404], film: [1.524, 20], gauche: [21.644, 0.42], droite: [22.184, 0.42], toc: [22.724, 1.5], pop1: [24.344, 1.5], pop2: [25.964, 1.5], pop3: [27.584, 1.5] };
  const son = (() => {
    const Contexte = window.AudioContext || window.webkitAudioContext, HorsLigne = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const VOLUME = 0.8;
    let ctx = null, sortie = null, tampon = null, piste = null, muet = false;
    try { muet = localStorage.getItem('hgg-son') === '0'; } catch (e) {}
    if (Contexte && HorsLigne) {
      fetch(fichier('son.mp3')).then((r) => { if (!r.ok) throw r; return r.arrayBuffer(); })
        .then((d) => new Promise((ok, non) => { const p = new HorsLigne(2, 1, 48000).decodeAudioData(d, ok, non); if (p && p.catch) p.catch(non); }))
        .then((b) => { tampon = b; }).catch(() => {});
    }
    // le navigateur n'autorise le son que pendant un geste : appelé au moment où le doigt ou la souris appuie
    function reveiller() {
      if (!Contexte) return;
      if (!ctx) { ctx = new Contexte(); sortie = ctx.createGain(); sortie.gain.value = muet ? 0 : VOLUME; sortie.connect(ctx.destination); }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    }
    function jouer(nom, dans = 0, debut = 0, montee = 0) {
      if (!ctx || !tampon) return null;
      const [t, duree] = SONS[nom];
      if (debut >= duree) return null;
      const source = ctx.createBufferSource(), volume = ctx.createGain(), quand = ctx.currentTime + dans;
      source.buffer = tampon;
      if (montee) { volume.gain.setValueAtTime(0, quand); volume.gain.linearRampToValueAtTime(1, quand + montee); }
      source.connect(volume).connect(sortie);
      source.start(quand, t + debut, duree - debut);
      return { source, volume, zero: quand - debut };
    }
    function arreter(p, secondes) {
      if (!p) return;
      const t = ctx.currentTime;
      p.volume.gain.cancelScheduledValues(t);
      p.volume.gain.setValueAtTime(p.volume.gain.value, t);
      p.volume.gain.linearRampToValueAtTime(0, t + secondes);
      p.source.stop(t + secondes + 0.02);
    }
    return {
      get muet() { return muet; },
      reveiller, jouer,
      // garde le son du film calé sur l'image, même si la vidéo a hésité ou si le son est arrivé en retard
      caler(t) {
        if (!ctx || !tampon || ctx.state !== 'running') return;
        t += ctx.outputLatency || 0;
        if (piste && Math.abs(ctx.currentTime - piste.zero - t) < 0.12) return;
        arreter(piste, 0.05);
        piste = jouer('film', 0, t, 0.03);
      },
      // film passé avant la fin : on saute à l'arrivée d'HGG
      finale(t) { if (!piste) return; arreter(piste, 0.35); piste = jouer('film', 0, t, 0.25); },
      basculer() {
        muet = !muet;
        try { localStorage.setItem('hgg-son', muet ? '0' : '1'); } catch (e) {}
        reveiller();
        if (sortie) sortie.gain.setTargetAtTime(muet ? 0 : VOLUME, ctx.currentTime, 0.03);
      },
      pause(oui) { if (ctx) (oui ? ctx.suspend() : ctx.resume()).catch(() => {}); },
    };
  })();
  const dire = () => { enceinte.setAttribute('aria-pressed', son.muet); enceinte.setAttribute('aria-label', son.muet ? 'Remettre le son' : 'Couper le son'); };
  dire();
  enceinte.addEventListener('click', (e) => { e.stopPropagation(); son.basculer(); dire(); enceinte.blur(); });
  document.addEventListener('visibilitychange', () => son.pause(document.hidden));

  /* ---------- les images et le film du bon format ---------- */
  function preparer() {
    const f = debout.matches ? 'telephone' : 'ordinateur', base = (nom) => fichier(`${f}-${nom}`);
    sp.dataset.format = f;
    sp.classList.remove('pret');
    const charge = (el, src) => { el.src = src; return el.decode ? el.decode() : new Promise((ok, non) => { el.onload = ok; el.onerror = non; }); };
    Promise.all([charge(fond, base('silo.webp')), charge(image, base('pupitre.webp'))])
      .then(() => { if (sp.dataset.format === f) sp.classList.add('pret'); })
      .catch(() => sp.classList.add('nu')); // images introuvables : un bouton rouge tout simple
    const b = new Image();
    bande = null;
    charge(b, base('bouton.webp')).then(() => { bande = b; poses.width = b.naturalWidth; poses.height = b.naturalHeight / POSES; dessinee = -1; dessiner(); }).catch(() => {});
    if (calme || (navigator.connection && navigator.connection.saveData)) return;
    // le film est chargé en entier avant de partir : aucune coupure, et il marche aussi hors ligne
    prete = fetch(base('film.mp4')).then((r) => { if (!r.ok) throw r; return r.blob(); }).then((d) => {
      if (sp.dataset.format !== f || fini) return false;
      if (adresse) URL.revokeObjectURL(adresse);
      adresse = URL.createObjectURL(d);
      film.src = adresse;
      film.load();
      return true;
    }).catch(() => false);
  }

  /* ---------- le bouton : il suit vraiment le doigt ou la souris ---------- */
  function dessiner() {
    const n = Math.round(pose);
    if (!bande || n === dessinee) return;
    dessinee = n;
    const c = poses.getContext('2d'), h = poses.height;
    c.clearRect(0, 0, poses.width, h);
    if (n > 0) c.drawImage(bande, 0, n * h, poses.width, h, 0, 0, poses.width, h);
  }
  function bouge(t) {
    const dt = Math.min(0.05, (t - (avant || t)) / 1000);
    avant = t;
    pose = vise > pose ? Math.min(vise, pose + dt * 150) : Math.max(vise, pose - dt * 85);
    dessiner();
    raf = pose === vise ? 0 : requestAnimationFrame(bouge);
    if (!raf) avant = 0;
  }
  const enfoncer = (n) => { vise = n; if (!raf) raf = requestAnimationFrame(bouge); };
  let clac = 0; // l'heure du dernier « clac » : un seul par appui
  function appuyer() {
    enfoncer(DERNIERE);
    son.reveiller();
    if (performance.now() - clac > 700) { son.jouer('bouton'); clac = performance.now(); }
  }

  /* ---------- la caméra suit un peu la souris ----------
     Comme quand on penche la tête : tout glisse dans le même sens, à l'opposé de la souris, et le pupitre, tout près,
     glisse plus que le silo. L'image est un peu agrandie pour que ses bords ne se voient jamais. Au clic, le pupitre
     se remet en place aussitôt, puis l'ensemble (film compris) revient doucement à son cadrage exact. */
  const MARGE = 0.045;
  let mx = 0, my = 0, x = 0, y = 0, pres = 1, loin = 1, glisse = 0, hier = 0;
  const souris = !calme && matchMedia('(hover: hover) and (pointer: fine)').matches;
  function camera(t) {
    const dt = Math.min(0.05, (t - (hier || t)) / 1000), vers = (v, but, vitesse) => but + (v - but) * Math.exp(-dt * vitesse);
    hier = t;
    x = vers(x, mx, 6); y = vers(y, my, 6);
    if (parti) { pres = vers(pres, 0, 32); loin = vers(loin, 0, 3.4); if (pres < 0.002) pres = 0; if (loin < 0.0008) loin = 0; }
    cadre.style.transform = loin ? `translate(${(-x * 1.5 * loin).toFixed(3)}%,${(-y * 1.1 * loin).toFixed(3)}%) scale(${(1 + MARGE * loin).toFixed(5)})` : 'none';
    pupitre.style.transform = pres ? `translate(${(-x * 2.1 * pres).toFixed(3)}%,${(-y * 1.3 * pres).toFixed(3)}%)` : 'none';
    glisse = Math.abs(mx - x) + Math.abs(my - y) > 0.0006 || (parti && loin) ? requestAnimationFrame(camera) : 0;
    if (!glisse) hier = 0;
  }
  const relancer = () => { if (souris && !glisse && !fini) glisse = requestAnimationFrame(camera); };
  if (souris) {
    relancer();
    sp.addEventListener('pointermove', (e) => { if (parti) return; mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; relancer(); }, { passive: true });
  }

  /* ---------- le lancement ---------- */
  async function lancer() {
    if (parti) return;
    parti = true;
    sp.classList.add('appuye');
    try { sessionStorage.setItem('hgg-in', '1'); } catch (e) {}
    appuyer();
    relancer();
    // demandée pendant le clic lui-même : sinon un iPhone en mode économie d'énergie refuse de lire le film
    const permission = film.play();
    if (permission) permission.catch(() => {});
    film.pause();
    // film pas encore arrivé (connexion lente) : l'alarme tourne en attendant
    const alarme = setTimeout(() => sp.classList.add('attend'), 350);
    const [ok] = await Promise.all([Promise.race([prete, attendre(ATTENTE).then(() => false)]), attendre(110)]);
    if (fini) return;
    const montrer = () => sp.classList.add('film');
    if (ok && film.requestVideoFrameCallback) film.requestVideoFrameCallback(montrer);
    const joue = ok && await Promise.race([film.play().then(() => true, () => false), attendre(3000).then(() => false)]);
    clearTimeout(alarme);
    if (fini) return;
    if (!joue) return quitter(500);
    depart = performance.now();
    setTimeout(montrer, film.requestVideoFrameCallback ? 300 : 60);
    film.onended = atterrir;
    (function suivre() {
      if (fini) return;
      const reste = film.duration - film.currentTime;
      if (!film.paused && film.currentTime > 0) son.caler(film.currentTime);
      if (reste <= PRET) preparerAccueil();
      if (reste <= 0.02) return atterrir();
      requestAnimationFrame(suivre);
    })();
  }

  /* ---------- la fin du film : un ciel bleu tout vide. La page a le même, et la caméra redescend jusqu'à l'accueil ---------- */
  const corps = document.body.classList;
  function preparerAccueil() {
    if (corps.contains('sp-attente') || calme || scrollY > 40) return;
    corps.add('sp-descente', 'sp-attente');
    sp.style.opacity = 0.999; // à peine : la page se dessine dessous, elle est prête quand le film s'arrête
  }
  function atterrir() {
    if (fini) return;
    preparerAccueil();
    const descend = corps.contains('sp-attente');
    corps.remove('sp-attente');
    accueillir(descend ? POSE : 0);
    fermer(descend ? 200 : 350);
  }

  /* ---------- l'accueil : ses éléments accourent des deux côtés de l'écran, façon générique de dessin animé ---------- */
  function accueillir(attente) {
    // page ouverte ailleurs qu'en haut (lien vers un module…) : rien à faire venir
    if (scrollY > 40) return;
    let fin = 0;
    for (const [qui, quand, souffle, choc] of ARRIVEES) {
      const el = document.querySelector(qui);
      if (!el) continue;
      const t = attente + quand;
      el.style.setProperty('--quand', `${t}s`);
      fin = Math.max(fin, t);
      if (calme) continue;
      if (souffle) son.jouer(souffle, t + 0.04);
      if (choc) son.jouer(choc, t + CHOC);
    }
    corps.add('sp-arrive');
    setTimeout(() => corps.remove('sp-arrive', 'sp-descente'), (fin + 1) * 1000);
  }

  /* ---------- film passé ou impossible à lire : l'accueil tout de suite ---------- */
  function quitter(ms) {
    if (fini) return;
    corps.remove('sp-descente', 'sp-attente');
    if (depart) son.finale(FINALE);
    accueillir(0);
    fermer(ms);
  }
  function fermer(ms) {
    fini = true;
    sp.style.transition = `opacity ${ms}ms linear`;
    sp.style.opacity = 0;
    sp.style.pointerEvents = 'none';
    setTimeout(() => {
      document.documentElement.style.overflow = '';
      sp.hidden = true;
      film.pause(); film.removeAttribute('src'); film.load();
      if (adresse) URL.revokeObjectURL(adresse);
      cadre.remove(); bande = null;
    }, ms + 60);
  }

  bouton.addEventListener('pointerdown', () => { if (!parti) appuyer(); });
  for (const n of ['pointerleave', 'pointercancel']) bouton.addEventListener(n, () => { if (!parti) enfoncer(0); });
  bouton.addEventListener('click', (e) => { e.stopPropagation(); if (!parti) lancer(); });
  // un clic pendant le film passe directement à l'accueil
  const passer = () => { if (depart ? performance.now() - depart > 600 : sp.classList.contains('attend')) quitter(350); };
  sp.addEventListener('click', passer);
  addEventListener('keydown', (e) => {
    if (sp.hidden || fini || e.target === enceinte) return;
    if (e.key === 'Escape') return parti ? passer() : undefined;
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (parti) passer(); else lancer();
  });
  debout.addEventListener('change', () => { if (!parti) preparer(); });
  preparer();
  // prêt pour le clavier, mais sans dessiner de contour tant qu'on ne s'en sert pas
  bouton.classList.add('discret');
  bouton.focus({ preventScroll: true });
  bouton.addEventListener('blur', () => bouton.classList.remove('discret'), { once: true });
})();
