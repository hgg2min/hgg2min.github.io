// « Je ne comprends pas ce mot » : sélectionne un mot ou une expression (double-clic, ou glisser),
// une petite bulle apparaît juste au-dessus : Google, Wikipédia ou définition. Ça ouvre un nouvel onglet.
(function () {
  if (window.HGG_RECHERCHE) return;
  window.HGG_RECHERCHE = true;
  var css = document.createElement('style');
  css.textContent =
    '.hgg-q{position:absolute;z-index:9999;display:flex;gap:2px;padding:4px;border-radius:12px;background:#1C1C1A;box-shadow:0 10px 28px rgba(0,0,0,.3);transform:translate(-50%,-100%);animation:hggQ .14s ease-out;font:600 13px Inter,system-ui,sans-serif}' +
    '.hgg-q::after{content:"";position:absolute;left:50%;bottom:-5px;width:10px;height:10px;background:#1C1C1A;transform:translateX(-50%) rotate(45deg)}' +
    '.hgg-q a{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:8px;color:#fff;text-decoration:none;white-space:nowrap}' +
    '.hgg-q a:hover{background:rgba(255,255,255,.14)}' +
    '.hgg-q svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round}' +
    '@keyframes hggQ{from{opacity:0;transform:translate(-50%,-90%)}}' +
    '@media print{.hgg-q{display:none!important}}';
  document.head.appendChild(css);
  var bub = null, timer = 0;
  function hide() { if (bub) { bub.remove(); bub = null; } }
  function show() {
    hide();
    var s = window.getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) return;
    var t = s.toString().replace(/\s+/g, ' ').trim();
    if (t.length < 2 || t.length > 90 || t.split(' ').length > 10) return;
    var n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    if (!n || n.closest('input, textarea, [contenteditable=true], .rl-pop, .hgg-q, .ft, .card, .flash')) return;
    var r = s.getRangeAt(0).getBoundingClientRect();
    if (!r.width && !r.height) return;
    var q = encodeURIComponent(t);
    bub = document.createElement('div');
    bub.className = 'hgg-q'; bub.setAttribute('role', 'toolbar'); bub.setAttribute('aria-label', 'Chercher « ' + t + ' »');
    bub.innerHTML =
      '<a href="https://www.google.com/search?q=' + q + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>Google</a>' +
      '<a href="https://fr.wikipedia.org/w/index.php?search=' + q + '" target="_blank" rel="noopener">Wikipédia</a>' +
      '<a href="https://www.google.com/search?q=' + encodeURIComponent('définition ' + t) + '" target="_blank" rel="noopener">Définition</a>';
    document.body.appendChild(bub);
    var x = r.left + r.width / 2 + scrollX, w = bub.offsetWidth, vw = document.documentElement.clientWidth;
    bub.style.left = Math.max(w / 2 + 8 + scrollX, Math.min(vw - w / 2 - 8 + scrollX, x)) + 'px';
    bub.style.top = (r.top + scrollY - 10) + 'px';
  }
  document.addEventListener('selectionchange', function () { clearTimeout(timer); timer = setTimeout(show, 260); });
  document.addEventListener('pointerdown', function (e) { if (bub && !bub.contains(e.target)) hide(); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  addEventListener('scroll', function () { if (bub && !window.getSelection().toString()) hide(); }, { passive: true });
})();

// Recherche tolérante aux fautes de frappe : HGG_FUZZY.find(requête, termes) → meilleurs termes
// (utilisée par la barre de recherche de l'accueil et par le lexique). Rien trouvé → Google.
window.HGG_FUZZY = (function () {
  var norm = function (s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[«»"“”()'’.,;:!?\-\/]/g, ' ').replace(/\s+/g, ' ').trim(); };
  // distance d'édition (inversions de 2 lettres comptées 1), arrêt dès que max est dépassé
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev2 = null, prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; var low = i;
      for (j = 1; j <= b.length; j++) {
        var c = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
        if (cur[j] < low) low = cur[j];
      }
      if (low > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  var tol = function (w) { return w.length <= 3 ? 0 : w.length <= 5 ? 1 : 2; };
  // coût d'un mot tapé face aux mots d'un terme (le dernier mot peut être en cours de frappe)
  function wordCost(w, tws, last) {
    var best = 9, t = tol(w);
    for (var k = 0; k < tws.length; k++) {
      var tw = tws[k];
      if (tw === w) return 0;
      if (tw.indexOf(w) === 0) best = Math.min(best, last ? 0.2 : 0.5);
      else if (w.length >= 4 && tw.indexOf(w) > 0) best = Math.min(best, 0.8);
      if (t) {
        best = Math.min(best, dist(w, tw, t) + 0.3);
        if (last && tw.length > w.length) best = Math.min(best, dist(w, tw.slice(0, w.length), t) + 0.6);
      }
    }
    return best <= t + 0.6 ? best : 9;
  }
  function find(q, terms, n) {
    var p = norm(q); if (p.length < 2) return [];
    var ws = p.split(' '), out = [];
    for (var i = 0; i < terms.length; i++) {
      var T = terms[i], nt = T._n || (T._n = norm(T.t)), tws = T._w || (T._w = nt.split(' '));
      var s;
      if (nt === p) s = -2; else if (nt.indexOf(p) === 0) s = -1; else {
        s = 0;
        for (var k = 0; k < ws.length && s < 9; k++) s += wordCost(ws[k], tws, k === ws.length - 1);
        if (s >= 9) continue;
      }
      out.push({ e: T, s: s + nt.length / 200 });
    }
    out.sort(function (a, b) { return a.s - b.s; });
    return out.slice(0, n || 8).map(function (o) { o.e.fuzzy = o.s >= 1; return o.e; });
  }
  var google = function (q) { return 'https://www.google.com/search?q=' + encodeURIComponent(q); };
  return { norm: norm, find: find, google: google };
})();
