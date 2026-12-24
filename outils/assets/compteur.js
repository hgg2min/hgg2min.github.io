// Les chiffres roulent et les grands titres s'écrivent quand ils arrivent à l'écran.
//   data-roule="clé"  chaque chiffre tourne comme une roulette jusqu'à sa valeur (texte SVG : il compte de 0 à la valeur)
//   data-ecrit="clé"  le texte s'écrit lettre à lettre
//   data-monte="clé"  la barre (ou l'élément) se remplit depuis zéro
// Un même chiffre déjà montré ne recommence pas quand la page se redessine.
(function () {
  if (window.HGG_COMPTE || !window.IntersectionObserver || !window.MutationObserver) return;
  window.HGG_COMPTE = true;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var vus = {}, st = document.createElement('style');
  st.textContent = '.rd{display:inline-block;height:1.15em;line-height:1.15em;overflow:hidden;vertical-align:top}' +
    '.rd>i{display:block;font-style:normal;white-space:pre;text-align:center;transition:transform 1.5s cubic-bezier(.16,.84,.24,1)}' +
    '.rl-txt{display:inline-block;white-space:pre;line-height:1.15em;vertical-align:top}' +
    '.ec-l{opacity:0;transition:opacity .25s}.ec-l.vu{opacity:1}';
  document.head.appendChild(st);
  var signe = function (el, a) { return el.getAttribute(a) + '|' + el.textContent; };

  // compte de 0 à la valeur (SVG, et texte doré dont le dégradé ne survit pas aux roulettes)
  function compter(el, txt) {
    var m = txt.match(/\d+/), fin = +m[0], t0 = performance.now();
    el.__compte = true;
    (function pas(t) {
      var p = Math.max(0, Math.min(1, (t - t0) / 1500));
      el.textContent = p < 1 ? txt.replace(m[0], Math.round(fin * (1 - Math.pow(1 - p, 3)))) : txt;
      if (p < 1) requestAnimationFrame(pas); else { el.__suivi = txt; el.__compte = false; }
    })(t0);
  }
  function rouler(el) {
    var txt = el.textContent;
    if (!/\d/.test(txt)) return;
    if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml' || getComputedStyle(el).webkitBackgroundClip === 'text') return compter(el, txt);
    var faits = [], n = 0, roues = [];
    [].slice.call(el.childNodes).forEach(function (noeud) {
      if (noeud.nodeType !== 3) return;
      var f = document.createDocumentFragment();
      (noeud.textContent.match(/\d|[^\d]+/g) || []).forEach(function (c) {
        var s = document.createElement('span');
        if (!/^\d$/.test(c)) { s.className = 'rl-txt'; s.textContent = c; f.appendChild(s); return; }
        // un tour complet puis le chiffre voulu : les roulettes de droite s'arrêtent après celles de gauche
        var i = document.createElement('i'), suite = '0123456789'.split('').concat('0123456789'.slice(0, +c + 1).split(''));
        s.className = 'rd'; i.textContent = suite.join('\n'); i.style.transitionDuration = (1.1 + Math.min(n++, 5) * 0.18) + 's';
        s.appendChild(i); f.appendChild(s); roues.push([i, suite.length - 1]);
      });
      faits.push([noeud, [].slice.call(f.childNodes)]);
      el.replaceChild(f, noeud);
    });
    el.setAttribute('aria-label', txt);
    void el.offsetWidth;
    requestAnimationFrame(function () { roues.forEach(function (r) { r[0].style.transform = 'translateY(' + (-1.15 * r[1]) + 'em)'; }); });
    setTimeout(function () {
      // on remet le texte d'origine, sans toucher au reste du contenu (bulles d'aide…)
      faits.forEach(function (x) { if (x[1][0].parentNode !== el) return; el.insertBefore(x[0], x[1][0]); x[1].forEach(function (c) { el.removeChild(c); }); });
      el.__suivi = el.textContent; el.removeAttribute('aria-label');
    }, 2300);
  }
  function ecrire(el) {
    var txt = el.textContent, mots = txt.split(/(\s+)/), l = [];
    el.textContent = ''; el.setAttribute('aria-label', txt);
    mots.forEach(function (mot) {
      if (/^\s+$/.test(mot)) { el.appendChild(document.createTextNode(mot)); return; }
      var w = document.createElement('span'); w.style.whiteSpace = 'nowrap';
      mot.split('').forEach(function (c) { var s = document.createElement('span'); s.className = 'ec-l'; s.textContent = c; w.appendChild(s); l.push(s); });
      el.appendChild(w);
    });
    var d = Math.min(32, 800 / Math.max(1, l.length));
    l.forEach(function (s, i) { setTimeout(function () { s.classList.add('vu'); }, 120 + i * d); });
    setTimeout(function () { if (el.querySelector('.ec-l')) { el.textContent = txt; el.removeAttribute('aria-label'); } }, 1500);
  }
  function monter(el) { el.animate([{ transform: 'scaleX(0)', transformOrigin: 'left' }, { transform: 'scaleX(1)', transformOrigin: 'left' }], { duration: 1300, easing: 'cubic-bezier(.16,.84,.24,1)' }); }

  var TYPES = [['data-roule', rouler], ['data-ecrit', ecrire], ['data-monte', monter]];
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      var el = e.target.__el || e.target;
      TYPES.forEach(function (t) { if (el.hasAttribute(t[0])) t[1](el); });
    });
  });
  function suivre() {
    TYPES.forEach(function (t) {
      document.querySelectorAll('[' + t[0] + ']').forEach(function (el) {
        if (el.__compte || el.__suivi === el.textContent || el.querySelector('.rd,.ec-l')) return;
        var k = t[0] === 'data-monte' ? el.getAttribute(t[0]) + '|' + el.style.width : signe(el, t[0]);
        el.__suivi = el.textContent;
        if (vus[k] || /^[\s–-]*$/.test(el.textContent) && t[0] !== 'data-monte') return;
        vus[k] = 1;
        // un texte SVG ou une barre vide ne se « voit » pas : on observe son parent
        var cible = t[0] === 'data-monte' || el.ownerSVGElement ? el.parentNode : el;
        cible.__el = el; io.observe(cible);
      });
    });
  }
  var attente = false;
  new MutationObserver(function () { if (!attente) { attente = true; queueMicrotask(function () { attente = false; suivre(); }); } })
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  if (document.readyState !== 'loading') suivre(); else document.addEventListener('DOMContentLoaded', suivre);
})();
