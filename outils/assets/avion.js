// L'avion de chasse d'un bandeau (outils de révision, tableau de bord) : il est posé à droite, immobile ;
// au clic seulement il part et la page s'ouvre. Il est déplacé image par image, ce qui marche sur tous les navigateurs.
window.HGG_AVION = function (el, o) {
  o = o || {};
  if (!el) return 0;
  if (!document.getElementById('av-css')) {
    var st = document.createElement('style'); st.id = 'av-css';
    st.textContent = '.av-trace{position:absolute!important;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible;fill:none;stroke:currentColor;stroke-width:1.4}' +
      '.av-avion{position:absolute!important;left:0;top:0;width:44px;height:32px;pointer-events:none;fill:currentColor;transform-origin:50% 50%;will-change:transform}';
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
  var path = svg.firstChild, w = el.clientWidth;
  if (!w) return 0;
  var y0 = o.y0 != null ? o.y0 : el.clientHeight * 0.84, y1 = o.y1 != null ? o.y1 : el.clientHeight * 0.17;
  path.setAttribute('d', 'M -40 ' + y0 + ' C ' + w * 0.38 + ' ' + y0 + ', ' + w * 0.56 + ' ' + y1 + ', ' + (w + 40) + ' ' + y1);
  var L = path.getTotalLength(), calme = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fin = o.part ? L : L - 96; // posé : un peu avant le bord droit ; au décollage : hors de l'écran
  var duree = o.duree || 3400, t0 = performance.now() + (o.delai || 0), jeton = (el.__vol = (el.__vol || 0) + 1);
  path.style.strokeDasharray = L + ' ' + L;
  function place(s) {
    var p = path.getPointAtLength(s), q = path.getPointAtLength(Math.min(L, s + 2)), r = path.getPointAtLength(Math.max(0, s - 2));
    av.style.transform = 'translate(' + (p.x - 22) + 'px,' + (p.y - 16) + 'px) rotate(' + Math.atan2(q.y - r.y, q.x - r.x) + 'rad)';
    path.style.strokeDashoffset = L - Math.max(0, s - 18);
  }
  if (calme || o.pose) { place(fin); svg.style.opacity = 0; return 0; } // posé : aucun mouvement sans clic
  (function image(t) {
    if (el.__vol !== jeton || !av.isConnected) return;
    var x = Math.max(0, Math.min(1, (t - t0) / duree)), e = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; // doux au départ et à l'arrivée
    place(fin * e);
    var reste = (t - t0 - duree * 0.7) / (duree * 0.7); // la traînée s'efface après le passage
    svg.style.opacity = 0.6 * (1 - Math.max(0, Math.min(1, reste)));
    if (x < 1 || reste < 1) requestAnimationFrame(image);
  })(performance.now());
  return duree;
};
// au clic sur un lien du bandeau : l'avion repart et la page s'ouvre quand il a traversé
window.HGG_DECOLLE = function (zone, bandeau, selecteur, o) {
  zone.addEventListener('click', function (e) {
    var a = e.target.closest(selecteur);
    if (!a || !a.href || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var d = HGG_AVION(bandeau, { y0: o.y0, y1: o.y1, duree: 1000, part: true });
    if (!d) return;
    e.preventDefault();
    if (bandeau.animate) bandeau.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.18)', offset: 0.5 }, { filter: 'brightness(1)' }], { duration: d });
    setTimeout(function () { location.href = a.href; }, d - 120);
  });
};
