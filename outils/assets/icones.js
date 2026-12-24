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
    chrono: 'M12 8v5l3 2M9 2h6M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    medaille: 'M8 3l4 6 4-6M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 12.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z',
    boussole: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM15.5 8.5l-2 5-5 2 2-5z',
    carte: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
    plume: 'M20 4C12 4 7 9 5.5 16L4 20l4-1.5C15 17 20 12 20 4zM5.5 16 13 9',
    micro: 'M9 3h6v11H9zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
    boucle: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M6.2 2.8v4.4h4.4',
    balance: 'M12 4v16M7 20h10M5 7h14M5 7l-3 6a3.3 3.3 0 0 0 6 0zM19 7l-3 6a3.3 3.3 0 0 0 6 0z',
    cible: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
    regle: 'M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
    question: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.2v.1',
    repere: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
    calendrier: 'M4 5.5h16v15H4zM4 10h16M8.5 3v5M15.5 3v5',
    colonnes: 'M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10M2 10h20L12 3z',
    tasse: 'M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3',
    jumelles: 'M4 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0zM13 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0zM11 11h2M5 9l2-5h3l1 5M19 9l-2-5h-3l-1 5',
  };
  window.HGG_ICONES = I;
  window.HGG_ICONE = function (n, cls) {
    return '<svg class="' + (cls || 'ico') + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + (I[n] || I.globe) + '"/></svg>';
  };
})();
// Drapeaux simplifiés (30 × 20) pour les frises : un coup d'œil suffit pour savoir qui agit.
(function () {
  var st = function (cs, vert) { var n = cs.length; return cs.map(function (c, i) { return vert ? '<rect x="' + (30 / n * i) + '" width="' + (30 / n + .2) + '" height="20" fill="' + c + '"/>' : '<rect y="' + (20 / n * i) + '" width="30" height="' + (20 / n + .2) + '" fill="' + c + '"/>'; }).join(''); };
  var star = function (cx, cy, r, c) { var p = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; p.push((cx + rr * Math.cos(a)).toFixed(2) + ',' + (cy + rr * Math.sin(a)).toFixed(2)); } return '<polygon points="' + p.join(' ') + '" fill="' + c + '"/>'; };
  var F = {
    fr: st(['#0055A4', '#fff', '#EF4135'], 1),
    us: st(['#B22234', '#fff', '#B22234', '#fff', '#B22234', '#fff', '#B22234']) + '<rect width="13" height="11" fill="#3C3B6E"/>' + star(4, 3.5, 1.6, '#fff') + star(9, 3.5, 1.6, '#fff') + star(6.5, 7.5, 1.6, '#fff'),
    gb: '<rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0L0 20" stroke="#C8102E" stroke-width="1.4"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#C8102E" stroke-width="3.4"/>',
    urss: '<rect width="30" height="20" fill="#CC0000"/>' + star(6, 4.5, 2.2, '#FFD700') + '<path d="M4 12.5l4 4M8 12.5l-3 3.5" stroke="#FFD700" stroke-width="1.2"/>',
    ru: st(['#fff', '#0039A6', '#D52B1E']),
    de1: st(['#111', '#fff', '#DD0000']),
    de: st(['#111', '#DD0000', '#FFCE00']),
    rda: st(['#111', '#DD0000', '#FFCE00']) + '<circle cx="15" cy="10" r="3.2" fill="#7AB648" stroke="#FFCE00" stroke-width=".8"/>',
    at: st(['#ED2939', '#fff', '#ED2939']),
    it: st(['#009246', '#fff', '#CE2B37'], 1),
    es: st(['#C60B1E', '#FFC400', '#6C3B8B']),
    jp: '<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#BC002D"/>',
    cn: '<rect width="30" height="20" fill="#DE2910"/>' + star(6, 6, 3.2, '#FFDE00') + star(11.5, 2.8, 1, '#FFDE00') + star(13, 6, 1, '#FFDE00') + star(11.5, 9.2, 1, '#FFDE00'),
    roc: '<rect width="30" height="20" fill="#FE0000"/><rect width="15" height="10" fill="#000095"/><circle cx="7.5" cy="5" r="2.6" fill="#fff"/>',
    vn: '<rect width="30" height="20" fill="#DA251D"/>' + star(15, 10.5, 5.5, '#FFFF00'),
    kp: st(['#024FA2', '#ED1C27', '#ED1C27', '#ED1C27', '#024FA2']) + '<circle cx="10" cy="10" r="3.6" fill="#fff"/>' + star(10, 10.3, 3.1, '#ED1C27'),
    dz: st(['#006233', '#fff'], 1) + '<circle cx="15" cy="10" r="5" fill="#D21034"/><circle cx="16.6" cy="10" r="4.1" fill="#fff"/><rect x="15" width="0" height="0"/>' + star(17.6, 10, 2.2, '#D21034'),
    il: '<rect width="30" height="20" fill="#fff"/><rect y="2" width="30" height="2.6" fill="#0038B8"/><rect y="15.4" width="30" height="2.6" fill="#0038B8"/><path d="M15 6.2l3.3 5.7h-6.6zM15 13.8l-3.3-5.7h6.6z" fill="none" stroke="#0038B8" stroke-width=".9"/>',
    arab: st(['#111', '#fff', '#007A3D']) + '<path d="M0 0l11 10L0 20z" fill="#CE1126"/>',
    eg: st(['#CE1126', '#fff', '#111']) + '<circle cx="15" cy="10" r="1.6" fill="#C09300"/>',
    onu: '<rect width="30" height="20" fill="#5B92E5"/><circle cx="15" cy="10" r="5.5" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M15 4.5v11M9.5 10h11" stroke="#fff" stroke-width=".8"/>',
    eu: '<rect width="30" height="20" fill="#003399"/>' + (function () { var h = ''; for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; h += star(15 + 6 * Math.cos(a), 10 + 6 * Math.sin(a), 1, '#FFCC00'); } return h; })(),
    in: st(['#FF9933', '#fff', '#138808']) + '<circle cx="15" cy="10" r="2.4" fill="none" stroke="#000080" stroke-width=".8"/>',
    id: st(['#CE1126', '#fff']),
    mm: st(['#FECB00', '#34B233', '#EA2839']) + star(15, 10.8, 5.5, '#fff'),
    my: st(['#CC0001', '#fff', '#CC0001', '#fff', '#CC0001', '#fff', '#CC0001']) + '<rect width="15" height="11.5" fill="#010066"/><circle cx="6.5" cy="5.8" r="3.6" fill="#FC0"/><circle cx="7.6" cy="5.8" r="3" fill="#010066"/>' + star(11.3, 5.8, 1.8, '#FC0'),
    nl: st(['#AE1C28', '#fff', '#21468B']),
    pl: st(['#fff', '#DC143C']),
    pt: '<rect width="12" height="20" fill="#006600"/><rect x="12" width="18" height="20" fill="#FF0000"/><circle cx="12" cy="10" r="3.4" fill="#FFCC00"/>',
    ma: '<rect width="30" height="20" fill="#C1272D"/>' + '<polygon points="15,5 16.3,9 20.5,9 17.1,11.4 18.4,15.4 15,13 11.6,15.4 12.9,11.4 9.5,9 13.7,9" fill="none" stroke="#006233" stroke-width=".9"/>',
    gh: st(['#CE1126', '#FCD116', '#006B3F']) + star(15, 10.3, 3.2, '#111'),
    afr: st(['#078930', '#FCDD09', '#DA121A']),
    cu: st(['#002A8F', '#fff', '#002A8F', '#fff', '#002A8F']) + '<path d="M0 0l13 10L0 20z" fill="#CF142B"/>' + star(4.5, 10, 2.4, '#fff'),
    yu: st(['#003893', '#fff', '#DE0000']) + star(15, 10, 3.6, '#DE0000'),
  };
  window.HGG_DRAPEAUX = F;
  window.HGG_DRAPEAU = function (c, cls) { return F[c] ? '<svg class="' + (cls || 'flag') + '" viewBox="0 0 30 20" aria-hidden="true"><g>' + F[c] + '</g><rect width="30" height="20" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1"/></svg>' : ''; };
})();
