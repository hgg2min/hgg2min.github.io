// Lecture en ligne (ajouté par le site, absent des fichiers téléchargés) :
// 1) un clic sur un nom (acteur, lieu, chiffre) ouvre sa fiche sans quitter la page ;
// 2) la barre du haut met en évidence la partie en cours.
(function () {
  var KINDS = {
    act: { label: 'Acteur', color: '#1E7A4C' },
    esp: { label: 'Échelle / espace', color: '#C23B82' },
    chf: { label: 'Chiffre clé', color: '#9C7A1E' }
  };
  var INDEX = '#acteurs, #chiffres, #espaces';

  function txt(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ---------- fiches des noms ----------
  var pop = document.createElement('div');
  pop.id = 'hgg-pop';
  pop.hidden = true;
  pop.setAttribute('role', 'dialog');
  document.body.appendChild(pop);
  var opener = null;

  function info(id) {
    var el = document.getElementById(id);
    if (!el) return null;
    var kind = KINDS[id.split('-')[0]];
    if (!kind) return null;
    var full = txt(el);
    var cut = full.indexOf(' — ');
    var card = el.querySelector('a[href^="#"]');
    return {
      kind: kind,
      name: cut > 0 ? full.slice(0, cut) : full,
      desc: cut > 0 ? full.slice(cut + 3) : '',
      card: card ? card.getAttribute('href') : null,
      id: id
    };
  }

  function show(id, anchor) {
    var d = info(id);
    if (!d) return false;
    pop.style.setProperty('--hgg-c', d.kind.color);
    pop.innerHTML =
      '<button class="x" type="button" aria-label="Fermer">×</button>' +
      '<p class="k">' + esc(d.kind.label) + '</p>' +
      '<p class="n">' + esc(d.name) + '</p>' +
      (d.desc ? '<p class="d">' + esc(d.desc) + '</p>' : '') +
      '<div class="acts">' +
        (d.card ? '<a href="' + esc(d.card) + '" data-go>Voir sa carte dans le cours →</a>' : '') +
        '<a href="#' + esc(d.id) + '" data-go>Voir dans l\'index</a>' +
        '<a href="../lexique.html?q=' + encodeURIComponent(d.name) + '">Dans toutes les fiches</a>' +
      '</div>';
    pop.hidden = false;
    opener = anchor;
    place();
    if (window.hggZoomSync) window.hggZoomSync();
    pop.querySelector('.x').focus({ preventScroll: true });
    return true;
  }

  // Sur ordinateur, la fenêtre suit le nom quand on fait défiler la page
  function place() {
    if (!opener || !window.matchMedia('(min-width:641px)').matches) return;
    var r = opener.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) { hide(); return; }
    {
      var w = pop.offsetWidth, h = pop.offsetHeight;
      var left = Math.min(Math.max(12, r.left), window.innerWidth - w - 12);
      var top = r.bottom + 8;
      if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 8);
      pop.style.left = left + 'px';
      pop.style.top = top + 'px';
    }
  }

  function hide() {
    if (pop.hidden) return;
    pop.hidden = true;
    var o = opener;
    opener = null;
    if (o) o.focus({ preventScroll: true });
  }

  // Les noms du lexique et du cours pointent vers #act-…, #esp-…, #chf-… :
  // on ouvre la fiche du nom au lieu de sauter dans l'index.
  document.addEventListener('click', function (e) {
    if (pop.contains(e.target)) {
      if (e.target.closest('.x')) { hide(); return; }
      if (e.target.closest('[data-go]')) { pop.hidden = true; opener = null; }
      return;
    }
    var a = e.target.closest('a[href^="#act-"], a[href^="#esp-"], a[href^="#chf-"]');
    if (a && !a.closest(INDEX)) {
      if (show(a.getAttribute('href').slice(1), a)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    }
    hide();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', function () { if (!pop.hidden) place(); }, { passive: true });

  // ---------- barre du haut qui suit la lecture ----------
  var bar = document.querySelector('.topbar');
  if (!bar) return;
  var links = [].slice.call(bar.querySelectorAll('a[href^="#"]'));
  var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  var cur = document.createElement('span');
  cur.className = 'hgg-cur';
  bar.appendChild(cur);
  var last = -1;

  function titleOf(t) {
    var h = t.querySelector('h1');
    return h ? txt(h) : '';
  }

  function update() {
    var y = bar.getBoundingClientRect().bottom + 40;
    var i = -1;
    targets.forEach(function (t, k) {
      if (t && t.getBoundingClientRect().top <= y) i = k;
    });
    if (i === last) return;
    last = i;
    links.forEach(function (a, k) { a.classList.toggle('hgg-on', k === i); });
    cur.textContent = i >= 0 ? titleOf(targets[i]) : '';
    if (i >= 0 && bar.scrollWidth > bar.clientWidth) {
      var a = links[i];
      var x = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2;
      bar.scrollTo({ left: Math.max(0, x), behavior: 'smooth' });
    }
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// ---------- zoom à deux doigts : la barre du haut et la barre de téléchargement restent en place ----------
(function () {
  var vv = window.visualViewport;
  if (!vv) return;
  var bar = document.querySelector('.topbar');
  var dock = document.getElementById('hgg-dock');
  var spacer = document.createElement('div');
  var zoomed = false;

  function reset() {
    [bar, dock, document.getElementById('hgg-pop')].forEach(function (el) {
      if (!el) return;
      el.style.position = el.style.top = el.style.left = el.style.right = el.style.bottom = '';
      el.style.width = el.style.transform = el.style.transformOrigin = '';
    });
    if (spacer.parentNode) spacer.parentNode.removeChild(spacer);
    zoomed = false;
  }

  function sync() {
    var s = vv.scale;
    if (s <= 1.02) { if (zoomed) reset(); return; }
    var W = document.documentElement.clientWidth;
    var k = 1 / s;
    if (bar) {
      if (!zoomed) {
        spacer.style.height = bar.offsetHeight + 'px';
        bar.parentNode.insertBefore(spacer, bar);
      }
      bar.style.position = 'fixed';
      bar.style.top = '0'; bar.style.left = '0'; bar.style.right = 'auto'; bar.style.bottom = 'auto';
      bar.style.width = W + 'px';
      bar.style.transformOrigin = '0 0';
      bar.style.transform = 'translate(' + vv.offsetLeft + 'px,' + vv.offsetTop + 'px) scale(' + k + ')';
    }
    if (dock) {
      var phone = W <= 640;
      dock.style.top = '0'; dock.style.left = '0'; dock.style.right = 'auto'; dock.style.bottom = 'auto';
      dock.style.width = phone ? (W - 24) + 'px' : '';
      dock.style.transformOrigin = '0 0';
      var w = dock.offsetWidth * k, h = dock.offsetHeight * k, m = (phone ? 12 : 16) * k;
      var x = phone ? vv.offsetLeft + m : vv.offsetLeft + vv.width - w - m;
      var y = vv.offsetTop + vv.height - h - m;
      dock.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
    }
    var pop = document.getElementById('hgg-pop');
    if (pop && !pop.hidden && W <= 640) {
      pop.style.top = '0'; pop.style.left = '0'; pop.style.right = 'auto'; pop.style.bottom = 'auto';
      pop.style.width = (W - 16) + 'px';
      pop.style.transformOrigin = '0 0';
      var ph = pop.offsetHeight * k;
      pop.style.transform = 'translate(' + (vv.offsetLeft + 8 * k) + 'px,' + (vv.offsetTop + vv.height - ph - 8 * k) + 'px) scale(' + k + ')';
    }
    zoomed = true;
  }
  window.hggZoomSync = sync;

  vv.addEventListener('resize', sync);
  vv.addEventListener('scroll', sync);
  window.addEventListener('scroll', sync, { passive: true });
})();
