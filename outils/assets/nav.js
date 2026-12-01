// Menu latéral (☰ en haut à gauche) : pages du site, fiches par module et thème,
// et, dans une fiche, le plan de la fiche. Raccourcis fixes à côté du bouton : accueil, lexique, outils de révision.
// Le plan du site (window.HGG_NAV) est écrit dans chaque page par outils/build.mjs.
(function () {
  var NAV = window.HGG_NAV, BASE = window.HGG_BASE || '', HERE = window.HGG_HERE || '';
  if (!NAV) return;
  var ICONS = {
    menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    home: '<path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 9.6V20h4.8v-5.6h3.4V20h4.8V9.6"/>',
    book: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5c-.8 0-1.5-.7-1.5-1.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/><path d="M6.5 8h2.5M6.5 11h2.5M15 8h2.5M15 11h2.5"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
    cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 6V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
    map: '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="5.5" r="2"/><circle cx="19.5" cy="5.5" r="2"/><circle cx="4.5" cy="18.5" r="2"/><circle cx="19.5" cy="18.5" r="2"/><path d="M6 7l3.6 3M18 7l-3.6 3M6 17l3.6-3M18 17l-3.6-3"/>',
    tools: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.6c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3V11"/><path d="M21.5 9v5"/>',
    check: '<path d="M5 12.5 10 17 19 7.5"/>'
  };
  function svg(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function txt(el) { return el.textContent.replace(/\s+/g, ' ').trim(); }

  var CSS =
    // raccourcis de la barre du haut
    '.hgg-nav{display:inline-flex;align-items:center;gap:2px;flex:none;margin-right:8px;padding-right:8px;border-right:1px solid rgba(255,255,255,.18)}' +
    '.topbar .hgg-nav{position:sticky;left:0;z-index:3;background:#1C1C1A}' +
    '.hgg-nav a,.hgg-nav button{display:inline-flex;align-items:center;justify-content:center;width:32px;height:30px;padding:0;border:0!important;border-radius:7px;' +
      'background:none;color:#fff!important;opacity:.85;cursor:pointer;text-decoration:none}' +
    '.hgg-nav a:hover,.hgg-nav button:hover{opacity:1;background:rgba(255,255,255,.16)!important}' +
    '.hgg-nav a.here{opacity:1;background:rgba(255,255,255,.12)}' +
    '.hgg-nav svg,.hgg-drawer svg{width:19px;height:19px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    // panneau
    '.hgg-veil{position:fixed;inset:0;z-index:10002;background:rgba(28,28,26,.45);opacity:0;pointer-events:none;transition:opacity .2s}' +
    '.hgg-veil.on{opacity:1;pointer-events:auto}' +
    '.hgg-drawer{position:fixed;top:0;bottom:0;left:0;z-index:10003;width:min(340px,88vw);display:flex;flex-direction:column;background:#FAF9F6;color:#1C1C1A;' +
      'box-shadow:6px 0 32px rgba(0,0,0,.22);transform:translateX(-105%);transition:transform .25s ease;font:14px/1.45 Inter,system-ui,sans-serif}' +
    '.hgg-drawer.on{transform:none}' +
    '.hgg-drawer .dh{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:52px;padding:0 10px 0 18px;background:#1C1C1A;color:#fff}' +
    '.hgg-drawer .dh b{font:700 17px/1.2 "Source Serif 4",Georgia,serif}' +
    '.hgg-drawer .dh b span{color:#F2C94C}' +
    '.hgg-drawer .x{display:inline-flex;border:0;background:none;color:#fff;cursor:pointer;padding:6px;border-radius:7px;opacity:.85}' +
    '.hgg-drawer .x:hover{opacity:1;background:rgba(255,255,255,.16)}' +
    '.hgg-drawer .db{flex:1;overflow-y:auto;padding:6px 0 calc(24px + env(safe-area-inset-bottom,0px))}' +
    '.hgg-drawer .sec{padding:12px 14px 6px;border-bottom:1px solid #E4E0D8}' +
    '.hgg-drawer .sec:last-child{border-bottom:0}' +
    '.hgg-drawer .lab{margin:0 4px 6px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:#8A8371}' +
    '.hgg-drawer a{color:inherit;text-decoration:none}' +
    '.hgg-drawer .pg{display:flex;align-items:center;gap:11px;padding:8px 10px;border-radius:8px;font-weight:600}' +
    '.hgg-drawer .pg.sub{margin-left:18px;padding-block:6px;font-weight:500;font-size:13.5px}' +
    '.hgg-drawer .pg:hover,.hgg-drawer .fi:hover,.hgg-drawer .pt:hover{background:#F1EFE9}' +
    '.hgg-drawer .here{background:#EFEDE7;box-shadow:inset 3px 0 0 #1C1C1A}' +
    // modules et fiches, comme sur l'accueil
    '.hgg-drawer .mh{display:flex;align-items:center;gap:8px;margin:2px 4px 4px}' +
    '.hgg-drawer .mnum{color:#fff;font-weight:700;font-size:12.5px;padding:3px 9px;border-radius:6px}' +
    '.hgg-drawer .mt{margin:0 4px 8px;font:600 15px/1.25 "Source Serif 4",Georgia,serif}' +
    '.hgg-drawer .th{margin:10px 4px 4px;font-size:12px;font-weight:700}' +
    '.hgg-drawer .th span{display:block;font-weight:500;color:#6B6456}' +
    '.hgg-drawer .fi{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:10px;padding:7px 10px;border-radius:8px}' +
    '.hgg-drawer .fi b{font:700 12px/1 Inter,system-ui,sans-serif;color:#6B6456;font-variant-numeric:tabular-nums;min-width:2.6em}' +
    '.hgg-drawer .fi span{font:600 15px/1.25 "Source Serif 4",Georgia,serif}' +
    '.hgg-drawer .fi.here{box-shadow:inset 3px 0 0 var(--c)}' +
    // plan de la fiche ouverte
    '.hgg-drawer .pt{display:block;padding:5px 10px;border-radius:7px;font-size:13.5px;color:#3A362E}' +
    '.hgg-drawer .pt.band{margin-top:6px;font-weight:700;color:#fff;border-radius:6px;padding:6px 10px}' +
    '.hgg-drawer .pt.band:hover{filter:brightness(1.1)}' +
    '.hgg-drawer .pt.idx{font-weight:600}' +
    // nuit
    '[data-theme=dark] .hgg-drawer{background:#141413;color:#EDEBE6}' +
    '[data-theme=dark] .hgg-drawer .sec{border-color:#2E2C28}' +
    '[data-theme=dark] .hgg-drawer .lab{color:#8A8371}' +
    '[data-theme=dark] .hgg-drawer .th span,[data-theme=dark] .hgg-drawer .fi b{color:#A8A297}' +
    '[data-theme=dark] .hgg-drawer .pt{color:#D6D1C6}' +
    '[data-theme=dark] .hgg-drawer .pt.band{color:#fff}' +
    '[data-theme=dark] .hgg-drawer .pg:hover,[data-theme=dark] .hgg-drawer .fi:hover,[data-theme=dark] .hgg-drawer .pt:hover,[data-theme=dark] .hgg-drawer .here{background:#232220}' +
    '[data-theme=dark] .hgg-drawer .here{box-shadow:inset 3px 0 0 #EDEBE6}' +
    '[data-theme=dark] .hgg-drawer .fi.here{box-shadow:inset 3px 0 0 var(--c)}' +
    // mention discrète en bas à droite de toutes les pages
    '.hgg-credit{position:fixed;right:10px;bottom:3px;z-index:9998;font:500 11px/1.2 Inter,system-ui,sans-serif;color:currentColor;opacity:.35;pointer-events:none;' +
      'padding-bottom:env(safe-area-inset-bottom,0px)}' +
    '@media print{.hgg-nav,.hgg-drawer,.hgg-veil,.hgg-credit{display:none!important}}' +
    '@media (prefers-reduced-motion:reduce){.hgg-drawer,.hgg-veil{transition:none}}';

  function link(href, cls, inner) {
    var here = href === HERE;
    return '<a class="' + cls + (here ? ' here' : '') + '" href="' + esc(BASE + href) + '"' + (here ? ' aria-current="page"' : '') + '>' + inner + '</a>';
  }

  // plan de la fiche ouverte : bandeaux de partie et sous-parties, tirés de la page
  function plan() {
    var page = document.querySelector('.page');
    if (!page) return '';
    var out = '';
    page.querySelectorAll('.partband:not(.idxband), section[id] > h1, .hgg-keep > h1').forEach(function (el) {
      if (el.classList.contains('partband')) {
        var sec = el.closest('section') || el.nextElementSibling;
        var id = sec && sec.id;
        out += '<a class="pt band" style="background:' + getComputedStyle(el).backgroundColor + '" href="#' + esc(id || '') + '">' + esc(el.childNodes[0].textContent.trim()) + '</a>';
      } else {
        var s = el.closest('section');
        if (s && /^lex-|^acteurs$|^chiffres$|^espaces$/.test(s.id)) return;
        out += '<a class="pt" href="#' + esc(s.id) + '">' + esc(txt(el)) + '</a>';
      }
    });
    var idx = [['#lex-notions', 'Lexique'], ['#acteurs', 'Acteurs'], ['#chiffres', 'Chiffres clés'], ['#espaces', 'Échelles & espaces']]
      .filter(function (x) { return document.querySelector(x[0]); })
      .map(function (x) { return '<a class="pt idx" href="' + x[0] + '">' + x[1] + '</a>'; }).join('');
    return out ? '<div class="sec"><p class="lab">Dans cette fiche</p>' + out + idx + '</div>' : '';
  }

  var drawer, veil, burger;
  function open() { drawer.classList.add('on'); veil.classList.add('on'); burger.setAttribute('aria-expanded', 'true'); drawer.querySelector('.x').focus(); }
  function close() { drawer.classList.remove('on'); veil.classList.remove('on'); burger.setAttribute('aria-expanded', 'false'); }

  document.addEventListener('DOMContentLoaded', function () {
    var host = document.querySelector('.topbar') || document.querySelector('.top .wrap');
    var inRev = (NAV.revision || []).some(function (p) { return p.href === HERE; });
    if (!host) return;
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);

    host.insertAdjacentHTML('afterbegin', '<span class="hgg-nav">' +
      '<button class="hgg-burger" type="button" title="Menu" aria-label="Ouvrir le menu" aria-expanded="false">' + svg('menu') + '</button>' +
      NAV.pages.map(function (p) { return '<a' + (p.href === HERE || (p.href === 'reviser.html' && inRev) ? ' class="here"' : '') + ' href="' + esc(BASE + p.href) + '" title="' + esc(p.t) + '" aria-label="' + esc(p.t) + '">' + svg(p.i) + '</a>'; }).join('') +
      '</span>');
    burger = host.querySelector('.hgg-burger');

    var html = '<div class="dh"><b>L\'HGG <span>en un peu plus de 2 min</span></b><button class="x" type="button" aria-label="Fermer le menu">' + svg('close') + '</button></div><div class="db">';
    html += plan();
    html += '<div class="sec">' + NAV.pages.map(function (p) { return link(p.href, 'pg', svg(p.i) + esc(p.t)); }).join('') +
      (NAV.revision || []).map(function (p) { return link(p.href, 'pg sub', svg(p.i) + esc(p.t)); }).join('') + '</div>';
    NAV.modules.forEach(function (m) {
      html += '<div class="sec" style="--c:' + m.c + '"><div class="mh"><span class="mnum" style="background:' + m.c + '">Module ' + m.num + '</span></div><p class="mt">' + esc(m.titre) + '</p>';
      m.themes.forEach(function (th) {
        html += '<p class="th" style="color:' + m.c + '">Thème ' + th.num + '<span>' + esc(th.titre) + '</span></p>' +
          th.fiches.map(function (f) { return link(f.href, 'fi', '<b>' + f.n + (th.total ? ' / ' + th.total : '') + '</b><span>' + esc(f.t) + '</span>'); }).join('');
      });
      html += '</div>';
    });
    html += '<div class="sec">' + NAV.outils.map(function (p) { return link(p.href, 'pg', svg(p.i) + esc(p.t)); }).join('') + '</div></div>';

    veil = document.createElement('div');
    veil.className = 'hgg-veil';
    drawer = document.createElement('aside');
    drawer.className = 'hgg-drawer';
    drawer.setAttribute('aria-label', 'Menu du site');
    drawer.innerHTML = html;
    document.body.appendChild(veil);
    document.body.appendChild(drawer);
    document.body.insertAdjacentHTML('beforeend', '<div class="hgg-credit" aria-hidden="true">credit : nathank le boss je l\'aime</div>');

    burger.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    veil.addEventListener('click', close);
    drawer.querySelector('.x').addEventListener('click', close);
    drawer.addEventListener('click', function (e) { if (e.target.closest('a[href^="#"]')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  });
})();
