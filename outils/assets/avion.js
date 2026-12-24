// L'avion qui traverse un bandeau en laissant sa traînée (outils de révision, tableau de bord) : un seul passage, à l'arrivée.
window.HGG_AVION = function (el, o) {
  o = o || {};
  if (!el || !window.CSS || !CSS.supports('offset-path', 'path("M0 0L1 1")') || !el.animate) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!document.getElementById('av-css')) {
    var st = document.createElement('style'); st.id = 'av-css';
    st.textContent = '.av-trace{position:absolute!important;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible;fill:none;stroke:currentColor;stroke-width:1;opacity:.45;transition:opacity 1.4s}' +
      '.av-trace.loin{opacity:.14}.av-avion{position:absolute!important;left:0;top:0;width:30px;height:30px;pointer-events:none;offset-rotate:auto;offset-distance:0%;opacity:0;fill:currentColor}';
    document.head.appendChild(st);
  }
  var NS = 'http://www.w3.org/2000/svg';
  var svg = el.querySelector(':scope > .av-trace'), av = el.querySelector(':scope > .av-avion');
  if (!svg) {
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'av-trace'); svg.setAttribute('aria-hidden', 'true');
    svg.appendChild(document.createElementNS(NS, 'path'));
    av = document.createElementNS(NS, 'svg'); av.setAttribute('class', 'av-avion'); av.setAttribute('viewBox', '0 0 48 48'); av.setAttribute('aria-hidden', 'true');
    var a = document.createElementNS(NS, 'path');
    a.setAttribute('d', 'M46 24c0-1.25-1.9-2.2-4.4-2.2h-12L20.4 6.5h-3.1L22 21.8h-9.4L8.4 17H6l2 7-2 7h2.4l4.2-4.8H22l-4.7 15.3h3.1l9.2-15.3h12c2.5 0 4.4-.95 4.4-2.2z');
    av.appendChild(a);
    el.insertBefore(av, el.firstChild); el.insertBefore(svg, el.firstChild);
  }
  var path = svg.firstChild, w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  // il entre en bas à gauche, monte en douceur et sort en haut à droite (o.y0, o.y1 : hauteurs en pixels, pour passer au-dessus du texte)
  var y0 = o.y0 != null ? o.y0 : h * 0.84, y1 = o.y1 != null ? o.y1 : h * 0.17, d = 'M -40 ' + y0 + ' C ' + w * 0.38 + ' ' + y0 + ', ' + w * 0.56 + ' ' + y1 + ', ' + (w + 40) + ' ' + y1;
  path.setAttribute('d', d); av.style.offsetPath = 'path("' + d + '")';
  var L = path.getTotalLength();
  path.style.strokeDasharray = L + ' ' + L; path.style.strokeDashoffset = L; svg.classList.remove('loin');
  var t = { duration: o.duree || 4200, delay: o.delai || 0, easing: 'cubic-bezier(.4,.08,.42,1)', fill: 'both' };
  av.animate([{ offsetDistance: '0%', opacity: 1 }, { offsetDistance: '100%', opacity: 1 }], t).onfinish = function () { svg.classList.add('loin'); };
  path.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t);
};
