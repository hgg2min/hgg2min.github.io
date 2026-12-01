// Menu latéral (toutes les pages et fiches du site) et favoris en haut à gauche.
// Le plan du site (window.HGG_NAV) est écrit dans chaque page par outils/build.mjs.
// Les favoris sont mémorisés dans le navigateur ; une étoile à côté de chaque lien du menu les ajoute ou les retire.
(function () {
  var NAV = window.HGG_NAV, BASE = window.HGG_BASE || '', HERE = window.HGG_HERE || '';
  if (!NAV) return;
  var KEY = 'hgg-favs';
  var ICONS = {
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    home: '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h4.8v-5.6h3.4V20h4.8V9.6"/>',
    book: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/><path d="M6.5 8h2.5M6.5 11h2.5M15 8h2.5M15 11h2.5"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    time: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    check: '<path d="M5 12.5 10 17 19 7.5"/>'
  };
  function svg(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // tous les liens du site, avec leur libellé et leur icône
  var all = NAV.pages.concat(NAV.outils);
  NAV.modules.forEach(function (m) { m.themes.forEach(function (th) { th.fiches.forEach(function (f) { all.push(f); }); }); });
  function find(href) { for (var i = 0; i < all.length; i++) if (all[i].href === href) return all[i]; return null; }

  function getFavs() {
    try { var v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v)) return v.filter(find); } catch (e) {}
    return NAV.pages.map(function (p) { return p.href; });
  }
  function setFavs(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function isFav(href) { return getFavs().indexOf(href) >= 0; }
  function toggleFav(href) {
    var list = getFavs(), i = list.indexOf(href);
    if (i >= 0) list.splice(i, 1); else list.push(href);
    setFavs(list);
    renderFavs();
    markStars();
  }

  var CSS =
    '.hgg-nav{display:inline-flex;align-items:center;gap:2px;flex:none;margin-right:8px;padding-right:8px;border-right:1px solid rgba(255,255,255,.18)}' +
    '.topbar .hgg-nav{position:sticky;left:0;z-index:3;background:#1C1C1A}' +
    '.hgg-nav a,.hgg-nav button{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 7px;border:0!important;border-radius:7px;background:none;color:#fff!important;' +
      'opacity:.85;cursor:pointer;text-decoration:none;font:600 13px/1 Inter,system-ui,sans-serif;white-space:nowrap}' +
    '.hgg-nav a:hover,.hgg-nav button:hover{opacity:1;background:rgba(255,255,255,.16)!important}' +
    '.hgg-nav a.here{opacity:1;background:rgba(255,255,255,.12)}' +
    '.hgg-nav svg,.hgg-drawer svg{width:19px;height:19px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '.hgg-favs{display:inline-flex;gap:2px}' +
    '.hgg-favs .lbl{max-width:9em;overflow:hidden;text-overflow:ellipsis}' +
    '.hgg-favs .page .lbl{display:none}' +
    '.hgg-num{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:6px;font:700 11.5px/1 Inter,system-ui,sans-serif;color:#fff}' +
    '@media (max-width:760px){.hgg-favs .lbl{display:none}.hgg-nav a,.hgg-nav button{padding:0 5px}}' +
    '.hgg-veil{position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:opacity .2s}' +
    '.hgg-veil.on{opacity:1;pointer-events:auto}' +
    '.hgg-drawer{position:fixed;top:0;bottom:0;left:0;z-index:10003;width:min(330px,88vw);overflow-y:auto;background:#fff;color:#1C1C1A;' +
      'box-shadow:4px 0 30px rgba(0,0,0,.25);transform:translateX(-105%);transition:transform .25s ease;font:14px/1.4 Inter,system-ui,sans-serif;' +
      'padding:0 0 calc(24px + env(safe-area-inset-bottom,0px))}' +
    '.hgg-drawer.on{transform:none}' +
    '.hgg-drawer .dh{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;background:#1C1C1A;color:#fff}' +
    '.hgg-drawer .dh b{font:700 16px "Source Serif 4",Georgia,serif}' +
    '.hgg-drawer .dh b span{color:#F2C94C}' +
    '.hgg-drawer .x{display:inline-flex;border:0;background:none;color:#fff;cursor:pointer;padding:4px;border-radius:6px}' +
    '.hgg-drawer .x:hover{background:rgba(255,255,255,.16)}' +
    '.hgg-drawer h4{margin:16px 16px 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#6B6456}' +
    '.hgg-drawer h5{margin:10px 16px 2px;font-size:12.5px;font-weight:700;color:#3A362E}' +
    '.hgg-drawer h5 small{display:block;font-weight:500;color:#6B6456;font-size:12px}' +
    '.hgg-drawer .row{display:flex;align-items:center;margin:0 8px}' +
    '.hgg-drawer .row a{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:8px;border-radius:8px;color:#1C1C1A;text-decoration:none}' +
    '.hgg-drawer .row a:hover{background:#F1EFE9}' +
    '.hgg-drawer .row a.here{background:#F1EFE9;font-weight:700}' +
    '.hgg-drawer .row a span{overflow:hidden;text-overflow:ellipsis}' +
    '.hgg-drawer .fav{flex:none;width:34px;height:34px;border:0;border-radius:8px;background:none;cursor:pointer;font-size:17px;color:#C9C3B4}' +
    '.hgg-drawer .fav[aria-pressed=true]{color:#E0A800}' +
    '.hgg-drawer .fav:hover{background:#F1EFE9}' +
    '.hgg-drawer .hint{margin:4px 16px 0;font-size:12.5px;color:#6B6456}' +
    '[data-theme=dark] .hgg-drawer{background:#1B1A18;color:#EDEBE6}' +
    '[data-theme=dark] .hgg-drawer h4,[data-theme=dark] .hgg-drawer h5 small,[data-theme=dark] .hgg-drawer .hint{color:#A8A297}' +
    '[data-theme=dark] .hgg-drawer h5{color:#D6D1C6}' +
    '[data-theme=dark] .hgg-drawer .row a{color:#EDEBE6}' +
    '[data-theme=dark] .hgg-drawer .row a:hover,[data-theme=dark] .hgg-drawer .row a.here,[data-theme=dark] .hgg-drawer .fav:hover{background:#2A2825}' +
    '@media print{.hgg-nav,.hgg-drawer,.hgg-veil{display:none!important}}' +
    '@media (prefers-reduced-motion:reduce){.hgg-drawer,.hgg-veil{transition:none}}';

  function label(item, withNum) {
    if (item.i) return svg(item.i) + '<span class="lbl">' + esc(item.t) + '</span>';
    return '<span class="hgg-num" style="background:' + item.c + '">' + item.n + '</span>' + (withNum ? '' : '') + '<span class="lbl">' + esc(item.t) + '</span>';
  }

  var favBox, drawer, veil, burger;
  function renderFavs() {
    favBox.innerHTML = getFavs().map(function (href) {
      var it = find(href);
      return '<a class="' + (it.i ? 'page' : 'fiche') + (href === HERE ? ' here' : '') + '" href="' + esc(BASE + href) + '" title="' + esc(it.t) + '">' + label(it) + '</a>';
    }).join('');
  }
  function row(it) {
    return '<div class="row"><a href="' + esc(BASE + it.href) + '"' + (it.href === HERE ? ' class="here" aria-current="page"' : '') + '>' + label(it).replace('class="lbl"', '') + '</a>' +
      '<button class="fav" type="button" data-href="' + esc(it.href) + '" title="Ajouter ou retirer des favoris" aria-label="Favori : ' + esc(it.t) + '">★</button></div>';
  }
  function markStars() {
    drawer.querySelectorAll('.fav').forEach(function (b) { b.setAttribute('aria-pressed', isFav(b.getAttribute('data-href'))); });
  }
  function open() { drawer.classList.add('on'); veil.classList.add('on'); burger.setAttribute('aria-expanded', 'true'); drawer.querySelector('.x').focus(); }
  function close() { drawer.classList.remove('on'); veil.classList.remove('on'); burger.setAttribute('aria-expanded', 'false'); }

  document.addEventListener('DOMContentLoaded', function () {
    var host = document.querySelector('.topbar') || document.querySelector('.top .wrap');
    if (!host) return;
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);

    host.insertAdjacentHTML('afterbegin', '<span class="hgg-nav"><button class="hgg-burger" type="button" title="Menu" aria-label="Ouvrir le menu" aria-expanded="false">' + svg('menu') + '</button><span class="hgg-favs"></span></span>');
    burger = host.querySelector('.hgg-burger');
    favBox = host.querySelector('.hgg-favs');
    renderFavs();

    veil = document.createElement('div');
    veil.className = 'hgg-veil';
    drawer = document.createElement('aside');
    drawer.className = 'hgg-drawer';
    drawer.setAttribute('aria-label', 'Menu du site');
    var html = '<div class="dh"><b>L\'HGG <span>en un peu plus de 2 min</span></b><button class="x" type="button" aria-label="Fermer le menu">' + svg('close') + '</button></div>' +
      '<p class="hint">★ = afficher en favori en haut à gauche</p><h4>Le site</h4>' + NAV.pages.map(row).join('');
    NAV.modules.forEach(function (m) {
      html += '<h4>Module ' + m.num + '</h4>';
      m.themes.forEach(function (th) {
        html += '<h5>Thème ' + th.num + '<small>' + esc(th.titre) + '</small></h5>' + th.fiches.map(row).join('');
      });
    });
    html += '<h4>Outils</h4>' + NAV.outils.map(row).join('');
    drawer.innerHTML = html;
    document.body.appendChild(veil);
    document.body.appendChild(drawer);
    markStars();

    burger.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    veil.addEventListener('click', close);
    drawer.querySelector('.x').addEventListener('click', close);
    drawer.addEventListener('click', function (e) {
      var b = e.target.closest('.fav');
      if (b) toggleFav(b.getAttribute('data-href'));
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  });
})();
