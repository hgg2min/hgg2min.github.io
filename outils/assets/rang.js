// Points et grades communs à tout le site (chargé dans <head>, avant les scripts des pages)
// ---------- points et grades (communs à tout le site) ----------
// Points = tout le travail fait. Deux origines :
//   - calculés à partir de ce qui est déjà enregistré : flashcards révisées et mûres, pages blanches, khôlles, séries Placer ;
//   - le registre des points (hgg-pts) : chaque exercice y inscrit ce qu'il rapporte, réponse par réponse (HGG_PTS.add).
//   (hgg-xp : les points des séances et des quiz d'avant le registre, toujours comptés)
// Grades = des points ET une part du programme des DEUX ans maîtrisée : le dernier grade exige d'avoir appris tous les chapitres.
(function () {
  var ld = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var GRADES = [
    { xp: 0, m: 0, t: 'Apprenti géopolitologue', c: '#7A8A99', d: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z' },
    { xp: 1000, m: 0, t: 'Lecteur de cartes', c: '#2E6B3A', d: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20' },
    { xp: 3000, m: 0.01, t: 'Stagiaire au Quai d\'Orsay', c: '#56707F', d: 'M8 3h8v5l-4 2.5L8 8zM12 10.5V21M7 21h10M5 13h14' },
    { xp: 6000, m: 0.03, t: 'Analyste', c: '#0E6E6A', d: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 21 21' },
    { xp: 12000, m: 0.06, t: 'Attaché d\'ambassade', c: '#1F5FA8', d: 'M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M3 13.5h18' },
    { xp: 20000, m: 0.1, t: 'Conseiller diplomatique', c: '#5B3FA0', d: 'M20 4C12 4 7 9 6 17l-2 3M6 17c5 0 9-2.5 11-7M9 13h5' },
    { xp: 32000, m: 0.15, t: 'Consul', c: '#8B4A1C', d: 'M12 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM9 14.2 7.5 21l4.5-2.2 4.5 2.2-1.5-6.8M10 9l1.5 1.5L14.5 7.5' },
    { xp: 50000, m: 0.22, t: 'Premier conseiller', c: '#2F6E8E', d: 'M5 20V9l7-5 7 5v11zM9 20v-6h6v6M12 4v3' },
    { xp: 75000, m: 0.3, t: 'Ambassadeur', c: '#B3372C', d: 'M6 21V3.5M6 4h12l-2.5 4.5L18 13H6' },
    { xp: 110000, m: 0.4, t: 'Négociateur de traités', c: '#9A6B00', d: 'M4 20h7M15 4l5 5-9.5 9.5H5.5v-5zM13 6l5 5' },
    { xp: 160000, m: 0.55, t: 'Commissaire européen', c: '#1B3F8B', d: 'M12 3.5l.9 1.8 2 .3-1.45 1.4.35 2L12 8.1 10.2 9l.35-2L9.1 5.6l2-.3zM5.5 11.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.9-1.8.9.35-2-1.45-1.4 2-.3zM18.5 11.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.9-1.8.9.35-2-1.45-1.4 2-.3zM12 15.5l.9 1.8 2 .3-1.45 1.4.35 2-1.8-.9-1.8.9.35-2-1.45-1.4 2-.3z' },
    { xp: 230000, m: 0.72, t: 'Ministre des Affaires étrangères', c: '#1C3A5F', d: 'M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18' },
    { xp: 320000, m: 0.95, t: 'Secrétaire général de l\'ONU', c: '#0B6FA4', d: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM3 12h18M12 3c-3.2 3.6-3.2 14.4 0 18M12 3c3.2 3.6 3.2 14.4 0 18' },
  ];
  // tout le programme des deux ans : 33 chapitres ; un chapitre pas encore en ligne compte pour 60 articles non maîtrisés
  var CH_TOTAL = 33, PER_CH = 60;
  // barème des points calculés (voir MODE-D-EMPLOI) : flashcard révisée 3, carte mûre 10, page blanche 20 × meilleure note
  // + 40 par tentative (5 au plus par sujet), khôlle 150, série Placer terminée jusqu'à 10
  var B = { flash: 3, mure: 10, pbNote: 20, pbTry: 40, kholle: 150 };
  function derived() {
    var log = ld('hgg-srs-log', {}), srs = ld('hgg-srs', {}), pl = ld('hgg-placer', {}), pb = ld('hgg-pb', {}), kh = ld('hgg-kholles', []), k;
    var o = { flash: 0, mure: 0, pb: 0, kholle: 0, placerS: 0 };
    for (k in log) o.flash += B.flash * ((log[k] && log[k].n) || 0);
    for (k in srs) if (srs[k] && srs[k].s === 'review' && srs[k].ivl >= 21) o.mure += B.mure;
    for (k in pl) o.placerS += Math.round(((pl[k] && pl[k].sum) || 0) / 10);
    for (k in pb) o.pb += Math.round(((pb[k] && pb[k].best) || 0) * B.pbNote) + B.pbTry * Math.min(5, (pb[k] && pb[k].n) || 0);
    if (Array.isArray(kh)) o.kholle = B.kholle * kh.length;
    o.xp = Math.round(ld('hgg-xp', {}).xp || 0);
    return o;
  }
  function score() {
    var o = derived(), p = o.flash + o.mure + o.placerS + o.pb + o.kholle + o.xp;
    return Math.round(p + ledgerTotal(ledger()));
  }
  // maîtrise : calculée par le tableau de bord (articles maîtrisés par chapitre), rapportée aux 33 chapitres des deux ans
  function mastery() {
    var M = ld('hgg-maitrise', null); if (!M || !M.ch) return { share: 0, done: 0, total: CH_TOTAL * PER_CH };
    var tot = 0, got = 0, n = 0; for (var c in M.ch) { tot += M.ch[c][1]; got += M.ch[c][0]; n++; }
    tot += Math.max(0, CH_TOTAL - n) * PER_CH;
    return { share: tot ? got / tot : 0, done: got, total: tot };
  }
  function ix(pts, share) { var k = 0; GRADES.forEach(function (g, i) { if (pts >= g.xp && share >= g.m - 1e-9) k = i; }); return k; }
  function now() { var s = score(), m = mastery(); return { pts: s, m: m, k: ix(s, m.share) }; }
  window.HGG_RANK = { GRADES: GRADES, score: score, mastery: mastery, ix: ix, now: now, derived: derived, B: B };

  // ---------- registre des points (hgg-pts, synchronisé) ----------
  // Une ligne par appareil, pour additionner sans rien perdre ce qui est fait sur le téléphone et sur l'ordinateur (fusion : sync.js) :
  //   { dev: { <appareil>: { t: dernière écriture, by: { source: points }, d: { 'AAAA-MM-JJ': points }, bj: jour du dernier bonus } } }
  var KEY = 'hgg-pts';
  var SRC = {
    seance: 'Séances d\'apprentissage', quiz: 'Quiz', geo: 'Jeux de géographie', placer: 'Placer : frise et carte', defi: 'Défi du jour',
    sprint: 'Mode 2 minutes', plan: 'Plan de dissertation', og: 'Ordre de grandeur', qc: 'Questions de cours', pb: 'Page blanche',
    frise: 'Frises', carte: 'Cartes mentales', test: 'Me tester (fiches)', methode: 'Méthode', erreurs: 'Mes erreurs', flash: 'Flashcards', bonus: 'Bonus du jour',
  };
  function devId() {
    try { var d = localStorage.getItem('hgg-dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('hgg-dev', d); } return d; } catch (e) { return 'x'; }
  }
  // même « jour » que la page Progression : il bascule à 4 h du matin
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function day0() { var d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); return d; }
  function dayOf(t) { var d = new Date(t || Date.now()); if (d.getHours() < 4) d.setDate(d.getDate() - 1); return ymd(d); }
  function ledger() { var L = ld(KEY, null); return L && typeof L === 'object' && L.dev && typeof L.dev === 'object' ? L : { dev: {} }; }
  function ledgerTotal(L) { var t = 0; for (var id in L.dev) { var by = (L.dev[id] && L.dev[id].by) || {}; for (var s in by) t += +by[s] || 0; } return t; }
  function ledgerBy(L) { var o = {}; for (var id in L.dev) { var by = (L.dev[id] && L.dev[id].by) || {}; for (var s in by) o[s] = (o[s] || 0) + (+by[s] || 0); } return o; }
  function ledgerDay(L, k) { var t = 0; for (var id in L.dev) { var d = (L.dev[id] && L.dev[id].d) || {}; t += +d[k] || 0; } return t; }
  // jours d'affilée avec des points (hier, avant-hier…), pour le bonus du jour
  function streak(L) {
    var n = 0, d = day0();
    for (var i = 0; i < 60; i++) { d.setDate(d.getDate() - 1); if (ledgerDay(L, ymd(d)) > 0) n++; else break; }
    return n;
  }
  // points d'un jour : le registre + les flashcards révisées ce jour-là (comptées à part, dans leur journal)
  function onDay(k) { var log = ld('hgg-srs-log', {}); return ledgerDay(ledger(), k) + B.flash * ((log[k] && log[k].n) || 0); }
  function week() {
    var d = day0(), back = (d.getDay() + 6) % 7, t = 0;   // depuis lundi
    for (var i = 0; i <= back; i++) { var x = new Date(d); x.setDate(d.getDate() - i); t += onDay(ymd(x)); }
    return t;
  }
  function weekId() { var d = day0(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); }
  function write(src, n) {
    var L = ledger(), id = devId(), me = L.dev[id] || (L.dev[id] = { by: {}, d: {} }), k = dayOf();
    me.by = me.by || {}; me.d = me.d || {};
    me.by[src] = (me.by[src] || 0) + n; me.d[k] = (me.d[k] || 0) + n; me.t = Date.now();
    var ks = Object.keys(me.d).sort(); while (ks.length > 120) delete me.d[ks.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) {}
    return L;
  }
  // bonus du jour : au premier point gagné de la journée, 20 points + 5 par jour d'affilée (jusqu'à 50)
  function bonus() {
    var L = ledger(), k = dayOf(), id;
    for (id in L.dev) if (L.dev[id] && L.dev[id].bj === k) return 0;
    var s = streak(L), n = Math.min(50, 20 + 5 * s);
    L = write('bonus', n); L.dev[devId()].bj = k;
    try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) {}
    return { n: n, s: s };
  }

  // ---------- affichage : compteur en direct, « +n » qui s'envole, promotion ----------
  var sess = 0, chip = null, hideT = 0, pushT = 0;
  var fmt = function (n) { return Math.round(n).toLocaleString('fr-FR'); };
  function medal(k, sz) { var g = GRADES[k]; return '<span class="hgg-med" style="--g:' + g.c + ';width:' + sz + 'px;height:' + sz + 'px" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + g.d + '"/></svg></span>'; }
  function paintChip(R) {
    if (!document.body) return;
    if (!chip) {
      chip = document.createElement('div'); chip.className = 'hgg-chip'; chip.setAttribute('role', 'status'); chip.setAttribute('aria-live', 'polite');
      chip.innerHTML = '<span class="hgg-chip-s">★</span><b>0</b><small>pts</small><i><u></u></i>';
      document.body.appendChild(chip);
    }
    R = R || now();
    var g = GRADES[R.k], nx = GRADES[R.k + 1], pc = nx ? Math.max(0, Math.min(100, (R.pts - g.xp) / (nx.xp - g.xp) * 100)) : 100;
    chip.querySelector('b').textContent = '+' + fmt(sess);
    chip.querySelector('u').style.width = pc + '%';
    chip.style.setProperty('--g', g.c);
    chip.title = 'Points gagnés pendant cet exercice · total : ' + fmt(R.pts) + ' pts · ' + g.t + (nx ? ' · prochain grade : ' + nx.t + ' à ' + fmt(nx.xp) + ' pts' : '');
  }
  function showChip(R) {
    paintChip(R); if (!chip) return;
    chip.classList.add('on');
    clearTimeout(hideT);
    if (!document.documentElement.classList.contains('hgg-exo')) hideT = setTimeout(function () { if (chip) chip.classList.remove('on'); }, 3500);
  }
  function pop(txt, at, cls) {
    if (!document.body) return;
    var r = null;
    if (at && at.getBoundingClientRect) { r = at.getBoundingClientRect(); if (!r.width && !r.height) r = null; }
    if (!r && chip && chip.classList.contains('on')) r = chip.getBoundingClientRect();
    var f = document.createElement('span'); f.className = 'hgg-ptpop' + (cls ? ' ' + cls : ''); f.textContent = txt;
    if (r) { f.style.left = Math.round(Math.min(innerWidth - 60, r.right - 8)) + 'px'; f.style.top = Math.round(Math.max(8, r.top - 6)) + 'px'; }
    else { f.style.left = '50%'; f.style.top = '72px'; }
    document.body.appendChild(f); setTimeout(function () { f.remove(); }, 1300);
  }
  // bandeaux (promotion, bonus du jour) : l'un après l'autre, jamais superposés
  var busy = 0;
  function toast(html, c) {
    var wait = Math.max(0, busy - Date.now()); busy = Date.now() + wait + 3300;
    setTimeout(function () {
      if (!document.body) return;
      var d = document.createElement('div'); d.className = 'hgg-promo'; d.setAttribute('role', 'status'); if (c) d.style.setProperty('--g', c);
      d.innerHTML = html; document.body.appendChild(d);
      setTimeout(function () { d.classList.add('out'); }, 2800); setTimeout(function () { d.remove(); }, 3300);
    }, wait);
  }
  // promotion : le grade monte (une seule fois par grade, sur cet appareil)
  function checkGrade(R) {
    R = R || now();
    var seen = parseInt(localStorage.getItem('hgg-grade-vu'), 10);
    try { localStorage.setItem('hgg-grade-vu', String(R.k)); } catch (e) {}
    if (isNaN(seen) || R.k <= seen) return R;
    var g = GRADES[R.k];
    toast(medal(R.k, 64) + '<span><small>Promotion !</small><b>' + g.t + '</b></span>', g.c);
    try { if (navigator.vibrate) navigator.vibrate([15, 50, 15, 50, 30]); } catch (e) {}
    return R;
  }
  function after(n, o, quiet) {
    o = o || {};
    var b = bonus();
    sess += n + (b ? b.n : 0);
    var R = checkGrade();
    if (!quiet) { showChip(R); if (n) pop('+' + fmt(n), o.at); }
    else if (chip) paintChip(R);
    if (b) setTimeout(function () { toast('<span class="hgg-sun" aria-hidden="true">☀</span><span><small>Bonus du jour</small><b>+' + b.n + ' pts' + (b.s ? ' · ' + (b.s + 1) + ' jours d\'affilée' : '') + '</b></span>', '#C2410C'); }, quiet ? 0 : 500);
    clearTimeout(pushT);
    pushT = setTimeout(function () { try { if (window.HGG_CLOUD && HGG_CLOUD.pushXp) HGG_CLOUD.pushXp().catch(function () {}); } catch (e) {} }, 20000);
  }
  window.HGG_PTS = {
    SRC: SRC, day: dayOf, onDay: onDay, week: week, weekId: weekId, fmt: fmt, medal: medal,
    total: function () { return ledgerTotal(ledger()); },
    by: function () { return ledgerBy(ledger()); },
    // un exercice gagne n points : registre + compteur + « +n » (o.at : l'élément près duquel il s'envole ; o.quiet : l'exercice affiche lui-même)
    add: function (src, n, o) {
      n = Math.round(+n || 0); if (n <= 0) return 0;
      write(src, n); after(n, o, o && o.quiet);
      return n;
    },
    // points déjà comptés ailleurs (flashcards, page blanche, khôlle) : on les montre seulement
    show: function (n, o) { n = Math.round(+n || 0); if (n <= 0) return 0; after(n, o, o && o.quiet); return n; },
    session: function () { return sess; },
    pop: function (txt, at) { pop(txt, at); },
  };
  // un nouvel exercice commence (mode exercice) : le compteur repart de zéro
  try {
    var wasExo = false;
    new MutationObserver(function () {
      var on = document.documentElement.classList.contains('hgg-exo');
      if (on && !wasExo) { sess = 0; clearTimeout(hideT); if (chip) chip.classList.remove('on'); }
      if (!on && wasExo && chip && chip.classList.contains('on')) { clearTimeout(hideT); hideT = setTimeout(function () { if (chip) chip.classList.remove('on'); }, 3500); }
      wasExo = on;
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  } catch (e) {}
})();

// Programme du jour (plan de révision) : un exercice n'est coché qu'une fois TERMINÉ (pas en ouvrant la page).
// k = 'frise' | 'pb' | 'placer' | '2min' ; même « jour » que la page Progression (bascule à 4 h du matin).
window.HGG_PLAN_DONE = function (k) {
  try {
    var d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1);
    var t = d.toISOString().slice(0, 10), all = JSON.parse(localStorage.getItem('hgg-plan-done') || '{}') || {};
    all[t] = all[t] || {}; all[t][k] = 1;
    for (var x in all) if (x < t) delete all[x];
    localStorage.setItem('hgg-plan-done', JSON.stringify(all));
  } catch (e) {}
};
