// Points et grades communs à tout le site (chargé dans <head>, avant les scripts des pages)
// ---------- points et grades (communs à tout le site) ----------
// Points = tout le travail fait : séances et quiz, flashcards révisées et mûres, séries Placer, pages blanches, khôlles.
// Grades = des points ET une part du programme des DEUX ans maîtrisée : le dernier grade exige d'avoir appris tous les chapitres.
(function () {
  var ld = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var GRADES = [
    { xp: 0, m: 0, t: 'Apprenti géopolitologue', c: '#7A8A99', d: 'M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z' },
    { xp: 300, m: 0, t: 'Lecteur de cartes', c: '#2E6B3A', d: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20' },
    { xp: 1000, m: 0.02, t: 'Analyste', c: '#0E6E6A', d: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 21 21' },
    { xp: 2500, m: 0.05, t: 'Attaché d\'ambassade', c: '#1F5FA8', d: 'M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M3 13.5h18' },
    { xp: 5000, m: 0.1, t: 'Conseiller diplomatique', c: '#5B3FA0', d: 'M20 4C12 4 7 9 6 17l-2 3M6 17c5 0 9-2.5 11-7M9 13h5' },
    { xp: 9000, m: 0.2, t: 'Consul', c: '#8B4A1C', d: 'M12 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM9 14.2 7.5 21l4.5-2.2 4.5 2.2-1.5-6.8M10 9l1.5 1.5L14.5 7.5' },
    { xp: 15000, m: 0.35, t: 'Ambassadeur', c: '#B3372C', d: 'M6 21V3.5M6 4h12l-2.5 4.5L18 13H6' },
    { xp: 24000, m: 0.55, t: 'Négociateur de traités', c: '#9A6B00', d: 'M4 20h7M15 4l5 5-9.5 9.5H5.5v-5zM13 6l5 5' },
    { xp: 36000, m: 0.75, t: 'Ministre des Affaires étrangères', c: '#1C3A5F', d: 'M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18' },
    { xp: 50000, m: 0.95, t: 'Secrétaire général de l\'ONU', c: '#0B6FA4', d: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM3 12h18M12 3c-3.2 3.6-3.2 14.4 0 18M12 3c3.2 3.6 3.2 14.4 0 18' },
  ];
  // tout le programme des deux ans : 33 chapitres ; un chapitre pas encore en ligne compte pour 60 articles non maîtrisés
  var CH_TOTAL = 33, PER_CH = 60;
  function score() {
    var p = (ld('hgg-xp', {}).xp || 0), log = ld('hgg-srs-log', {}), srs = ld('hgg-srs', {}), pl = ld('hgg-placer', {}), pb = ld('hgg-pb', {}), kh = ld('hgg-kholles', []), k;
    for (k in log) p += 2 * ((log[k] && log[k].n) || 0);                                  // 2 pts par flashcard révisée
    for (k in srs) if (srs[k] && srs[k].s === 'review' && srs[k].ivl >= 21) p += 10;       // +10 par carte mûre
    for (k in pl) p += Math.round(((pl[k] && pl[k].sum) || 0) / 10);                       // Placer : jusqu'à 10 pts par série
    for (k in pb) p += Math.round(((pb[k] && pb[k].best) || 0) * 4) + 5 * Math.min(5, (pb[k] && pb[k].n) || 0);   // page blanche
    if (Array.isArray(kh)) p += 40 * kh.length;                                            // khôlle enregistrée
    return Math.round(p);
  }
  // maîtrise : calculée par le tableau de bord (articles maîtrisés par chapitre), rapportée aux 33 chapitres des deux ans
  function mastery() {
    var M = ld('hgg-maitrise', null); if (!M || !M.ch) return { share: 0, done: 0, total: CH_TOTAL * PER_CH };
    var tot = 0, got = 0, n = 0; for (var c in M.ch) { tot += M.ch[c][1]; got += M.ch[c][0]; n++; }
    tot += Math.max(0, CH_TOTAL - n) * PER_CH;
    return { share: tot ? got / tot : 0, done: got, total: tot };
  }
  function ix(pts, share) { var k = 0; GRADES.forEach(function (g, i) { if (pts >= g.xp && share >= g.m - 1e-9) k = i; }); return k; }
  window.HGG_RANK = { GRADES: GRADES, score: score, mastery: mastery, ix: ix, now: function () { var s = score(), m = mastery(); return { pts: s, m: m, k: ix(s, m.share) }; } };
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
