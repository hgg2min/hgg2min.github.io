// Icônes « géopolitique » du site (traits, 24 × 24) : casques, chars, avions, colombes… HGG_ICONE(nom, classe)
(function () {
  var I = {
    casque: 'M3.5 15.5h17M5.5 15.5C5.5 10.5 8.5 7 12 7s6.5 3.5 6.5 8.5M12 7V4.5M8.5 9.5 12 4.5l3.5 5M2 17.5c3 1.2 17 1.2 20 0',
    char: 'M4 17h15a2 2 0 0 1 0 4H5a2 2 0 0 1-1-4zM6 17v-3.5h10V17M8.5 13.5V11h5v2.5M13.5 12h8M7 19h.01M10.5 19h.01M14 19h.01M17.5 19h.01',
    avion: 'M21 15v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5.5z',
    colombe: 'M4 14c4 0 6-3 7-7 1 3 3 5 6 5l4-2-1.5 3.5C18 17 15 19 11 19H7l-3 2 .8-3.2C3.6 16.9 3.2 15.5 4 14zM14.5 9.5h.01',
    drapeau: 'M5 21V3.5M5 4h12l-2.5 4L17 12H5',
    mur: 'M3 5h18v14H3zM3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19',
    chaine: 'M9.5 14.5l-2.3 2.3a3 3 0 0 1-4.2-4.2l3.2-3.2a3 3 0 0 1 4.2 0M14.5 9.5l2.3-2.3a3 3 0 0 1 4.2 4.2l-3.2 3.2a3 3 0 0 1-4.2 0M8 3.5l.8 2.2M3.5 8l2.2.8M20.5 16l-2.2-.8M16 20.5l-.8-2.2',
    globe: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c2.6 2.6 3.6 5.4 3.6 8.5s-1 5.9-3.6 8.5c-2.6-2.6-3.6-5.4-3.6-8.5s1-5.9 3.6-8.5z',
    usine: 'M3 21V11l5 3v-3l5 3V7h3v14zM18 21V4h3v17M2 21h20',
    bougie: 'M9 10h6v11H9zM12 10V7.5M12 3.5c1.3 1.3 1.6 2.4 0 4-1.6-1.6-1.3-2.7 0-4z',
    etoile: 'm12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z',
    medaille: 'M8 3l4 6 4-6M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 12.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z',
    boussole: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM15.5 8.5l-2 5-5 2 2-5z',
    carte: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    plume: 'M20 4C12 4 7 9 5.5 16L4 20l4-1.5C15 17 20 12 20 4zM5.5 16 13 9',
    micro: 'M9 3h6v11H9zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
    jumelles: 'M4 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0zM13 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0zM11 11h2M5 9l2-5h3l1 5M19 9l-2-5h-3l-1 5',
  };
  window.HGG_ICONES = I;
  window.HGG_ICONE = function (n, cls) {
    return '<svg class="' + (cls || 'ico') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + (I[n] || I.globe) + '"/></svg>';
  };
})();
