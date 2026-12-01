// Lecture en ligne (ajoutée aux fiches du site, absente des fichiers téléchargés) :
// fiches des noms, badges « Essentiel », barre du haut qui suit la lecture,
// barres qui restent en place pendant le zoom à deux doigts.
(function () {
  var dock = document.getElementById('hgg-dock');
  var bar = document.querySelector('.topbar');
  var essUrl = dock.getAttribute('data-ess');
  var STAR = '<svg viewBox="0 0 24 24"><path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>';
  var HOME = '<svg viewBox="0 0 24 24"><path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h4.8v-5.6h3.4V20h4.8V9.6"/></svg>';
  var BOOK = '<svg viewBox="0 0 24 24"><path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/><path d="M6.5 8h2.5M6.5 11h2.5M15 8h2.5M15 11h2.5"/></svg>';

  function txt(el) { return el.textContent.replace(/\s+/g, ' ').trim(); }
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isPhone() { return document.documentElement.clientWidth <= 640; }

  // ---------- fiches des noms : un clic sur un acteur, un lieu ou un chiffre ----------
  var KINDS = {
    act: { label: 'Acteur', color: '#1E7A4C' },
    esp: { label: 'Échelle / espace', color: '#C23B82' },
    chf: { label: 'Chiffre clé', color: '#9C7A1E' }
  };
  var pop = document.createElement('div');
  pop.id = 'hgg-pop';
  pop.hidden = true;
  pop.setAttribute('role', 'dialog');
  document.body.appendChild(pop);
  var opener = null;

  function show(id, anchor) {
    var el = document.getElementById(id), kind = KINDS[id.split('-')[0]];
    if (!el || !kind) return false;
    var copy = el.cloneNode(true);
    copy.querySelectorAll('.hgg-star').forEach(function (s) { s.remove(); });
    var full = txt(copy), cut = full.indexOf(' — ');
    var card = el.querySelector('a[href^="#"]');
    var name = cut > 0 ? full.slice(0, cut) : full;
    pop.style.setProperty('--hgg-c', kind.color);
    pop.innerHTML =
      '<button class="x" type="button" aria-label="Fermer">×</button>' +
      '<p class="k">' + kind.label + '</p><p class="n">' + esc(name) + '</p>' +
      (cut > 0 ? '<p class="d">' + esc(full.slice(cut + 3)) + '</p>' : '') +
      '<div class="acts">' +
        (card ? '<a href="' + esc(card.getAttribute('href')) + '" data-go>Voir sa carte dans le cours →</a>' : '') +
        '<a href="#' + esc(id) + '" data-go>Voir dans l\'index</a>' +
        '<a href="../lexique.html?q=' + encodeURIComponent(name) + '">Dans toutes les fiches</a>' +
      '</div>';
    pop.hidden = false;
    opener = anchor;
    place();
    zoom.refresh();
    pop.querySelector('.x').focus({ preventScroll: true });
    return true;
  }

  // sur ordinateur, la fenêtre se place à côté du nom et le suit quand on fait défiler
  function place() {
    if (!opener || isPhone()) return;
    var r = opener.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) { hide(); return; }
    var w = pop.offsetWidth, h = pop.offsetHeight, top = r.bottom + 8;
    if (top + h > window.innerHeight - 12) top = Math.max(12, r.top - h - 8);
    pop.style.left = Math.min(Math.max(12, r.left), window.innerWidth - w - 12) + 'px';
    pop.style.top = top + 'px';
  }

  function hide() {
    if (pop.hidden) return;
    pop.hidden = true;
    var o = opener;
    opener = null;
    if (o) o.focus({ preventScroll: true });
  }

  // les noms pointent vers #act-…, #esp-…, #chf-… : on ouvre leur fiche au lieu de sauter dans l'index
  document.addEventListener('click', function (e) {
    if (pop.contains(e.target)) {
      if (e.target.closest('.x')) hide();
      else if (e.target.closest('[data-go]')) { pop.hidden = true; opener = null; }
      return;
    }
    var a = e.target.closest('a[href^="#act-"], a[href^="#esp-"], a[href^="#chf-"]');
    if (a && !a.closest('#acteurs, #chiffres, #espaces') && show(a.getAttribute('href').slice(1), a)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    hide();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', function () { if (!pop.hidden) place(); }, { passive: true });

  // ---------- badges « Essentiel » ----------
  (window.HGG_ESS || []).forEach(function (id) {
    var el = document.getElementById(id);
    var target = el && el.querySelector(':scope > .term, :scope > a, :scope > span');
    if (!target) return;
    target.insertAdjacentHTML('afterend', '<a class="hgg-star" href="' + esc(essUrl) + '" title="Un des essentiels du chapitre">★ Essentiel</a>');
  });

  // ---------- barre du haut ----------
  var links = dock.querySelectorAll('a');
  bar.insertAdjacentHTML('afterbegin', '<span class="hgg-home">' +
    '<a href="' + esc(links[0].getAttribute('href')) + '" title="Accueil du site" aria-label="Accueil du site">' + HOME + '</a>' +
    '<a href="' + esc(links[1].getAttribute('href')) + '" title="Lexique général" aria-label="Lexique général">' + BOOK + '</a>' +
    (essUrl ? '<a class="ess" href="' + esc(essUrl) + '" title="Les essentiels du chapitre" aria-label="Les essentiels du chapitre">' + STAR + '</a>' : '') +
    '</span>');

  // couleur de chaque lien : celle de sa partie, ou celle du code couleur pour le lexique et l'index
  var PART = { 'grp-I': '#1E7A4C', 'grp-II': '#1C5FA8', 'grp-III': '#B3372C', 'grp-IV': '#7A4C9C', 'grp-V': '#0F7A82', 'grp-idx': '#6B6456' };
  var CODE = { '#lex-notions': '#2A9D92', '#acteurs': '#1E7A4C', '#chiffres': '#9C7A1E', '#espaces': '#C23B82' };
  var items = [];
  bar.querySelectorAll('a[href^="#"]').forEach(function (a) {
    var t = document.getElementById(a.getAttribute('href').slice(1));
    if (!t) return;
    var code = CODE[a.getAttribute('href')];
    var color = code || PART[a.parentElement.className] || '#8A8371';
    a.style.setProperty('--hgg-on', color);
    if (code) a.style.borderBottomColor = code;
    items.push({ a: a, t: t, color: color });
  });

  // titre de la partie en cours + pourcentage lu (grand écran)
  bar.insertAdjacentHTML('beforeend', '<span class="hgg-cur"><i></i><span class="ti"></span><b class="pc"></b></span>');
  var cur = bar.querySelector('.hgg-cur');

  // frise de progression colorée par partie, sous la barre
  var prog = document.createElement('div');
  prog.id = 'hgg-prog';
  prog.innerHTML = '<div class="trk"></div><div class="fill"></div><div class="dot"></div>';
  document.body.appendChild(prog);
  var fill = prog.querySelector('.fill'), dot = prog.querySelector('.dot');

  function drawTrack() {
    var H = document.documentElement.scrollHeight, html = '';
    items.forEach(function (it, k) {
      var top = it.t.getBoundingClientRect().top + window.scrollY;
      var next = items[k + 1] ? items[k + 1].t.getBoundingClientRect().top + window.scrollY : H;
      html += '<span style="left:' + (top / H * 100) + '%;width:' + ((next - top) / H * 100) + '%;background:' + it.color + '"></span>';
    });
    prog.querySelector('.trk').innerHTML = fill.innerHTML = html;
  }

  var last = -1, barH = 0;
  function update() {
    if (bar.offsetHeight !== barH) { barH = bar.offsetHeight; document.documentElement.style.setProperty('--hgg-bar-h', barH + 'px'); }
    var y = bar.getBoundingClientRect().bottom + 40, i = -1;
    items.forEach(function (it, k) { if (it.t.getBoundingClientRect().top <= y) i = k; });
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var p = Math.min(100, Math.max(0, window.scrollY / max * 100));
    var color = i >= 0 ? items[i].color : '#8A8371';
    fill.style.clipPath = 'inset(0 ' + (100 - p) + '% 0 0)';
    dot.style.left = p + '%';
    dot.style.background = color;
    cur.querySelector('.pc').textContent = Math.round(p) + ' %';
    if (i === last) return;
    last = i;
    items.forEach(function (it, k) { it.a.classList.toggle('hgg-on', k === i); });
    if (i < 0) return;
    var a = items[i].a, h = items[i].t.querySelector('h1');
    a.classList.remove('hgg-bump');
    void a.offsetWidth; // relance l'animation
    a.classList.add('hgg-bump');
    cur.querySelector('.ti').textContent = h ? txt(h) : txt(a);
    cur.querySelector('i').style.background = color;
    if (bar.scrollWidth > bar.clientWidth) {
      bar.scrollTo({ left: Math.max(0, a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2), behavior: 'smooth' });
    }
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; update(); });
  }, { passive: true });
  ['resize', 'load'].forEach(function (ev) { window.addEventListener(ev, function () { drawTrack(); update(); }); });
  drawTrack();
  update();

  // ---------- zoom à deux doigts : les barres restent en place et suivent les doigts image par image ----------
  var zoom = (function () {
    var vv = window.visualViewport;
    if (!vv) return { refresh: function () {} };
    var spacer = document.createElement('div');
    var pinned = [bar, prog, dock, pop];
    var zoomed = false, touching = false, raf = 0, prev = '';

    function reset() {
      pinned.forEach(function (el) {
        el.classList.remove('hgg-zoomed');
        el.style.width = el.style.transform = '';
      });
      spacer.remove();
      zoomed = false;
    }

    function pin(el, x, y, k, width) {
      el.classList.add('hgg-zoomed');
      var w = width ? width + 'px' : '';
      if (el.style.width !== w) el.style.width = w;
      el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + k + ')';
    }

    function sync() {
      var s = vv.scale;
      var key = [s, vv.offsetLeft, vv.offsetTop, vv.width, vv.height, pop.hidden].join('|');
      if (key === prev) return;
      prev = key;
      if (s <= 1.02) { if (zoomed) reset(); return; }
      var W = document.documentElement.clientWidth, k = 1 / s, phone = W <= 640;
      var ox = vv.offsetLeft, oy = vv.offsetTop, bottom = oy + vv.height;
      if (!zoomed) { spacer.style.height = bar.offsetHeight + 'px'; bar.before(spacer); }
      pin(bar, ox, oy, k, W);
      pin(prog, ox, oy + bar.offsetHeight * k, k, W);
      var m = (phone ? 12 : 16) * k;
      dock.style.width = phone ? (W - 24) + 'px' : '';
      pin(dock, phone ? ox + m : ox + vv.width - dock.offsetWidth * k - m, bottom - dock.offsetHeight * k - m, k, phone ? W - 24 : 0);
      if (!pop.hidden && phone) {
        pop.style.width = (W - 16) + 'px';
        pin(pop, ox + 8 * k, bottom - (pop.offsetHeight + 8) * k, k, W - 16);
      }
      zoomed = true;
    }

    // tant qu'un doigt touche l'écran ou que la page est zoomée, on recale à chaque image
    function loop() {
      sync();
      raf = (touching || vv.scale > 1.02) ? requestAnimationFrame(loop) : 0;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }
    window.addEventListener('touchstart', function () { touching = true; kick(); }, { passive: true });
    window.addEventListener('touchend', function (e) { if (!e.touches.length) touching = false; kick(); }, { passive: true });
    window.addEventListener('touchcancel', function () { touching = false; kick(); }, { passive: true });
    vv.addEventListener('resize', kick);
    vv.addEventListener('scroll', kick);
    window.addEventListener('scroll', kick, { passive: true });
    return { refresh: function () { prev = ''; sync(); } };
  })();
})();
