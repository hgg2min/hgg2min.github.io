// Navigation « comme un PDF sur Mac », la même partout sur le site (frises, cartes, cartes mentales) :
//  - pavé tactile : glisser à deux doigts = se déplacer, pincer = zoomer (Chrome/Firefox : molette + ctrl ; Safari : gestes)
//  - souris : molette = défiler la page (ou se déplacer dans une zone en 2D), ctrl/⌘ + molette = zoomer
//  - écran tactile : glisser = se déplacer, pincer à deux doigts = zoomer
// HGG_GESTES(el, { axis: 'x' | 'xy', pan(dx, dy) → true si déplacé, zoom(facteur, clientX, clientY) })
// Pour une frise (axis 'x'), un geste surtout vertical fait défiler la page : la frise ne « piège » jamais le défilement.
(function () {
  function norm(e) {
    var k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (window.innerHeight || 800) : 1;
    return [e.deltaX * k, e.deltaY * k];
  }
  window.HGG_GESTES = function (el, o) {
    var axis = o.axis || 'x', G = { pinching: false };
    // pas de « page précédente » en glissant à deux doigts vers la gauche ; le vertical continue vers la page
    if (axis === 'x') el.style.overscrollBehaviorX = 'contain'; else el.style.overscrollBehavior = 'contain';
    var lock = null, lockT = 0;   // direction gardée pendant un même geste, pour éviter les à-coups
    el.addEventListener('wheel', function (e) {
      var d = norm(e), dx = d[0], dy = d[1];
      if (e.ctrlKey || e.metaKey) {   // pincement du pavé tactile (ou ctrl + molette)
        e.preventDefault();
        var s = Math.max(-60, Math.min(60, dy));
        o.zoom(Math.exp(-s * 0.012), e.clientX, e.clientY);
        return;
      }
      if (e.shiftKey && !dx) { dx = dy; dy = 0; }   // Maj + molette = horizontal
      var now = Date.now();
      if (now - lockT > 220) lock = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      lockT = now;
      if (axis === 'x') {
        if (lock !== 'h') return;   // geste vertical : la page défile normalement
        e.preventDefault();
        o.pan(dx, 0);
        return;
      }
      if (o.pan(dx, dy)) e.preventDefault();   // 2D : on ne bloque la page que si la zone a bougé
    }, { passive: false });
    // Safari (Mac) : le pincement arrive en « gesture », pas en molette
    var last = 1;
    el.addEventListener('gesturestart', function (e) { e.preventDefault(); last = 1; G.pinching = true; });
    el.addEventListener('gesturechange', function (e) { e.preventDefault(); o.zoom(e.scale / last, e.clientX, e.clientY); last = e.scale; });
    el.addEventListener('gestureend', function (e) { e.preventDefault(); G.pinching = false; });
    // écran tactile : pincer à deux doigts
    if (o.touch !== false) {
      var pts = new Map(), dist = 0, mid = null;
      el.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { G.pinching = true; dist = 0; } });
      el.addEventListener('pointermove', function (e) {
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size !== 2) return;
        var v = Array.from(pts.values()), a = v[0], b = v[1], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (dist) { o.zoom(d / dist, m[0], m[1]); o.pan(mid[0] - m[0], axis === 'x' ? 0 : mid[1] - m[1]); }
        dist = d; mid = m;
      });
      var up = function (e) { pts.delete(e.pointerId); if (pts.size < 2) { dist = 0; if (!pts.size) G.pinching = false; } };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    return G;
  };
})();
