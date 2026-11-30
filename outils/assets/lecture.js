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
  var COLORS = { 'grp-I': '#1E7A4C', 'grp-II': '#1C5FA8', 'grp-III': '#B3372C', 'grp-idx': '#6B6456' };
  // lexique et index : couleurs du code couleur de la fiche (notion, acteur, chiffre, échelle)
  var CODE = { '#lex-notions': '#2A9D92', '#acteurs': '#1E7A4C', '#chiffres': '#9C7A1E', '#espaces': '#C23B82' };
  var links = [].slice.call(bar.querySelectorAll('a[href^="#"]'));
  var items = links.map(function (a) {
    var g = a.parentElement && a.parentElement.className;
    var color = CODE[a.getAttribute('href')] || COLORS[g] || '#8A8371';
    a.style.setProperty('--hgg-on', color);
    if (CODE[a.getAttribute('href')]) a.style.borderBottomColor = color;
    return { a: a, t: document.getElementById(a.getAttribute('href').slice(1)), color: color };
  }).filter(function (it) { return it.t; });

  // icônes Accueil et Lexique général en haut à gauche (mêmes liens que la barre du bas)
  var dockLinks = document.querySelectorAll('#hgg-dock a');
  if (dockLinks.length >= 2) {
    var home = document.createElement('span');
    home.className = 'hgg-home';
    home.innerHTML =
      '<a href="' + esc(dockLinks[0].getAttribute('href')) + '" title="Accueil du site" aria-label="Accueil du site">' +
        '<svg viewBox="0 0 24 24"><path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h4.8v-5.6h3.4V20h4.8V9.6"/></svg></a>' +
      '<a href="' + esc(dockLinks[1].getAttribute('href')) + '" title="Lexique général" aria-label="Lexique général">' +
        '<svg viewBox="0 0 24 24"><path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/><path d="M6.5 8h2.5M6.5 11h2.5M15 8h2.5M15 11h2.5"/></svg></a>';
    var essUrl = document.getElementById('hgg-dock').getAttribute('data-ess');
    if (essUrl) {
      home.insertAdjacentHTML('beforeend', '<a href="' + esc(essUrl) + '" title="Les essentiels du chapitre" aria-label="Les essentiels du chapitre">' +
        '<svg viewBox="0 0 24 24"><path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg></a>');
    }
    bar.insertBefore(home, bar.firstChild);
  }

  // étoile sur les cartes et les portraits qui font partie des essentiels
  (window.HGG_ESS || []).forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.add('hgg-ess');
    var b = document.createElement('a');
    b.className = 'hgg-star';
    b.href = essUrlOf();
    b.title = 'Un des essentiels du chapitre';
    b.textContent = '★ Essentiel';
    var term = el.querySelector(':scope > .term') || el.querySelector(':scope > a');
    if (term) term.after(b);
  });
  function essUrlOf() { var d = document.getElementById('hgg-dock'); return (d && d.getAttribute('data-ess')) || '#'; }

  // titre de la partie en cours + pourcentage (grand écran)
  var cur = document.createElement('span');
  cur.className = 'hgg-cur';
  cur.innerHTML = '<i></i><span class="ti"></span><b class="pc"></b>';
  bar.appendChild(cur);

  // frise de progression colorée par partie, sous la barre
  var prog = document.createElement('div');
  prog.id = 'hgg-prog';
  prog.innerHTML = '<div class="trk"></div><div class="fill"></div><div class="dot"></div>';
  document.body.appendChild(prog);

  function docH() { return Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }
  function drawTrack() {
    document.documentElement.style.setProperty('--hgg-bar-h', bar.offsetHeight + 'px');
    var H = document.documentElement.scrollHeight, html = '';
    items.forEach(function (it, k) {
      var top = it.t.getBoundingClientRect().top + window.scrollY;
      var next = items[k + 1] ? items[k + 1].t.getBoundingClientRect().top + window.scrollY : H;
      html += '<span style="left:' + (top / H * 100) + '%;width:' + ((next - top) / H * 100) + '%;background:' + it.color + '"></span>';
    });
    prog.querySelector('.trk').innerHTML = html;
    prog.querySelector('.fill').innerHTML = html;
  }

  var last = -1, barH = 0;
  function update() {
    if (bar.offsetHeight !== barH) { barH = bar.offsetHeight; document.documentElement.style.setProperty('--hgg-bar-h', barH + 'px'); }
    var y = bar.getBoundingClientRect().bottom + 40;
    var i = -1;
    items.forEach(function (it, k) { if (it.t.getBoundingClientRect().top <= y) i = k; });
    var p = Math.min(100, Math.max(0, window.scrollY / docH() * 100));
    prog.querySelector('.fill').style.clipPath = 'inset(0 ' + (100 - p) + '% 0 0)';
    var dot = prog.querySelector('.dot');
    dot.style.left = p + '%';
    dot.style.background = i >= 0 ? items[i].color : '#8A8371';
    cur.querySelector('.pc').textContent = Math.round(p) + ' %';
    if (i === last) return;
    last = i;
    items.forEach(function (it, k) {
      it.a.classList.toggle('hgg-on', k === i);
      if (k === i) { it.a.classList.remove('hgg-bump'); void it.a.offsetWidth; it.a.classList.add('hgg-bump'); }
    });
    var h = i >= 0 ? items[i].t.querySelector('h1') : null;
    cur.querySelector('.ti').textContent = h ? txt(h) : (i >= 0 ? txt(items[i].a) : '');
    cur.querySelector('i').style.background = i >= 0 ? items[i].color : 'transparent';
    if (i >= 0 && bar.scrollWidth > bar.clientWidth) {
      var a = items[i].a;
      bar.scrollTo({ left: Math.max(0, a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2), behavior: 'smooth' });
    }
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', function () { drawTrack(); update(); });
  window.addEventListener('load', function () { drawTrack(); update(); });
  drawTrack();
  update();
})();

