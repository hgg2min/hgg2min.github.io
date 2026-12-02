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
  dark.addEventListener('change', function () { if (get() === 'auto') apply('auto'); });
  window.addEventListener('hgg-sync', function () { apply(get()); });   // thème reçu d'un autre appareil
  window.HGG_THEME = { get: get, set: function (t) { try { localStorage.setItem(KEY, t); } catch (e) {} apply(t); } };   // utilisé par le menu ☰

  var GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.7 7.7 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.7 7.7 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.7 7.7 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.7 7.7 0 0 0 2.6-1.5l2.4 1 2-3.4z"/></svg>';
  var CSS =
    '.hgg-set{position:relative;flex:none;display:inline-flex;align-items:center;margin-left:auto}' +
    '.topbar .hgg-set{position:sticky;right:0;z-index:3;background:#1C1C1A;padding-left:8px;margin-left:8px;border-left:1px solid rgba(255,255,255,.18)}' +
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
      '<p style="margin-top:12px">Travail</p><button type="button" class="hgg-focusbtn">🎯 Mode concentration <small>(Maj + F)</small></button>';
    document.body.appendChild(menu);
    var gear = host.querySelector('.hgg-gear');

    function mark() { menu.querySelectorAll('[data-t]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.t === get()); }); }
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
      var b = e.target.closest('button');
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
