// Calendrier des DS de 1re année ECG 2026-2027 (planning de la classe).
// Les DS d'HGG (« HGG-ESH », le samedi) deviennent des échéances automatiques ; le colloscope, lui, est propre à chacun (import .ics).
window.HGG_DS = {
  nom: 'Calendrier DS 1ECG',
  hgg: [
    { d: '2026-10-03', t: 'DS HGG-ESH n°1' },
    { d: '2026-12-05', t: 'DS HGG-ESH n°2' },
    { d: '2027-01-16', t: 'DS HGG-ESH n°3' },
    { d: '2027-03-27', t: 'DS HGG-ESH n°4' },
    { d: '2027-05-18', t: 'Concours blanc (18-21 mai)' }
  ],
  // pour information : les autres DS de la classe (pas utilisés pour le plan de géopolitique)
  autres: [
    ['2026-09-17', 'Maths APRO 1'], ['2026-09-26', 'Philo'], ['2026-10-06', 'Français'], ['2026-10-09', 'Maths appRO 2 / appLI 1'],
    ['2026-11-07', 'LV2'], ['2026-11-20', 'Maths APRO 3'], ['2026-11-21', 'Anglais'], ['2026-11-28', 'Philo'],
    ['2026-12-11', 'Maths appRO 4 / appLI 2'], ['2027-01-09', 'Français'], ['2027-01-22', 'Maths appRO 5 / appLI 3'], ['2027-01-30', 'LV2'],
    ['2027-03-05', 'Maths appRO 6 / appLI 4'], ['2027-03-13', 'Français'], ['2027-03-20', 'Anglais'], ['2027-03-30', 'Maths APRO 7'],
    ['2027-04-03', 'Philo'], ['2027-04-30', 'Maths appRO 8 / appLI 5'], ['2027-05-28', 'Simulation ONU HGG']
  ],
  // le prochain DS d'HGG à partir d'aujourd'hui (ou null)
  next: function () {
    var n = new Date(), t = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
    for (var i = 0; i < this.hgg.length; i++) if (this.hgg[i].d >= t) return this.hgg[i];
    return null;
  }
};
