// Mode jour / nuit, choisi dans le menu Paramètres (roue crantée en haut à droite).
// Placé dans le <head> de chaque page : le thème est appliqué avant l'affichage (pas de flash).
// Le choix est mémorisé dans le navigateur et vaut pour tout le site.
(function () {
  var KEY = 'hgg-theme', root = document.documentElement;
  var dark = window.matchMedia('(prefers-color-scheme: dark)');
  function get() { try { return localStorage.getItem(KEY) || 'light'; } catch (e) { return 'light'; } }
  function apply(pref) {
    root.setAttribute('data-theme', pref === 'auto' ? (dark.matches ? 'dark' : 'light') : pref);
    root.setAttribute('data-theme-pref', pref);
  }
  apply(get());

  // ---------- ambiances de couleur (barre du haut, papier, cartes) et taille du texte ----------
  // top : barre du haut ; l : [fond, fond 2, carte, lignes] en mode jour ; d : idem en mode nuit + barre
  var AMBS = [
    { k: 'classique', t: 'Classique', top: '#1C1C1A', l: ['#ffffff', '#F6F4EF', '#ffffff', '#E4E0D8'], d: ['#121211', '#1B1A18', '#1B1A18', '#2E2C28', '#0B0B0A'] },
    { k: 'papier', t: 'Papier', top: '#3B2F22', l: ['#FBF6EC', '#F3EBDB', '#FFFDF8', '#E6DCC8'], d: ['#17130E', '#211B14', '#211B14', '#3A3024', '#0F0C08'] },
    { k: 'ocean', t: 'Océan', top: '#0E2A4D', l: ['#F5F9FD', '#E9F1FA', '#ffffff', '#D6E2EF'], d: ['#0C1420', '#121D2C', '#121D2C', '#22324A', '#07101C'] },
    { k: 'foret', t: 'Forêt', top: '#1F3A2E', l: ['#F5FAF6', '#E8F2EB', '#ffffff', '#D3E3D8'], d: ['#0D1511', '#131F18', '#131F18', '#24372C', '#08110C'] },
    { k: 'crepuscule', t: 'Crépuscule', top: '#3A1E3F', l: ['#FBF7FB', '#F3EAF3', '#ffffff', '#E6D7E6'], d: ['#150E16', '#1F1520', '#1F1520', '#382739', '#0F0810'] },
    { k: 'sable', t: 'Sable', top: '#5A3A12', l: ['#FDF9F1', '#F6ECD8', '#FFFDF7', '#EADBBE'], d: ['#16110A', '#211A10', '#211A10', '#3D311E', '#100B05'] },
  ];
  var AKEY = 'hgg-ambiance', TKEY = 'hgg-texte';
  function getA() { try { return localStorage.getItem(AKEY) || 'classique'; } catch (e) { return 'classique'; } }
  function getT() { try { return localStorage.getItem(TKEY) || 'm'; } catch (e) { return 'm'; } }
  var ambCss = AMBS.map(function (a) {
    var L = a.l, D = a.d, sel = a.k === 'classique' ? ':root' : ':root[data-amb=' + a.k + ']';
    return sel + '{--hgg-top:' + a.top + ';--bg:light-dark(' + L[0] + ',' + D[0] + ');--bg2:light-dark(' + L[1] + ',' + D[1] + ');--card:light-dark(' + L[2] + ',' + D[2] + ');--line:light-dark(' + L[3] + ',' + D[3] + ')}' +
      sel + '[data-theme=dark]{--hgg-top:' + D[4] + '}';
  }).join('') +
    // les fiches de cours ont leur propre feuille : on y reprend la barre et le papier
    '.top,.topbar,.topbar .hgg-nav,.topbar .hgg-set,.hgg-drawer .dh{background:var(--hgg-top)!important}' +
    ':root[data-amb]:not([data-amb=classique]):not([data-theme=dark]) body{background-color:var(--bg)}' +
    ':root[data-amb]:not([data-amb=classique])[data-theme=dark] body{background-color:var(--bg)}' +
    // taille du texte : on agrandit la zone de lecture
    // un seul zoom par branche : jamais sur un bloc déjà à l'intérieur d'un bloc zoomé (sinon les tailles se multiplient)
    [['s', .92], ['l', 1.1], ['xl', 1.22]].map(function (z) { return ':root[data-ts=' + z[0] + '] :is(main,.page,.wrap):not(.top .wrap):not(.topbar *):not(:is(main,.page,.wrap) *){zoom:' + z[1] + '}'; }).join('') +
    '.hgg-amb{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}' +
    '.hgg-amb button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 2px;border:1.5px solid transparent;border-radius:10px;background:none;color:inherit;font:600 11.5px Inter,system-ui,sans-serif;cursor:pointer}' +
    '.hgg-amb button i{display:block;width:100%;height:26px;border-radius:7px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}' +
    '.hgg-amb button[aria-pressed=true]{border-color:currentColor}' +
    '.hgg-ts{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:rgba(127,127,127,.14);border-radius:9px;padding:3px}' +
    '.hgg-ts button{border:0;border-radius:7px;padding:6px 2px;background:none;color:inherit;cursor:pointer;font-weight:700;font-family:Inter,system-ui,sans-serif}' +
    '.hgg-ts button[aria-pressed=true]{background:rgba(255,255,255,.9);color:#1C1C1A;box-shadow:0 1px 3px rgba(0,0,0,.18)}';
  var ambSt = document.createElement('style'); ambSt.textContent = ambCss; document.head.appendChild(ambSt);
  function applyA() { root.setAttribute('data-amb', getA()); var t = getT(); if (t === 'm') root.removeAttribute('data-ts'); else root.setAttribute('data-ts', t); }
  applyA();
  window.addEventListener('hgg-sync', applyA);
  // contrôles réutilisés par la roue crantée et le menu ☰
  function extraHtml() {
    return '<p class="lab hgg-lab" style="margin-top:12px">Ambiance</p><div class="hgg-amb">' + AMBS.map(function (a) {
      return '<button type="button" data-amb="' + a.k + '"><i style="background:linear-gradient(100deg,' + a.top + ' 0 46%,' + a.l[1] + ' 46% 100%)"></i>' + a.t + '</button>';
    }).join('') + '</div><p class="lab hgg-lab" style="margin-top:12px">Taille du texte</p><div class="hgg-ts">' +
      [['s', 'A', 13], ['m', 'A', 15], ['l', 'A', 18], ['xl', 'A', 21]].map(function (x) { return '<button type="button" data-ts="' + x[0] + '" style="font-size:' + x[2] + 'px" aria-label="Texte ' + { s: 'petit', m: 'normal', l: 'grand', xl: 'très grand' }[x[0]] + '">' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function markExtra(box) {
    box.querySelectorAll('button[data-amb]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.amb === getA()); });
    box.querySelectorAll('button[data-ts]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.ts === getT()); });
  }
  function onExtra(e, box) {
    var a = e.target.closest('button[data-amb]'), t = e.target.closest('button[data-ts]');
    if (!a && !t) return false;
    try { if (a) localStorage.setItem(AKEY, a.dataset.amb); else localStorage.setItem(TKEY, t.dataset.ts); } catch (err) {}
    applyA(); markExtra(box); return true;
  }
  dark.addEventListener('change', function () { if (get() === 'auto') apply('auto'); });
  window.addEventListener('hgg-sync', function () { apply(get()); });   // thème reçu d'un autre appareil
  window.HGG_THEME = { get: get, set: function (t) { try { localStorage.setItem(KEY, t); } catch (e) {} apply(t); }, extraHtml: extraHtml, markExtra: markExtra, onExtra: onExtra, ambs: AMBS };   // utilisé par le menu ☰

  var GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.7 7.7 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.7 7.7 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.7 7.7 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.7 7.7 0 0 0 2.6-1.5l2.4 1 2-3.4z"/></svg>';
  var CSS =
    '.hgg-set{position:relative;flex:none;display:inline-flex;align-items:center;margin-left:auto}' +
    '.topbar .hgg-set{position:sticky;right:0;z-index:3;background:var(--hgg-top,#1C1C1A);padding-left:8px;margin-left:8px;border-left:1px solid rgba(255,255,255,.18)}' +
    '.hgg-gear{display:inline-flex;align-items:center;justify-content:center;width:32px;height:30px;border:0;border-radius:7px;background:none;cursor:pointer;opacity:.85}' +
    '.hgg-gear:hover,.hgg-gear[aria-expanded=true]{opacity:1;background:rgba(255,255,255,.16)}' +
    '.hgg-gear svg{width:19px;height:19px;fill:none;stroke:#fff;stroke-width:1.7;stroke-linejoin:round;transition:transform .4s}' +
    '.hgg-gear[aria-expanded=true] svg{transform:rotate(60deg)}' +
    '.hgg-menu{position:fixed;z-index:10001;width:250px;background:#fff;color:#1C1C1A;border:1px solid #E4E0D8;border-radius:12px;' +
      'box-shadow:0 12px 36px rgba(0,0,0,.2);padding:12px;font:14px/1.4 Inter,system-ui,sans-serif}' +
    '.hgg-menu[hidden]{display:none}' +
    '.hgg-menu p{margin:0 0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#6B6456}' +
    '.hgg-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:#F1EFE9;border-radius:9px;padding:3px}' +
    '.hgg-seg button{font:600 13px Inter,system-ui,sans-serif;border:0;border-radius:7px;padding:8px 4px;background:none;color:#1C1C1A;cursor:pointer}' +
    '.hgg-seg button[aria-pressed=true]{background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.18)}' +
    '[data-theme=dark] .hgg-menu{background:#1E1D1B;color:#EDEBE6;border-color:#2E2C28}' +
    '[data-theme=dark] .hgg-menu p{color:#A8A297}' +
    '[data-theme=dark] .hgg-seg{background:#2A2825}' +
    '[data-theme=dark] .hgg-seg button{color:#EDEBE6}' +
    '[data-theme=dark] .hgg-seg button[aria-pressed=true]{background:#3A3833}' +
    '.hgg-focusbtn{width:100%;text-align:left;font:600 13.5px Inter,system-ui,sans-serif;border:1.5px solid #E4E0D8;border-radius:9px;padding:9px 10px;background:none;color:inherit;cursor:pointer}' +
    '.hgg-focusbtn small{font-weight:500;opacity:.6}.hgg-focusbtn:hover{border-color:currentColor}' +
    '[data-theme=dark] .hgg-focusbtn{border-color:#3A3832}' +
    '@media print{.hgg-set,.hgg-menu{display:none!important}}';

  document.addEventListener('DOMContentLoaded', function () {
    var host = document.querySelector('.topbar') || document.querySelector('.top .wrap');
    if (!host) return;
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    host.insertAdjacentHTML('beforeend',
      '<span class="hgg-set"><button class="hgg-gear" type="button" title="Paramètres" aria-label="Paramètres" aria-expanded="false">' + GEAR + '</button></span>');
    var menu = document.createElement('div');
    menu.className = 'hgg-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'dialog');
    menu.innerHTML = '<p>Apparence</p><div class="hgg-seg">' +
      '<button type="button" data-t="light">☀ Jour</button><button type="button" data-t="dark">☾ Nuit</button><button type="button" data-t="auto">Auto</button></div>' +
      extraHtml() + '<p style="margin-top:12px">Travail</p><button type="button" class="hgg-focusbtn">🎯 Mode concentration <small>(Maj + F)</small></button>';
    document.body.appendChild(menu);
    var gear = host.querySelector('.hgg-gear');

    function mark() { markExtra(menu); menu.querySelectorAll('[data-t]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.t === get()); }); }
    function close() { menu.hidden = true; gear.setAttribute('aria-expanded', 'false'); }
    gear.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!menu.hidden) { close(); return; }
      var r = gear.getBoundingClientRect();
      menu.style.top = (r.bottom + 8) + 'px';
      menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
      mark();
      menu.hidden = false;
      gear.setAttribute('aria-expanded', 'true');
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('.hgg-focusbtn')) { close(); if (window.HGG_FOCUS) window.HGG_FOCUS.toggle(); return; }
      e.stopPropagation();
      if (onExtra(e, menu)) return;
      var b = e.target.closest('button[data-t]');
      if (!b) return;
      try { localStorage.setItem(KEY, b.dataset.t); } catch (err) {}
      apply(b.dataset.t);
      mark();
    });
    document.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    window.addEventListener('scroll', close, { passive: true });
  });
})();
