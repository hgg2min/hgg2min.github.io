// Garde chaque titre (partie, sous-partie, sous-section) collé à sa première carte,
// pour qu'un titre ne reste jamais seul en bas d'une page imprimée.
(function () {
  function keep(nodes) {
    if (nodes.length < 2) return;
    var box = document.createElement('div');
    box.className = 'hgg-keep';
    nodes[0].parentNode.insertBefore(box, nodes[0]);
    nodes.forEach(function (n) { box.appendChild(n); });
  }
  function run() {
    document.querySelectorAll('section').forEach(function (sec) {
      if (!sec.querySelector('.entry')) return;
      // en-tête de la section (+ bandeau de partie juste avant) jusqu'à la première carte
      var group = [];
      var prev = sec.previousElementSibling;
      var head = [];
      for (var c = sec.firstElementChild; c; c = c.nextElementSibling) {
        head.push(c);
        if (c.classList.contains('entry')) break;
      }
      if (prev && prev.classList.contains('partband')) { sec.insertBefore(prev, sec.firstChild); head.unshift(prev); }
      keep(head);
      // chaque sous-section numérotée (bandeau .wash) avec sa première carte
      sec.querySelectorAll(':scope > .wash').forEach(function (w) {
        var g = [w];
        for (var n = w.nextElementSibling; n; n = n.nextElementSibling) { g.push(n); if (n.classList.contains('entry')) break; }
        keep(g);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
