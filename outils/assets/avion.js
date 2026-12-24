// L'avion de chasse qui traverse un bandeau (outils de révision, tableau de bord) : un seul passage, à l'arrivée.
// Sa traînée est courte et le suit : aucun trait ne reste sur le bandeau.
window.HGG_AVION = function (el, o) {
  o = o || {};
  if (!el || !window.CSS || !CSS.supports('offset-path', 'path("M0 0L1 1")') || !el.animate) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!document.getElementById('av-css')) {
    var st = document.createElement('style'); st.id = 'av-css';
    st.textContent = '.av-avion{position:absolute!important;left:0;top:0;width:190px;height:44px;pointer-events:none;offset-rotate:auto;offset-anchor:100% 50%;offset-distance:0%;opacity:0;fill:currentColor;overflow:visible}';
    document.head.appendChild(st);
  }
  var NS = 'http://www.w3.org/2000/svg', av = el.querySelector(':scope > .av-avion');
  if (!av) {
    av = document.createElementNS(NS, 'svg'); av.setAttribute('class', 'av-avion'); av.setAttribute('viewBox', '0 0 190 44'); av.setAttribute('aria-hidden', 'true');
    av.innerHTML = '<defs><linearGradient id="av-t" x1="0" x2="1"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset="1" stop-color="currentColor" stop-opacity=".55"/></linearGradient></defs>' +
      // les deux traînées, fondues vers l'arrière
      '<path fill="url(#av-t)" d="M2 19.4 132 18.4v2.2L2 20zM2 24 132 23.4v2.2L2 24.6z"/>' +
      // chasseur vu de dessus, nez vers la droite : ailes delta, plans canard, dérives
      '<path d="M190 22c-6-2-13-3-19-3.3l-8-.4-5-4.3h-5l2 4.4-6 .2-16-13.9h-6l8 14.2-6 .3-5-3.6h-5l3 6.1v.6l-3 6.1h5l5-3.6 6 .3-8 14.2h6l16-13.9 6 .2-2 4.4h5l5-4.3 8-.4c6-.3 13-1.300 19-3.3z"/>';
    el.insertBefore(av, el.firstChild);
  }
  var w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  var y0 = o.y0 != null ? o.y0 : h * 0.3, y1 = o.y1 != null ? o.y1 : h * 0.14;
  av.style.offsetPath = 'path("M -20 ' + y0 + ' C ' + w * 0.35 + ' ' + y0 + ', ' + w * 0.65 + ' ' + y1 + ', ' + (w + 260) + ' ' + y1 + '")';
  av.animate([{ offsetDistance: '0%', opacity: 1 }, { offsetDistance: '100%', opacity: 1 }], { duration: o.duree || 2600, delay: o.delai || 0, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' });
};
