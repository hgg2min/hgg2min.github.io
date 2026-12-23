/* L'entrée du site : un gros bouton rouge en 3D sur son pupitre, devant la fusée ; on l'enfonce, et le film du
   lancement part (silo, décollage, caméra accrochée à la fusée puis larguée), jusqu'à l'accueil.
   Tout est calculé à l'avance (sources et mode d'emploi : outils/entree/) : la page ne fait qu'afficher
   deux images, onze positions du bouton et une vidéo. Elle marche donc de la même façon sur tous les appareils.
   Une seule fois par session (clé « hgg-in »). */
(() => {
  const sp = document.getElementById('splash');
  if (!sp || sp.hidden) return;
  const $ = (id) => document.getElementById(id);
  const cadre = $('sp-cadre'), fond = $('sp-fond'), pupitre = $('sp-pupitre'), image = $('sp-image'), poses = $('sp-poses'), bouton = $('sp-buzzer'), film = $('sp-film');
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const debout = matchMedia('(max-aspect-ratio: 1/1)'); // téléphone tenu droit : images et film faits pour lui
  const POSES = 11, DERNIERE = POSES - 1;
  const FONDU = 0.8; // secondes : le film se fond dans l'accueil avant sa dernière image
  const ATTENTE = 10000; // ms : au-delà, si le film n'est pas arrivé, on entre sans lui
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let bande = null, pose = 0, vise = 0, dessinee = -1, raf = 0, avant = 0;
  let parti = false, fini = false, depart = 0, prete = Promise.resolve(false), adresse = '';

  /* ---------- les images et le film du bon format ---------- */
  function preparer() {
    const f = debout.matches ? 'telephone' : 'ordinateur', base = `assets/entree/${f}-`;
    sp.dataset.format = f;
    sp.classList.remove('pret');
    const charge = (el, src) => { el.src = src; return el.decode ? el.decode() : new Promise((ok, non) => { el.onload = ok; el.onerror = non; }); };
    Promise.all([charge(fond, `${base}silo.webp`), charge(image, `${base}pupitre.webp`)])
      .then(() => { if (sp.dataset.format === f) sp.classList.add('pret'); })
      .catch(() => sp.classList.add('nu')); // images introuvables : un bouton rouge tout simple
    const b = new Image();
    bande = null;
    charge(b, `${base}bouton.webp`).then(() => { bande = b; poses.width = b.naturalWidth; poses.height = b.naturalHeight / POSES; dessinee = -1; dessiner(); }).catch(() => {});
    if (calme || (navigator.connection && navigator.connection.saveData)) return;
    // le film est chargé en entier avant de partir : aucune coupure, et il marche aussi hors ligne
    prete = fetch(`${base}film.mp4`).then((r) => { if (!r.ok) throw r; return r.blob(); }).then((d) => {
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

  /* ---------- un peu de profondeur : le silo et le pupitre glissent l'un devant l'autre avec la souris ---------- */
  let mx = 0, my = 0, x = 0, y = 0, glisse = 0;
  function profondeur() {
    if (parti) { mx = my = 0; }
    x += (mx - x) * (parti ? 0.4 : 0.08); y += (my - y) * (parti ? 0.4 : 0.08);
    fond.style.transform = `translate(${(-x * 0.9).toFixed(3)}%,${(-y * 0.5).toFixed(3)}%)`;
    pupitre.style.transform = `translate(${(x * 0.7).toFixed(3)}%,${(y * 0.35).toFixed(3)}%)`;
    glisse = Math.abs(mx - x) + Math.abs(my - y) > 0.002 ? requestAnimationFrame(profondeur) : 0;
  }
  const relancer = () => { if (!glisse) glisse = requestAnimationFrame(profondeur); };
  if (!calme && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    sp.addEventListener('pointermove', (e) => { if (parti) return; mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; relancer(); }, { passive: true });
  }

  /* ---------- le lancement ---------- */
  async function lancer() {
    if (parti) return;
    parti = true;
    sp.classList.add('appuye');
    try { sessionStorage.setItem('hgg-in', '1'); } catch (e) {}
    enfoncer(DERNIERE);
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
    film.onended = () => quitter(250);
    (function suivre() {
      if (fini) return;
      if (film.duration && film.currentTime >= film.duration - FONDU) return quitter(FONDU * 1000);
      requestAnimationFrame(suivre);
    })();
  }

  /* ---------- fondu vers l'accueil ---------- */
  function quitter(ms) {
    if (fini) return;
    fini = true;
    document.documentElement.style.overflow = '';
    document.body.classList.add('sp-arrive');
    sp.style.transition = `opacity ${ms}ms cubic-bezier(.45,0,.4,1)`;
    cadre.style.transition = `transform ${ms}ms cubic-bezier(.3,0,.2,1)`;
    sp.style.opacity = 0;
    sp.style.pointerEvents = 'none';
    cadre.style.transform = 'scale(1.05)';
    setTimeout(() => {
      sp.hidden = true;
      film.pause(); film.removeAttribute('src'); film.load();
      if (adresse) URL.revokeObjectURL(adresse);
      cadre.remove(); bande = null;
    }, ms + 60);
  }

  bouton.addEventListener('pointerdown', () => { if (!parti) enfoncer(DERNIERE); });
  for (const n of ['pointerleave', 'pointercancel']) bouton.addEventListener(n, () => { if (!parti) enfoncer(0); });
  bouton.addEventListener('click', (e) => { e.stopPropagation(); if (!parti) lancer(); });
  // un clic pendant le film passe directement à l'accueil
  const passer = () => { if (depart ? performance.now() - depart > 600 : sp.classList.contains('attend')) quitter(350); };
  sp.addEventListener('click', passer);
  addEventListener('keydown', (e) => {
    if (sp.hidden || fini) return;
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