// ---------- zoom à deux doigts : les barres restent en place et suivent les doigts image par image ----------
(function () {
  var vv = window.visualViewport;
  if (!vv) return;
  var els = function () {
    return [document.querySelector('.topbar'), document.getElementById('hgg-prog'), document.getElementById('hgg-dock'), document.getElementById('hgg-pop')];
  };
  var spacer = document.createElement('div');
  var zoomed = false, touching = false, raf = 0, prev = '';

  function reset() {
    els().forEach(function (el) {
      if (!el) return;
      el.classList.remove('hgg-zoomed');
      el.style.top = el.style.left = el.style.right = el.style.bottom = el.style.width = el.style.transform = '';
    });
    if (spacer.parentNode) spacer.parentNode.removeChild(spacer);
    zoomed = false;
  }

  function place(el, x, y, k, width) {
    if (!el.classList.contains('hgg-zoomed')) el.classList.add('hgg-zoomed');
    var w = width ? width + 'px' : '';
    if (el.style.width !== w) el.style.width = w;
    el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + k + ')';
  }

  function sync() {
    var s = vv.scale;
    var key = [s, vv.offsetLeft, vv.offsetTop, vv.width, vv.height, (document.getElementById('hgg-pop') || {}).hidden].join('|');
    if (key === prev) return;
    prev = key;
    if (s <= 1.02) { if (zoomed) reset(); return; }
    var el = els(), bar = el[0], prog = el[1], dock = el[2], pop = el[3];
    var W = document.documentElement.clientWidth, k = 1 / s, phone = W <= 640;
    var ox = vv.offsetLeft, oy = vv.offsetTop;
    if (bar) {
      if (!zoomed) { spacer.style.height = bar.offsetHeight + 'px'; bar.parentNode.insertBefore(spacer, bar); }
      place(bar, ox, oy, k, W);
    }
    if (prog && bar) place(prog, ox, oy + bar.offsetHeight * k, k, W);
    if (dock) {
      var dw = phone ? W - 24 : 0;
      if (dock.style.width !== (dw ? dw + 'px' : '')) dock.style.width = dw ? dw + 'px' : '';
      var w = dock.offsetWidth * k, h = dock.offsetHeight * k, m = (phone ? 12 : 16) * k;
      place(dock, phone ? ox + m : ox + vv.width - w - m, oy + vv.height - h - m, k, dw);
    }
    if (pop && !pop.hidden && phone) {
      if (pop.style.width !== (W - 16) + 'px') pop.style.width = (W - 16) + 'px';
      place(pop, ox + 8 * k, oy + vv.height - pop.offsetHeight * k - 8 * k, k, W - 16);
    }
    zoomed = true;
  }
  window.hggZoomSync = function () { prev = ''; sync(); };

  // Boucle image par image tant qu'un doigt touche l'écran ou que la page est zoomée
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
})();
