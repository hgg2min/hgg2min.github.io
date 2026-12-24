// L'avion de chasse qui traverse un bandeau (outils de révision, tableau de bord) : à l'arrivée, puis quand on clique.
// Il dessine sa traînée derrière lui ; elle s'efface ensuite entièrement. HGG_AVION renvoie la durée du passage.
window.HGG_AVION = function (el, o) {
  o = o || {};
  if (!el || !window.CSS || !CSS.supports('offset-path', 'path("M0 0L1 1")') || !el.animate) return 0;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  if (!document.getElementById('av-css')) {
    var st = document.createElement('style'); st.id = 'av-css';
    st.textContent = '.av-trace{position:absolute!important;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible;fill:none;stroke:currentColor;stroke-width:1.4}' +
      '.av-avion{position:absolute!important;left:0;top:0;width:44px;height:33px;pointer-events:none;offset-rotate:auto;offset-distance:0%;opacity:0;fill:currentColor}';
    document.head.appendChild(st);
  }
  var NS = 'http://www.w3.org/2000/svg';
  var svg = el.querySelector(':scope > .av-trace'), av = el.querySelector(':scope > .av-avion');
  if (!svg) {
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'av-trace'); svg.setAttribute('aria-hidden', 'true');
    svg.appendChild(document.createElementNS(NS, 'path'));
    av = document.createElementNS(NS, 'svg'); av.setAttribute('class', 'av-avion'); av.setAttribute('viewBox', '130 0 62 44'); av.setAttribute('aria-hidden', 'true');
    // chasseur vu de dessus, nez vers la droite
    av.innerHTML = '<path d="M190 22c-6-2-13-3-19-3.3l-8-.4-5-4.3h-5l2 4.4-6 .2-16-13.9h-6l8 14.2-6 .3-5-3.6h-5l3 6.1v.6l-3 6.1h5l5-3.6 6 .3-8 14.2h6l16-13.9 6 .2-2 4.4h5l5-4.3 8-.4c6-.3 13-1.3 19-3.3z"/>';
    el.insertBefore(av, el.firstChild); el.insertBefore(svg, el.firstChild);
  }
  var path = svg.firstChild, w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return 0;
  var y0 = o.y0 != null ? o.y0 : h * 0.84, y1 = o.y1 != null ? o.y1 : h * 0.17, d = 'M -40 ' + y0 + ' C ' + w * 0.38 + ' ' + y0 + ', ' + w * 0.56 + ' ' + y1 + ', ' + (w + 40) + ' ' + y1;
  path.setAttribute('d', d); av.style.offsetPath = 'path("' + d + '")';
  var L = path.getTotalLength(), duree = o.duree || 3400;
  path.style.strokeDasharray = L + ' ' + L;
  [av, path, svg].forEach(function (n) { n.getAnimations().forEach(function (a) { a.cancel(); }); });
  var t = { duration: duree, delay: o.delai || 0, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' };
  av.animate([{ offsetDistance: '0%', opacity: 1 }, { offsetDistance: '100%', opacity: 1 }], t);
  path.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t);
  svg.animate([{ opacity: 0.6 }, { opacity: 0.6, offset: 0.65 }, { opacity: 0 }], { duration: duree * 1.35, delay: o.delai || 0, fill: 'both' });
  return duree;
};
// au clic sur un lien du bandeau : l'avion repart et la page s'ouvre quand il a traversé
window.HGG_DECOLLE = function (zone, bandeau, selecteur, o) {
  zone.addEventListener('click', function (e) {
    var a = e.target.closest(selecteur);
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var d = HGG_AVION(bandeau, { y0: o.y0, y1: o.y1, duree: 900 });
    if (!d || !a.href) return;
    e.preventDefault();
    bandeau.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.18)', offset: 0.5 }, { filter: 'brightness(1)' }], { duration: d });
    setTimeout(function () { location.href = a.href; }, d - 120);
  });
};
