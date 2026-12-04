// Lecture en ligne (ajoutée aux fiches du site, absente des fichiers téléchargés) :
// fiches des noms, cibles « l'essentiel », barre du haut qui suit la lecture,
// barres qui restent en place pendant le zoom à deux doigts.
(function () {
  var dock = document.getElementById('hgg-dock');
  var bar = document.querySelector('.topbar');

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
    copy.querySelectorAll('.hgg-target, .hgg-watch, .hgg-ex').forEach(function (s) { s.remove(); });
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

  // ---------- ★ l'essentiel et ◎ flashcards : deux boutons sur chaque carte et chaque encadré ----------
  // ★ pleine = fait partie de mon essentiel ; ◎ pleine = fait partie de mes flashcards.
  // Ajouter aux flashcards ajoute aussi à l'essentiel ; l'étoile, elle, est indépendante.
  // Sélection du site : les retraits sont mémorisés à part (hgg-ess-off, hgg-pc-off) ; ajouts personnels : hgg-ess-perso, hgg-pc-perso.
  var PC = window.HGG_ESS || { file: '', ids: [], flash: [] };
  function load(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  // première visite après la séparation étoile / cible : l'essentiel reprend les anciens choix faits avec la cible
  try {
    if (localStorage.getItem('hgg-ess-perso') == null) {
      save('hgg-ess-perso', load('hgg-pc-perso'));
      save('hgg-ess-off', load('hgg-pc-off'));
    }
  } catch (e) {}
  var KIND = {
    star: { sym: '★', off: 'hgg-ess-off', perso: 'hgg-ess-perso', list: PC.ids, name: "l'essentiel" },
    flash: { sym: '◎', off: 'hgg-pc-off', perso: 'hgg-pc-perso', list: PC.flash || [], name: 'mes flashcards' }
  };
  var buttons = [];
  document.querySelectorAll('.entry > .term, .entry .sub > .term').forEach(function (term) {
    var block = term.parentElement, card = term.closest('.entry');
    var key = card.id + '|' + txt(term);
    function item() {
      var pts = [].map.call(block.querySelectorAll(':scope > .pts > li'), txt).join(' ; ');
      // recto = l'en-tête (terme + date, auteur…), sans les points, encadrés ni boutons
      var head = block.cloneNode(true);
      head.querySelectorAll('.pts, .sub, .hgg-target, .hgg-ex, .hgg-watch').forEach(function (x) { x.remove(); });
      return { k: key, f: PC.file, a: card.id, q: txt(head), r: pts, d: Date.now() };
    }
    function make(kind) {
      var K = KIND[kind];
      var site = block === card && K.list.indexOf(card.id) >= 0 ? PC.file + '#' + card.id : null;   // sélection du site (cartes)
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hgg-target hgg-' + kind;
      b.textContent = K.sym;
      var api = {
        on: function () {
          if (site && load(K.off).indexOf(site) < 0) return true;
          return load(K.perso).some(function (p) { return p.k === key; });
        },
        set: function (v) {
          if (v === api.on()) return;
          if (site) {
            var off = load(K.off).filter(function (x) { return x !== site; });
            if (!v) off.push(site);
            save(K.off, off);
            if (v && load(K.off).indexOf(site) < 0) return;
          }
          var list = load(K.perso).filter(function (p) { return p.k !== key; });
          if (v && !(site && load(K.off).indexOf(site) < 0)) list.push(item());
          save(K.perso, list);
        },
        mark: function () {
          var v = api.on();
          b.setAttribute('aria-pressed', v);
          b.title = v ? 'Dans ' + K.name + ' (appuie pour retirer)' : 'Ajouter à ' + K.name;
          b.setAttribute('aria-label', (v ? 'Retirer de ' : 'Ajouter à ') + K.name + ' : ' + txt(term));
        },
        b: b
      };
      return api;
    }
    var star = make('star'), flash = make('flash');
    star.b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      star.set(!star.on()); star.mark();
    });
    flash.b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var v = !flash.on();
      flash.set(v);
      if (v) star.set(true);   // une flashcard fait toujours partie de l'essentiel
      flash.mark(); star.mark();
    });
    star.mark(); flash.mark();
    buttons.push(star, flash);
    term.insertAdjacentElement('afterend', flash.b);
    term.insertAdjacentElement('afterend', star.b);
  });
  window.addEventListener('hgg-sync', function () { buttons.forEach(function (x) { x.mark(); }); });   // choix reçus d'un autre appareil

  // ---------- articles lus (page Progression) : un article affiché au moins 3 secondes est noté comme lu ----------
  if (window.IntersectionObserver && PC.file) {
    var timers = {};
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (en) {
        var id = en.target.id;
        if (en.isIntersecting) timers[id] = setTimeout(function () {
          var r = {}; try { r = JSON.parse(localStorage.getItem('hgg-read')) || {}; } catch (e) {}
          var k = PC.file + '#' + id;
          if (!r[k]) { r[k] = Date.now(); try { localStorage.setItem('hgg-read', JSON.stringify(r)); } catch (e) {} }
          io.unobserve(en.target);
        }, 3000);
        else clearTimeout(timers[id]);
      });
    }, { threshold: 0.35 });
    document.querySelectorAll('.entry[id]').forEach(function (e) { io.observe(e); });
  }

  // ---------- barre du haut ----------
  // couleur de chaque lien : celle de sa partie, ou celle du code couleur pour le lexique et l'index
  var PART = { 'grp-I': '#1E7A4C', 'grp-II': '#1C5FA8', 'grp-III': '#B3372C', 'grp-IV': '#7A4C9C', 'grp-V': '#0F7A82', 'grp-VI': '#C2410C', 'grp-VII': '#9C7A1E', 'grp-idx': '#6B6456' };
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

  // ---------- contexte et explication sous chaque article (explications/<fiche>.json) ; menu dépliant si l'article devient long ----------
  // ---------- montre à gousset : on « remonte le temps » pour déplier le complément (contexte + explication) d'un article ----------
  (function () {
    var X = window.HGG_EXPL;
    if (!X) return;
    var LAB = { notion: 'Comment ça fonctionne', evenement: 'Ce qui se joue', auteur: 'Le raisonnement' };
    var WATCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="bow" cx="12" cy="2.9" r="1.8"/><rect class="crown" x="10.5" y="4.4" width="3" height="2.3" rx=".7"/>' +
      '<circle class="case" cx="12" cy="14.6" r="7.9"/><path class="tk" d="M12 7.9v1.5M18.7 14.6h-1.5M12 21.3v-1.5M5.3 14.6h1.5"/>' +
      '<path class="hh" d="M12 14.6V11"/><path class="mh" d="M12 14.6h4.3"/><circle class="pin" cx="12" cy="14.6" r="1.1"/></svg>';
    function fmt(p) { return esc(p.trim()).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>'); }
    function paras(s) { return s.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).map(function (p) { return '<p>' + fmt(p) + '</p>'; }).join(''); }
    var n = 0;
    document.querySelectorAll('.entry[id]').forEach(function (en) {
      var x = X[en.id];
      if (!x) return;
      var id = 'hgg-ex-' + (++n), title = en.querySelector(':scope > .term');
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'hgg-watch';
      btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', id);
      btn.title = 'Remonter le temps : contexte et explication';
      btn.setAttribute('aria-label', 'Contexte et explication' + (title ? ' : ' + txt(title) : ''));
      btn.innerHTML = WATCH;
      var box = document.createElement('div');
      box.className = 'hgg-ex'; box.id = id; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Contexte et explication');
      box.innerHTML = '<div class="b">' + (x.c ? '<h5>Contexte</h5>' + paras(x.c) : '') + (x.f ? '<h5>' + (LAB[x.k] || LAB.notion) + '</h5>' + paras(x.f) : '') + '</div>';
      box.inert = true;
      // la montre se place au bout de la ligne de titre ; le complément s'ouvre juste dessous, avant les points clés
      var at = en.querySelector(':scope > .pts, :scope > .sub');
      en.insertBefore(btn, at); en.insertBefore(box, at);
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', open); box.classList.toggle('open', open); box.inert = !open;
        btn.classList.remove('rew', 'fwd'); void btn.offsetWidth; btn.classList.add(open ? 'rew' : 'fwd');
        if (navigator.vibrate) try { navigator.vibrate(8); } catch (er) {}
      });
    });
  })();

  // ---------- « Me tester » : les mots-clés colorés sont masqués, on touche pour révéler, puis on note l'article ----------
  (function () {
    if (!dock || !document.querySelector('.entry')) return;
    var file = (location.pathname.split('/').pop() || '');
    var MASK = '.entry span.date,.entry span.person,.entry span.place,.entry span.chiffre,.entry .pts span.term';
    var btn = document.createElement('a');
    btn.href = '#'; btn.className = 'quiz'; btn.textContent = '🧠 Me tester'; btn.title = 'Masquer les mots-clés pour se tester';
    dock.insertBefore(btn, dock.firstChild);
    var on = false;
    function setOn(v) {
      on = v;
      document.documentElement.classList.toggle('hgg-quiz', on);
      btn.textContent = on ? '✓ Fin du test' : '🧠 Me tester';
      document.querySelectorAll('.hgg-qz').forEach(function (b) { b.remove(); });
      document.querySelectorAll('.qz-rv').forEach(function (x) { x.classList.remove('qz-rv'); });
      if (!on) return;
      document.querySelectorAll('.entry').forEach(function (e) {
        if (!e.querySelector(MASK.replace(/\.entry /g, ''))) return;
        var bar = document.createElement('div');
        bar.className = 'hgg-qz';
        bar.innerHTML = '<span>Tu savais tout ?</span><button type="button" data-q="ok">✓ Je savais</button><button type="button" data-q="ko">✗ À revoir</button>';
        e.appendChild(bar);
      });
      try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
    }
    btn.addEventListener('click', function (e) { e.preventDefault(); setOn(!on); });
    document.addEventListener('click', function (e) {
      if (!on) return;
      var m = e.target.closest(MASK);
      if (m && !m.classList.contains('qz-rv')) { e.preventDefault(); e.stopPropagation(); m.classList.add('qz-rv'); return; }
      var q = e.target.closest('.hgg-qz [data-q]');
      if (!q) return;
      var entry = q.closest('.entry'), id = entry.id, title = entry.querySelector('.term') ? entry.querySelector('.term').textContent.trim() : id;
      entry.querySelectorAll(MASK.replace(/\.entry /g, '')).forEach(function (x) { x.classList.add('qz-rv'); });
      var pts = [].map.call(entry.querySelectorAll('.pts > li'), function (li) { return li.textContent.replace(/\s+/g, ' ').trim(); }).slice(0, 3).join(' · ');
      if (window.HGG_ERR) {
        if (q.dataset.q === 'ko') window.HGG_ERR.add({ id: 'a:' + file + '#' + id, q: 'Que sais-tu sur « ' + title + ' » ?', r: pts, src: 'Me tester (fiche)', u: 'cours/' + file + '#' + id });
        else window.HGG_ERR.ok('a:' + file + '#' + id);
      }
      q.parentNode.innerHTML = q.dataset.q === 'ok' ? '<span class="ok">✓ Bien joué</span>' : '<span class="ko">Ajouté à « Mes erreurs », à revoir demain</span>';
      try { if (navigator.vibrate) navigator.vibrate(q.dataset.q === 'ok' ? 12 : [8, 40, 8]); } catch (err) {}
    }, true);
    // un mot masqué ne doit pas ouvrir sa fiche (acteur, lieu…) : on intercepte avant tout le monde
    window.addEventListener('click', function (e) {
      if (!on) return;
      var m = e.target.closest && e.target.closest(MASK);
      if (m && !m.classList.contains('qz-rv')) { e.preventDefault(); e.stopImmediatePropagation(); m.classList.add('qz-rv'); }
    }, true);
  })();

  // ---------- téléphone : glisser à gauche / à droite pour passer à l'article suivant / précédent ----------
  (function () {
    var entries = [].slice.call(document.querySelectorAll('.entry[id]'));
    if (!entries.length) return;
    var t0 = null;
    var toast = document.createElement('div'); toast.className = 'hgg-swt'; document.body.appendChild(toast);
    var tt = 0;
    function say(txt) { toast.textContent = txt; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { toast.classList.remove('on'); }, 900); }
        window.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || (window.visualViewport && visualViewport.scale > 1.05)) { t0 = null; return; }
      var tg = e.target;
      if (tg.closest('.topbar, #hgg-dock, #hgg-pop, table, .scroll, pre, input, textarea, .hgg-drawer, svg')) { t0 = null; return; }
      t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    window.addEventListener('touchend', function (e) {
      if (!t0) return;
      var p = e.changedTouches[0], dx = p.clientX - t0.x, dy = p.clientY - t0.y, dt = Date.now() - t0.t;
      t0 = null;
      if (Math.abs(dx) < 90 || Math.abs(dy) > Math.abs(dx) * 0.5 || dt > 700) return;
      // suivant : le premier article qui commence sous la barre du haut ; précédent : le dernier déjà passé au-dessus
      var bh = document.querySelector('.topbar') ? document.querySelector('.topbar').offsetHeight : 50, tgt = null;
      if (dx < 0) tgt = entries.find(function (en) { return en.getBoundingClientRect().top > bh + 24; });
      else for (var k = entries.length - 1; k >= 0; k--) if (entries[k].getBoundingClientRect().top < bh - 8) { tgt = entries[k]; break; }
      if (!tgt) { say(dx < 0 ? 'Dernier article' : 'Premier article'); return; }
      var tgt = tgt, top = tgt.getBoundingClientRect().top + scrollY - 70;
      scrollTo({ top: top, behavior: 'smooth' });
      var term = tgt.querySelector('.term');
      say((dx < 0 ? 'Suivant › ' : '‹ Précédent ') + (term ? term.textContent.trim() : ''));
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) {}
    }, { passive: true });
  })();
})();
