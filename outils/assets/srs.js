// Planificateur des flashcards : réglages par défaut d'Anki (SM-2), partagé par « Flashcards » (revision.html) et la séance d'apprentissage (exercices.html).
// L'état de chaque carte est dans le localStorage « hgg-srs » (synchronisé par sync.js).
(function () {
  const MIN = 60000, DAY = 86400000;
  const CONF = { learn: [1, 10], relearn: [10], graduating: 1, easyIvl: 4, ease: 2.5, easyBonus: 1.3, hardIvl: 1.2, newPerDay: 20, learnAhead: 20 };
  const today = () => { const d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); };   // le jour Anki change à 4 h
  const startOfToday = () => { const d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1); d.setHours(4, 0, 0, 0); return d.getTime(); };
  // intervalle proposé pour chaque bouton (1 = à revoir, 2 = difficile, 3 = correct, 4 = facile), en minutes ou en jours
  function next(c, btn, now) {
    const steps = c.s === 'relearn' ? CONF.relearn : CONF.learn;
    if (c.s === 'new' || c.s === 'learn' || c.s === 'relearn') {
      const step = c.step || 0;
      const toReview = (ivl) => ({ s: 'review', ivl, ease: c.ease || CONF.ease, due: startOfToday() + ivl * DAY, lapses: c.lapses || 0 });
      if (btn === 1) return { ...c, s: c.s === 'new' ? 'learn' : c.s, step: 0, due: now + steps[0] * MIN, m: steps[0] };
      if (btn === 2) { const m = step === 0 && steps.length > 1 ? (steps[0] + steps[1]) / 2 : steps[step] * 1.5; return { ...c, s: c.s === 'new' ? 'learn' : c.s, step, due: now + m * MIN, m }; }
      if (btn === 3) {
        if (step + 1 < steps.length) return { ...c, s: c.s === 'new' ? 'learn' : c.s, step: step + 1, due: now + steps[step + 1] * MIN, m: steps[step + 1] };
        return toReview(c.s === 'relearn' ? Math.max(1, Math.round(c.ivl * 0)) || 1 : CONF.graduating);
      }
      return toReview(c.s === 'relearn' ? Math.max(1, (c.ivl || 1) + 1) : CONF.easyIvl);
    }
    // carte en révision
    const late = Math.max(0, Math.floor((now - c.due) / DAY));
    if (btn === 1) return { ...c, s: 'relearn', step: 0, ease: Math.max(1.3, c.ease - 0.2), lapses: (c.lapses || 0) + 1, ivl: c.ivl, due: now + CONF.relearn[0] * MIN, m: CONF.relearn[0] };
    const hard = Math.max(c.ivl + 1, Math.round(c.ivl * CONF.hardIvl));
    const good = Math.max(hard + 1, Math.round((c.ivl + late / 2) * c.ease));
    const easy = Math.max(good + 1, Math.round((c.ivl + late) * c.ease * CONF.easyBonus));
    const ivl = btn === 2 ? hard : btn === 3 ? good : easy;
    const ease = btn === 2 ? Math.max(1.3, c.ease - 0.15) : btn === 4 ? c.ease + 0.15 : c.ease;
    return { ...c, s: 'review', ivl, ease, due: startOfToday() + ivl * DAY };
  }
  const fmt = (r) => r.m !== undefined && r.s !== 'review' ? (r.m < 1 ? '< 1 min' : Math.round(r.m) + ' min') : (r.ivl < 30 ? r.ivl + ' j' : r.ivl < 365 ? (r.ivl / 30).toFixed(1).replace('.0', '').replace('.', ',') + ' mois' : (r.ivl / 365).toFixed(1).replace('.', ',') + ' an');
  window.HGG_SRS = { MIN, DAY, CONF, today, startOfToday, next, fmt };
})();
