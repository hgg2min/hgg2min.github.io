// sens de la transition entre pages (voir site.css) : « retour » avec la flèche ← ou le bouton Précédent du navigateur
window.addEventListener('pagereveal', function (e) {
  if (!e.viewTransition) return;
  var back = false, a = window.navigation && window.navigation.activation;
  try { back = sessionStorage.getItem('hgg-vt') === 'back'; sessionStorage.removeItem('hgg-vt'); } catch (x) {}
  if (a && a.navigationType === 'reload') { e.viewTransition.skipTransition(); return; }
  if (a && a.navigationType === 'traverse' && a.from && a.entry) back = a.entry.index < a.from.index;
  var root = document.documentElement;
  root.classList.toggle('vt-back', back);
  e.viewTransition.finished.then(function () { root.classList.remove('vt-back'); }, function () { root.classList.remove('vt-back'); });

// Chaque écriture d'une donnée du site est datée ici (script classique, il marche même hors ligne,
// quand le module de synchronisation ne peut pas se charger) : au retour du réseau, la version la plus récente gagne.
});
(function () {
  var raw = Storage.prototype.setItem;
  if (raw.__hgg) return;
  var wrap = function (k, v) {
    raw.call(this, k, v);
    if (this === localStorage && /^hgg-/.test(k) && k !== 'hgg-mod' && !window.__hggApplying) {
      try { var m = JSON.parse(localStorage.getItem('hgg-mod') || '{}') || {}; m[k] = Date.now(); raw.call(localStorage, 'hgg-mod', JSON.stringify(m)); } catch (e) {}
    }
  };
  wrap.__hgg = true;
  Storage.prototype.setItem = wrap;
})();
// Menu latéral (☰ en haut à gauche) : réglages, pages du site en détail,
// et, dans une fiche, le plan de la fiche. Raccourcis fixes à côté du bouton : accueil, lexique, outils de révision.
// Le plan du site (window.HGG_NAV) est écrit dans chaque page par outils/build.mjs.
(function () {
  var NAV = window.HGG_NAV, BASE = window.HGG_BASE || '', HERE = window.HGG_HERE || '';
  // une page peut contenir plusieurs exercices (exercices.html#defi, #page-blanche) : le # choisit lequel
  function isHere(href) { var hp = href.split('#'); return hp[0] === HERE && (!hp[1] || location.hash === '#' + hp[1] || (!location.hash && hp[1] === 'page-blanche')); }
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
    timeline: '<path d="M2 12h20"/><circle cx="6" cy="12" r="2"/><circle cx="13" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M6 10V5M13 14v5M19 10V6"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 3.6 5.4 3.6 8.5s-1 5.9-3.6 8.5c-2.6-2.6-3.6-5.4-3.6-8.5s1-5.9 3.6-8.5z"/>',
    map: '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="5.5" r="2"/><circle cx="19.5" cy="5.5" r="2"/><circle cx="4.5" cy="18.5" r="2"/><circle cx="19.5" cy="18.5" r="2"/><path d="M6 7l3.6 3M18 7l-3.6 3M6 17l3.6-3M18 17l-3.6-3"/>',
    tools: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v4.6c0 1.4 2.5 3 5.5 3s5.5-1.6 5.5-3V11"/><path d="M21.5 9v5"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.7 7.7 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.7 7.7 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.7 7.7 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.7 7.7 0 0 0 2.6-1.5l2.4 1 2-3.4z"/>',
    check: '<path d="M5 12.5 10 17 19 7.5"/>'
  };
  function svg(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function txt(el) { return el.textContent.replace(/\s+/g, ' ').trim(); }

  // nouveau dessin du menu et barre du haut en verre (flèche retour dedans, sans le titre)
  document.documentElement.classList.add('hgg-neuf', 'hgg-verre');

  var CSS =
    // raccourcis de la barre du haut
    '.hgg-nav{display:inline-flex;align-items:center;gap:2px;flex:none;margin-right:8px;padding-right:8px;border-right:1px solid rgba(255,255,255,.18)}' +
    '.topbar .hgg-nav{position:sticky;left:0;z-index:3;background:#0F1B33}' +
    '.hgg-nav a,.hgg-nav button{display:inline-flex;align-items:center;justify-content:center;width:32px;height:30px;padding:0;border:0!important;' +
      'background:none;color:#fff!important;opacity:.85;cursor:pointer;text-decoration:none}' +
    '.hgg-nav a:hover,.hgg-nav button:hover{opacity:1;background:rgba(255,255,255,.16)!important}' +
    '.hgg-nav a.here{opacity:1;box-shadow:inset 0 -2px 0 currentColor}' +
    '.hgg-nav svg,.hgg-drawer svg{width:19px;height:19px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    // barre du haut en « liquid glass » : posée au-dessus de la page, angles à peine arrondis, bord qui accroche la lumière
    'html.hgg-verre{--vb:linear-gradient(165deg,rgba(255,255,255,.66),rgba(255,255,255,.42) 55%,rgba(255,255,255,.56));--vi:#0F1B33;--vl:rgba(15,27,51,.10);--vh:rgba(15,27,51,.07);--vs:rgba(255,255,255,.95);--vr:rgba(255,255,255,1);--vr2:rgba(255,255,255,.85);--vo:0 12px 30px -10px rgba(15,27,51,.3),0 0 0 .5px rgba(15,27,51,.14)}' +
    'html.hgg-verre[data-theme=dark],html.hgg-verre body.gpage{--vb:linear-gradient(165deg,rgba(255,255,255,.12),rgba(255,255,255,.04) 55%,rgba(255,255,255,.09));--vi:#EEF1F8;--vl:rgba(255,255,255,.13);--vh:rgba(255,255,255,.12);--vs:rgba(18,24,42,.95);--vr:rgba(255,255,255,.5);--vr2:rgba(255,255,255,.26);--vo:0 12px 30px -10px rgba(0,0,0,.6)}' +
    'html.hgg-verre .top,html.hgg-verre .topbar{margin:8px max(10px,env(safe-area-inset-right,0px)) 0 max(10px,env(safe-area-inset-left,0px));top:calc(env(safe-area-inset-top,0px) + 8px)!important;--rd:18px;' +
      'background:var(--vb)!important;color:var(--vi)!important;border:1px solid var(--vl)!important;-webkit-backdrop-filter:blur(14px) saturate(190%);backdrop-filter:blur(14px) saturate(190%);box-shadow:inset 1px 1px 0 -.5px var(--vr),inset -1px -1px 0 -.5px var(--vr2),inset 0 0 14px -6px var(--vr2),var(--vo)!important}' +
    // rien ne dépasse dans la marge au-dessus de la barre quand la page défile
    'html.hgg-verre[data-page]:not([data-page=globe]) body::before{content:"";position:fixed;left:0;right:0;top:0;height:calc(env(safe-area-inset-top,0px) + 8px);background:var(--bg,#fff);z-index:40;pointer-events:none}' +
    'html.hgg-verre .top .logo{display:none}' +
    'html.hgg-verre .top .wrap{flex-wrap:nowrap}' +
    'html.hgg-verre .hgg-nav{border-right-color:var(--vl);--rd:0}html.hgg-verre .hgg-nav a,html.hgg-verre .hgg-nav button{--rd:9px}html.hgg-verre .hgg-nav a.here{--rd:0}' +
    'html.hgg-verre .hgg-nav a,html.hgg-verre .hgg-nav button{color:inherit!important}' +
    'html.hgg-verre .hgg-nav a:hover,html.hgg-verre .hgg-nav button:hover,html.hgg-verre .hgg-gear:hover,html.hgg-verre .hgg-gear[aria-expanded=true]{background:var(--vh)!important}' +
    'html.hgg-verre .hgg-gear svg{stroke:var(--vi)}' +
    // boutons des réglages (roue dentée et « Réglages » du menu) : pastilles rondes en verre
    'html.hgg-verre .hgg-gear,html.hgg-verre .hgg-drawer .set{--rd:999px;border-radius:999px!important;background:var(--vb)!important;'+
      '-webkit-backdrop-filter:blur(14px) saturate(190%);backdrop-filter:blur(14px) saturate(190%);box-shadow:inset 1px 1px 0 -.5px var(--vr),inset -1px -1px 0 -.5px var(--vr2),0 0 0 1px var(--vl),0 3px 12px rgba(15,27,51,.14)}' +
    'html.hgg-verre .hgg-gear{height:32px;opacity:1}html.hgg-verre .hgg-drawer .set{padding:8px 16px 8px 12px;margin-left:-6px;opacity:1}' +
    // le verre reste entier ; les deux bouts ne deviennent pleins que lorsque des liens défilent dessous (barre d'une fiche sur petit écran)
    'html.hgg-verre .topbar .hgg-nav,html.hgg-verre .topbar .hgg-set{background:transparent!important;border-color:var(--vl)}' +
    'html.hgg-verre .topbar.hgg-defile-g .hgg-nav,html.hgg-verre .topbar.hgg-defile-d .hgg-set{background:var(--vs)!important}' +
    'html.hgg-verre .topbar.hgg-defile-d .hgg-set{box-shadow:26px 0 0 var(--vs)}' +
    'html.hgg-verre .topbar a:hover{background:var(--vh)}' +
    'html.hgg-verre .hgg-crumb{border-left:0;padding-left:4px;color:var(--vi);overflow:hidden}' +
    'html.hgg-verre .hgg-crumb a{color:var(--vi);overflow:hidden;text-overflow:ellipsis;min-width:0}' +
    'html.hgg-verre .hgg-crumb b{color:var(--vi);flex:none}' +
    '@media(max-width:640px){html.hgg-verre .hgg-crumb{display:inline-flex;gap:5px;flex:1;min-width:0;font-size:12.5px}html.hgg-verre .hgg-crumb b{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}}' +
    '@media(max-width:480px){html.hgg-verre .top,html.hgg-verre .topbar{margin-left:6px;margin-right:6px}}' +
    // petit téléphone : seule la page en cours (le retour est dans la barre), plutôt qu'un titre coupé au milieu
    '@media(max-width:480px){html.hgg-verre .hgg-crumb a,html.hgg-verre .hgg-crumb i{display:none}}' +
    // panneau
    '.hgg-veil{position:fixed;inset:0;z-index:10002;background:rgba(15,27,51,.45);opacity:0;pointer-events:none;transition:opacity .2s}' +
    '.hgg-veil.on{opacity:1;pointer-events:auto}' +
    '.hgg-drawer{position:fixed;top:0;bottom:0;left:0;z-index:10003;width:min(340px,88vw);display:flex;flex-direction:column;background:#FFFFFF;color:#0F1B33;' +
      'box-shadow:6px 0 32px rgba(0,0,0,.22);transform:translateX(-105%);transition:transform .25s ease;font:14px/1.45 Inter,system-ui,sans-serif}' +
    '.hgg-drawer.on{transform:none}' +
    // appli sur l'écran d'accueil : la page monte jusqu'en haut, derrière l'heure et l'encoche ; le menu commence en dessous
    '@media (display-mode:standalone){.hgg-drawer{padding-top:env(safe-area-inset-top,0px)}}' +
    '.hgg-drawer .dh{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:52px;padding:0 10px 0 18px;background:#0F1B33;color:#fff}' +
    '.hgg-drawer .set{display:inline-flex;align-items:center;gap:8px;border:0;background:none;color:#fff;font:600 14px Inter,system-ui,sans-serif;padding:7px 10px 7px 6px;margin-left:-8px;border-radius:8px;cursor:pointer;opacity:.9}' +
    '.hgg-drawer .set:hover,.hgg-drawer .set[aria-expanded=true]{opacity:1;background:rgba(255,255,255,.16)}' +
    '.hgg-drawer .set svg{transition:transform .4s}.hgg-drawer .set[aria-expanded=true] svg{transform:rotate(60deg)}' +
    '.hgg-drawer .sets{flex:none;padding:12px 18px 14px;border-bottom:1px solid #E6EAF1;background:#F1F4F9}' +
    '.hgg-drawer .sets[hidden]{display:none}' +
    '.hgg-drawer .seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;background:#E6EAF1;border-radius:9px;padding:3px}' +
    '.hgg-drawer .seg button{font:600 13px Inter,system-ui,sans-serif;border:0;border-radius:7px;padding:8px 4px;background:none;color:#0F1B33;cursor:pointer}' +
    '.hgg-drawer .seg button[aria-pressed=true]{background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.18)}' +
    '.hgg-drawer .focus{width:100%;text-align:left;font:600 14px Inter,system-ui,sans-serif;border:1.5px solid #CDD5E3;border-radius:9px;padding:9px 10px;background:#fff;color:#0F1B33;cursor:pointer}' +
    '[data-theme=dark] .hgg-drawer .focus{background:#18213A;color:#EEF1F8;border-color:#2C3854}' +
    '[data-theme=dark] .hgg-drawer .sets{background:#141C30;border-color:#232D45}' +
    '[data-theme=dark] .hgg-drawer .seg{background:#1D2740}[data-theme=dark] .hgg-drawer .seg button{color:#EEF1F8}[data-theme=dark] .hgg-drawer .seg button[aria-pressed=true]{background:#2C3854}' +
    // flèche retour
    '.hgg-back{position:relative;margin:10px 0 -6px max(14px,env(safe-area-inset-left,0px));z-index:9997;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:2px;' +
      'background:#0F1B33;color:#fff;opacity:.45;box-shadow:0 4px 14px rgba(0,0,0,.18);transition:opacity .2s,transform .2s}' +
    '.hgg-back:hover,.hgg-back:focus-visible{opacity:1;transform:translateX(-2px)}' +
    '.hgg-back svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}' +
    '[data-theme=dark] .hgg-back{background:#EEF1F8;color:#0A0F1C}' +
    // téléphone dans le navigateur : il a déjà son bouton retour (on la garde dans l'appli installée, qui n'en a pas)
    '@media(max-width:760px) and (display-mode:browser){.hgg-back{display:none!important}}' +
    '@media(min-width:1100px){.hgg-back{position:fixed;left:max(14px,env(safe-area-inset-left,0px));top:64px;margin:0;width:38px;height:38px}}' +
    '.hgg-back.in-slot{position:static!important;margin:0!important;width:34px!important;height:34px!important}' +
    '.hgg-back.in-head{width:30px!important;height:30px!important;margin-right:2px!important}.hgg-back.in-head svg{width:17px;height:17px}' +
    '.hgg-nav .hgg-back{position:static!important;display:inline-flex!important;width:32px;height:30px;margin:0!important;border-radius:0;background:none;box-shadow:none;opacity:.85;transform:none}' +
    '@media print{.hgg-back{display:none!important}}' +
    // bouton « Revenir à … » dans une fiche ouverte depuis une autre page
    '.hgg-return{position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:9998;display:inline-flex;align-items:center;gap:8px;max-width:calc(100vw - 24px);' +
      'padding:10px 16px 10px 12px;border-radius:2px;background:#0F1B33;color:#fff!important;font:600 14px Inter,system-ui,sans-serif;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.28);animation:hggRet .35s ease}' +
    '.hgg-return span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.hgg-return svg{width:18px;height:18px;flex:none;fill:none;stroke:#8fb4ff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.hgg-return:hover{background:#1A2542}' +
    '@keyframes hggRet{from{opacity:0;transform:translateY(12px)}}' +
    '@media(max-width:640px){.hgg-return{bottom:calc(76px + env(safe-area-inset-bottom,0px))}}' +
    '@media print{.hgg-return{display:none!important}}' +
    // fil d'Ariane
    '.hgg-crumb{display:inline-flex;align-items:center;gap:8px;min-width:0;padding-left:12px;border-left:1px solid rgba(255,255,255,.18);font:500 14px Inter,system-ui,sans-serif;white-space:nowrap}' +
    '.hgg-crumb a{color:#fff;opacity:.75;text-decoration:none}.hgg-crumb a:hover{opacity:1;text-decoration:underline}' +
    '.hgg-crumb i{font-style:normal;opacity:.5}.hgg-crumb b{font-weight:600}' +
    '@media(max-width:640px){.hgg-crumb{display:none}}' +
    '.hgg-drawer .x{display:inline-flex;border:0;background:none;color:#fff;cursor:pointer;padding:6px;border-radius:7px;opacity:.85}' +
    '.hgg-drawer .x:hover{opacity:1;background:rgba(255,255,255,.16)}' +
    '.hgg-drawer .db{flex:1;overflow-y:auto;padding:6px 0 calc(24px + env(safe-area-inset-bottom,0px))}' +
    '.hgg-drawer .sec{padding:12px 14px 6px;border-bottom:1px solid #E6EAF1}' +
    '.hgg-drawer .sec:last-child{border-bottom:0}' +
    '.hgg-drawer .lab{margin:0 4px 6px;font-size:12.5px;font-weight:600;color:#7C869B}' +
    '.hgg-drawer a{color:inherit;text-decoration:none}' +
    '.hgg-drawer .pg{display:flex;align-items:center;gap:11px;padding:8px 10px;border-radius:8px;font-weight:600}' +
    '.hgg-drawer .pg.sub{margin-left:18px;padding-block:6px;font-weight:500;font-size:13.5px}' +
    '.hgg-drawer .pg:hover,.hgg-drawer .pt:hover{background:#F1F4F9}' +
    '.hgg-drawer .here{background:#EEF2F8;font-weight:700}' +
    // plan de la fiche ouverte
    '.hgg-drawer .pt{display:block;padding:5px 10px;border-radius:7px;font-size:13.5px;color:#24304A}' +
    '.hgg-drawer .pt.band{margin-top:6px;font-weight:700;color:#fff;border-radius:6px;padding:6px 10px}' +
    '.hgg-drawer .pt.band:hover{filter:brightness(1.1)}' +
    '.hgg-drawer .pt.idx{font-weight:600}' +
    // nuit
    '[data-theme=dark] .hgg-drawer{background:#0A0F1C;color:#EEF1F8}' +
    '[data-theme=dark] .hgg-drawer .sec{border-color:#232D45}' +
    '[data-theme=dark] .hgg-drawer .lab{color:#7C869B}' +
    
    '[data-theme=dark] .hgg-drawer .pt{color:#CDD5E3}' +
    '[data-theme=dark] .hgg-drawer .pt.band{color:#fff}' +
    '[data-theme=dark] .hgg-drawer .pg:hover,[data-theme=dark] .hgg-drawer .pt:hover,[data-theme=dark] .hgg-drawer .here{background:#18213A}' +
    '[data-theme=dark] .hgg-drawer .here{background:#1A2440}' +
    // mention discrète en bas à droite de toutes les pages
    '.hgg-credit{position:fixed;right:10px;bottom:3px;z-index:9998;font:500 11px/1.2 Inter,system-ui,sans-serif;color:currentColor;opacity:.35;pointer-events:none;' +
      'padding-bottom:env(safe-area-inset-bottom,0px)}' +
    '@media (max-width:860px){.hgg-credit{position:static;display:block;text-align:center;padding:22px 16px calc(18px + env(safe-area-inset-bottom,0px));opacity:.45}}' +
    '@media print{.hgg-nav,.hgg-drawer,.hgg-veil,.hgg-credit{display:none!important}}' +
    '@media (prefers-reduced-motion:reduce){.hgg-drawer,.hgg-veil{transition:none}}' +
    // nouveau menu (aperçu, compte administrateur) : un panneau de verre détaché du bord, une seule encre, grands titres
    'html.hgg-neuf{--mi:#0f1b33;--ms:#6b7385;--ml:rgba(15,27,51,.09);--mh:rgba(15,27,51,.055);--mf:rgba(255,255,255,.9)}' +
    'html.hgg-neuf[data-theme=dark]{--mi:#eef1f8;--ms:#97a0b6;--ml:rgba(255,255,255,.1);--mh:rgba(255,255,255,.07);--mf:rgba(15,21,36,.9)}' +
    '.hgg-neuf .hgg-veil{background:rgba(10,20,45,.28);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}' +
    'html.hgg-neuf .hgg-drawer{top:0;bottom:0;left:0;width:min(360px,calc(100vw - 40px));overflow:hidden;background:var(--mf);color:var(--mi);' +
      '-webkit-backdrop-filter:blur(28px) saturate(1.4);backdrop-filter:blur(28px) saturate(1.4);box-shadow:1px 0 0 var(--ml);transform:translateX(calc(-100% - 2px));transition:transform .32s cubic-bezier(.2,.8,.2,1)}' +
    'html.hgg-neuf .hgg-drawer.on{transform:none;box-shadow:24px 0 60px rgba(10,20,45,.22),1px 0 0 var(--ml)}' +
    'html.hgg-neuf .hgg-drawer .dh{min-height:64px;padding:0 14px 0 24px;background:none!important;color:var(--mi);border-bottom:1px solid var(--ml)}' +
    'html.hgg-neuf .hgg-drawer .set,html.hgg-neuf .hgg-drawer .x{color:var(--mi)}' +
    'html.hgg-neuf .hgg-drawer .set:hover,html.hgg-neuf .hgg-drawer .set[aria-expanded=true],html.hgg-neuf .hgg-drawer .x:hover{background:var(--mh)}' +
    'html.hgg-neuf .hgg-drawer .sets{background:none;border-color:var(--ml);padding:14px 24px 18px}' +
    'html.hgg-neuf .hgg-drawer .seg{background:none;padding:0;column-gap:18px}html.hgg-neuf .hgg-drawer .seg button{color:var(--ms);background:none;border-bottom:2px solid transparent;padding:6px 0}' +
    'html.hgg-neuf .hgg-drawer .seg button[aria-pressed=true]{background:none;color:var(--mi);border-bottom-color:var(--mi);box-shadow:none}' +
    'html.hgg-neuf .hgg-drawer .focus{background:none;color:var(--mi);border:0;border-block:1px solid var(--ml);padding:12px 0}' +
    'html.hgg-neuf .hgg-drawer .db{padding-top:2px;scrollbar-width:thin}' +
    'html.hgg-neuf .hgg-drawer .sec{padding:16px 14px;border-color:var(--ml)}' +
    'html.hgg-neuf .hgg-drawer .lab{margin:0 10px 8px;font:600 12.5px Inter,system-ui,sans-serif;color:var(--ms)}' +
    'html.hgg-neuf .hgg-drawer .pg{gap:14px;padding:9px 12px;font:600 17.5px/1.3 "Source Serif 4",Georgia,serif;transition:background .2s,padding .2s}' +
    'html.hgg-neuf .hgg-drawer .pg svg{width:18px;height:18px;stroke-width:1.4;color:var(--ms)}' +
    'html.hgg-neuf .hgg-drawer .pg.sub{margin-left:32px;padding-block:6px;font:500 14px/1.35 Inter,system-ui,sans-serif}' +
    'html.hgg-neuf .hgg-drawer .pg.sub svg{display:none}' +
    'html.hgg-neuf .hgg-drawer .pg:hover,html.hgg-neuf .hgg-drawer .pt:hover{background:var(--mh);padding-left:16px}' +
    'html.hgg-neuf .hgg-drawer .here{background:var(--mh);box-shadow:none}' +
    'html.hgg-neuf .hgg-drawer .pt{color:var(--mi)}html.hgg-neuf .hgg-drawer .pt.band{color:#fff}' +
    // plus aucune bulle dans le menu (l'accueil ne reçoit pas plat.css)
    '.hgg-drawer,.hgg-drawer *{border-radius:var(--rd,0)!important}.hgg-drawer button{--rd:2px}.hgg-drawer .live i{--rd:50%}' +
    'html.hgg-neuf .hgg-drawer .why{color:var(--ms)}';

  function link(href, cls, inner) {
    var here = isHere(href);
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

  // Ampoule à côté du titre : le texte explicatif de la page n'est plus affiché en gros, il s'ouvre au clic
  function bulbs() {
    [['.lhead > .wrap', ':scope > h1', ':scope > p'], ['.side .hd', 'h1', '.help']].forEach(function (r) {
      var box = document.querySelector(r[0]); if (!box) return;
      var h1 = box.querySelector(r[1]), ps = box.querySelectorAll(r[2]);
      if (!h1 || !ps.length || box.querySelector('.hgg-bulb') || !Array.prototype.some.call(ps, function (p) { return p.textContent.trim(); })) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'hgg-bulb'; b.textContent = '?';
      b.title = 'À quoi sert cette page ?'; b.setAttribute('aria-label', 'À quoi sert cette page ?'); b.setAttribute('aria-expanded', 'false');
      var tip = document.createElement('div');
      tip.className = 'hgg-tip'; tip.hidden = true; tip.setAttribute('role', 'note');
      Array.prototype.forEach.call(ps, function (p) { var c = document.createElement('p'); c.innerHTML = p.innerHTML; tip.appendChild(c); p.hidden = true; p.style.display = 'none'; });
      h1.insertAdjacentElement('afterend', b);
      document.body.appendChild(tip);
      var show = function (on) {
        tip.hidden = !on; b.setAttribute('aria-expanded', on ? 'true' : 'false');
        if (on) { var r2 = b.getBoundingClientRect(); tip.style.top = (r2.bottom + window.scrollY + 8) + 'px'; tip.style.left = Math.max(16, Math.min(r2.left + window.scrollX - 10, document.documentElement.clientWidth - tip.offsetWidth - 16)) + 'px'; }
      };
      b.addEventListener('click', function (e) { e.stopPropagation(); show(tip.hidden); });
      document.addEventListener('click', function (e) { if (!tip.hidden && !tip.contains(e.target)) show(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') show(false); });
      window.addEventListener('resize', function () { if (!tip.hidden) show(true); });
    });
  }

  // Petites ampoules partout : tout élément marqué data-bulb (explication, légende, raccourcis clavier…)
  // est masqué et remplacé par un bouton « ? » qui l'ouvre dans une bulle. data-bulb="Libellé" ajoute un mot à côté de l'ampoule ;
  // data-bulb-at="prev" place l'ampoule à la fin de l'élément précédent (le titre). Marche aussi pour le contenu ajouté plus tard.
  var tipPop = null, tipBtn = null;
  function tipShow(b) {
    if (!tipPop) {
      tipPop = document.createElement('div'); tipPop.className = 'hgg-tip'; tipPop.hidden = true; tipPop.setAttribute('role', 'note');
      document.body.appendChild(tipPop);
      document.addEventListener('click', function (e) { if (!tipPop.hidden && !tipPop.contains(e.target) && !(e.target.closest && e.target.closest('.hgg-tipb'))) tipHide(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tipHide(); });
      window.addEventListener('resize', tipHide);
    }
    if (tipBtn === b && !tipPop.hidden) { tipHide(); return; }
    tipHide(); tipBtn = b;
    var src = b._tip; tipPop.innerHTML = src.tagName === 'P' ? '<p>' + src.innerHTML + '</p>' : '<div class="' + src.className + '">' + src.innerHTML + '</div>';
    tipPop.hidden = false; b.setAttribute('aria-expanded', 'true');
    var r = b.getBoundingClientRect();
    tipPop.style.top = (r.bottom + window.scrollY + 8) + 'px';
    tipPop.style.left = Math.max(16, Math.min(r.left + window.scrollX - 10, document.documentElement.clientWidth - tipPop.offsetWidth - 16)) + 'px';
  }
  function tipHide() { if (tipPop) tipPop.hidden = true; if (tipBtn) tipBtn.setAttribute('aria-expanded', 'false'); tipBtn = null; }
  function tipify(root) {
    if (!root || !root.querySelectorAll) return;
    var els = Array.prototype.slice.call(root.querySelectorAll('[data-bulb]'));
    if (root.matches && root.matches('[data-bulb]')) els.unshift(root);
    els.forEach(function (el) {
      if (el._tipped) return; el._tipped = true;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'hgg-bulb hgg-tipb' + (el.dataset.bulb ? ' lbl' : '');
      b.innerHTML = '?' + (el.dataset.bulb ? '<span>' + el.dataset.bulb + '</span>' : '');
      b.title = el.dataset.bulb || 'Explication'; b.setAttribute('aria-label', el.dataset.bulb || 'Explication'); b.setAttribute('aria-expanded', 'false');
      b._tip = el;
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); tipShow(b); });
      var prev = el.dataset.bulbAt === 'prev' && el.previousElementSibling;
      if (prev) (prev.querySelector('.lt') || prev).appendChild(b); else el.insertAdjacentElement('beforebegin', b);
    });
  }
  window.HGG_TIPS = tipify;

  // Mode exercice : la page appelle HGG_EXO.on(sortie) quand l'exercice démarre, HGG_EXO.off() quand il se termine.
  // Barre du haut, fil d'Ariane, titre et réglages disparaissent ; un petit bouton « Quitter » reste en haut à gauche.
  var exoExit = null, exitBtn = null;
  window.HGG_EXO = {
    on: function (exit) {
      exoExit = exit || null;
      document.documentElement.classList.add('hgg-exo');
      if (!exitBtn && document.body) {
        exitBtn = document.createElement('button');
        exitBtn.type = 'button'; exitBtn.className = 'hgg-exit'; exitBtn.innerHTML = '✕ Quitter';
        exitBtn.title = 'Quitter l\'exercice et retrouver le menu';
        exitBtn.addEventListener('click', function () { var f = exoExit; window.HGG_EXO.off(); if (f) f(); });
        document.body.appendChild(exitBtn);
      }
    },
    off: function () { exoExit = null; document.documentElement.classList.remove('hgg-exo'); },
    active: function () { return document.documentElement.classList.contains('hgg-exo'); },
  };

  // Exercice interrompu (page fermée, téléphone qui coupe l'onglet, rechargement, batterie…) : on garde où on en était, sur cet appareil.
  //   HGG_RUN.set(k, état) à chaque étape ; au lancement, HGG_RUN.get(k) → bandeau « Reprendre / Abandonner » (HGG_RUN.bar + HGG_RUN.hook).
  //   Dans le même onglet (rechargement, onglet rouvert par le téléphone), HGG_RUN.live(k) : on reprend tout seul, sans bandeau.
  //   HGG_RUN.pause(k) quand on quitte exprès (l'état reste, le bandeau le proposera) ; HGG_RUN.del(k) quand c'est fini ou abandonné.
  window.HGG_RUN = {
    get: function (k, ttl) { try { var x = JSON.parse(localStorage.getItem('hgg-run-' + k)); return x && Date.now() - (x.at || 0) < (ttl || 3 * 864e5) ? x : null; } catch (e) { return null; } },
    set: function (k, v) { try { var o = Object.assign({}, v, { at: Date.now() }); localStorage.setItem('hgg-run-' + k, JSON.stringify(o)); sessionStorage.setItem('hgg-live-' + k, '1'); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('hgg-run-' + k); sessionStorage.removeItem('hgg-live-' + k); } catch (e) {} },
    pause: function (k) { try { sessionStorage.removeItem('hgg-live-' + k); } catch (e) {} },
    mark: function (k) { try { sessionStorage.setItem('hgg-live-' + k, '1'); } catch (e) {} },
    live: function (k) { try { return sessionStorage.getItem('hgg-live-' + k) === '1'; } catch (e) { return false; } },
    bar: function (txt) { return '<div class="hgg-resume" role="group" aria-label="Exercice en cours"><span class="hr-t"><i aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 5v14M15 5v14"/></svg></i><span>' + txt + '</span></span><span class="hr-b"><button class="btn primary" type="button" data-run="go">Reprendre</button><button class="btn" type="button" data-run="drop">Abandonner</button></span></div>'; },
    // ask : texte de confirmation avant d'abandonner (si on perdrait quelque chose d'écrit)
    hook: function (root, go, drop, ask) {
      var b = root && root.querySelector('.hgg-resume'); if (!b) return;
      b.querySelector('[data-run="go"]').addEventListener('click', function (e) { e.stopPropagation(); go(); });
      b.querySelector('[data-run="drop"]').addEventListener('click', function (e) { e.stopPropagation(); if (ask && !confirm(ask)) return; drop(); });
    },
  };

  // Lancement d'un exercice, le même partout :
  //   un panneau de choix centré (.hgg-launch) → « Commencer » → tampon « C'est parti ! » → l'exercice (.hgg-work) apparaît,
  //   et ce qui porte data-reveal (le sujet) arrive comme un coup de tampon.
  var calm = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };
  // l'outil courant n'a plus de couleur à lui : tout le site tient en trois couleurs (voir site.css)
  window.HGG_TOOL = function () {};
  // ---------- « Mes erreurs » : un carnet commun à tous les exercices ----------
  // chaque erreur : { q: question, r: bonne réponse, src: exercice, u: lien vers l'article, t: date, due: à revoir à partir de, n: nb d'erreurs }
  (function () {
    var K = 'hgg-erreurs';
    var rd = function () { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
    var wr = function (o) { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} };
    var tomorrow = function () { var d = new Date(); d.setDate(d.getDate() + 1); d.setHours(4, 0, 0, 0); return d.getTime(); };
    // chaque écriture est datée (m) et chaque retrait laisse une trace (hgg-err-del) : sync.js fusionne ainsi
    // le carnet du téléphone et celui de l'ordinateur erreur par erreur, sans en perdre ni en faire revenir
    var gone = function (id) { try { var d = JSON.parse(localStorage.getItem('hgg-err-del')) || {}; d[id] = Date.now(); localStorage.setItem('hgg-err-del', JSON.stringify(d)); } catch (e) {} };
    window.HGG_ERR = {
      all: rd,
      add: function (e) { if (!e || !e.id) return; var o = rd(), old = o[e.id], now = Date.now(); o[e.id] = { q: e.q, r: e.r, src: e.src, u: e.u || '', t: now, m: now, due: tomorrow(), n: (old ? old.n : 0) + 1 }; wr(o); },
      ok: function (id) { var o = rd(); if (o[id]) { delete o[id]; gone(id); wr(o); } },
      again: function (id) { var o = rd(); if (o[id]) { o[id].due = tomorrow(); o[id].n++; o[id].m = Date.now(); wr(o); } },
      put: function (id, v) { var o = rd(); if (v) { v.m = Date.now(); o[id] = v; } else if (o[id]) { delete o[id]; gone(id); } wr(o); },   // remettre une erreur telle qu'elle était (annuler)
      due: function () { var o = rd(), now = Date.now(); return Object.keys(o).filter(function (k) { return o[k].due <= now; }).map(function (k) { var x = o[k]; x.id = k; return x; }); },
    };
  })();
  // ---------- Questions venues de « Mes copies » (My Prépa, l'appli de correction de copies) ----------
  // Lien : <page>?import=<JSON en base64url> ; chaque élément { id, q, r, u } va dans « Mes erreurs », à revoir tout de suite.
  // On attend la première synchronisation du compte (événement hgg-synced, posé par sync.js) pour ne pas écraser
  // le carnet venu d'un autre appareil ; sans module de synchronisation (hors ligne), on range tout de suite.
  // Le lien s'ouvre parfois dans un navigateur où l'élève n'est pas connecté (iPhone : l'appli de l'écran d'accueil a
  // sa propre mémoire) : un encadré propose alors de copier les questions puis de les coller dans l'appli
  // (« Mes erreurs » ▸ « Coller depuis My Prépa », HGG_IMPORT.paste).
  (function () {
    var K = 'hgg-import';
    var installed = function () { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; };
    // valeur base64url d'un lien d'envoi, ou d'un texte collé qui en contient un
    var grab = function (t) {
      t = String(t || '').trim();
      var m = /[?&]import=([\w-]+)/.exec(t);
      if (m) return m[1];
      return /^[\w-]{16,}$/.test(t) ? t : '';
    };
    var decode = function (raw) {
      try { var b = raw.replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; var L = JSON.parse(decodeURIComponent(escape(atob(b)))); return Array.isArray(L) ? L : null; } catch (e) { return null; }
    };
    try {
      var p = new URLSearchParams(location.search), v = p.get('import');
      if (v) {
        sessionStorage.setItem(K, v);
        p.delete('import');
        var qs = p.toString();
        history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
      }
    } catch (e) {}
    var pending = function () { try { return sessionStorage.getItem(K); } catch (e) { return null; } };
    var clean = function (x, n) { return String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); };
    var note = function (n) {
      var d = document.createElement('div');
      d.className = 'hgg-import'; d.setAttribute('role', 'status');
      var here = (window.HGG_HERE || '').split('#')[0] === 'revision.html' && location.hash === '#erreurs';
      d.innerHTML = '<span>✓ ' + n + ' question' + (n > 1 ? 's' : '') + ' de tes copies ' + (n > 1 ? 'sont' : 'est') + ' dans « Mes erreurs » : elle' + (n > 1 ? 's' : '') + ' reviendr' + (n > 1 ? 'ont' : 'a') + ' jusqu\'à ce que tu les saches.</span>' +
        (here ? '' : '<a href="' + (window.HGG_BASE || '') + 'revision.html#erreurs">Les revoir</a>') + '<button type="button" aria-label="Fermer">✕</button>';
      d.querySelector('button').addEventListener('click', function () { d.remove(); });
      document.body.appendChild(d);
      setTimeout(function () { d.remove(); }, 12000);
    };
    var busy = false;
    var run = function () {
      var raw = pending(); if (busy || !raw || !window.HGG_ERR) return;
      busy = true;
      try { sessionStorage.removeItem(K); } catch (e) {}
      var L = decode(raw) || [];
      var n = 0, now = Date.now(), all = window.HGG_ERR.all();
      L.slice(0, 40).forEach(function (x) {
        if (!x || typeof x !== 'object') return;
        var id = 'copie:' + clean(x.id, 80).replace(/^copie:/, '').replace(/[^\w-]/g, ''), q = clean(x.q, 400), r = clean(x.r, 1500), u = clean(x.u, 160);
        if (id === 'copie:' || !q || !r) return;
        if (!/^cours\/[\w-]+\.html(#[\w-]+)?$/.test(u)) u = '';   // seulement un article du site
        var old = all[id];
        window.HGG_ERR.put(id, { q: q, r: r, src: 'Correction de copie', u: u, t: now, due: now, n: old ? old.n : 1 });
        n++;
      });
      busy = false;
      var box = document.querySelector('.hgg-envoi'); if (box) box.remove();
      if (!n) return;
      window.dispatchEvent(new Event('hgg-sync'));   // les pages ouvertes (Mes erreurs, accueil) se mettent à jour
      if (document.body) note(n); else document.addEventListener('DOMContentLoaded', function () { note(n); });
    };
    var ready = function () { return window.HGG_SYNCED || !navigator.onLine || !window.HGG_CLOUD; };
    window.addEventListener('hgg-synced', run);
    // « Coller depuis My Prépa » : lit le presse-papiers (ou le texte donné) et range les questions
    window.HGG_IMPORT = {
      grab: grab,
      count: function (t) { var L = decode(grab(t)); return L ? L.length : 0; },
      paste: function (text) {
        var go = function (t) {
          var raw = grab(t), L = raw && decode(raw);
          if (!L || !L.length) return 0;
          try { sessionStorage.setItem(K, raw); } catch (e) {}
          if (ready()) run();
          return L.length;
        };
        if (text != null) return Promise.resolve(go(text));
        if (!navigator.clipboard || !navigator.clipboard.readText) return Promise.reject(new Error('clip'));
        return navigator.clipboard.readText().then(go);
      },
    };
    if (!pending()) return;
    if (window.HGG_SYNCED) run();
    // hors ligne, ou module de synchronisation absent : on range sans attendre
    var alone = function () { if (!navigator.onLine || !window.HGG_CLOUD) run(); };
    document.addEventListener('DOMContentLoaded', function () { if (!navigator.onLine) run(); });
    setTimeout(alone, 30000);
    // ouvert dans un navigateur où l'élève n'est pas connecté : proposer de passer par l'appli
    var known = false; try { known = localStorage.getItem('hgg-auth') === '1'; } catch (e) {}
    if (known || installed()) return;
    var offer = function () {
      var raw = pending(); if (!raw || document.querySelector('.hgg-envoi')) return;
      try { if (sessionStorage.getItem('hgg-import-ici') === raw || localStorage.getItem('hgg-auth') === '1') return; } catch (e) {}
      var L = decode(raw) || [], n = L.length; if (!n) return;
      var link = new URL((window.HGG_BASE || '') + 'revision.html', location.href).href + '?import=' + raw + '#erreurs';
      var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      var d = document.createElement('div');
      d.className = 'hgg-envoi'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Questions de My Prépa');
      d.innerHTML = '<div class="ec"><p class="ek">Depuis My Prépa</p><h2>' + n + ' question' + (n > 1 ? 's' : '') + ' pour « Mes erreurs »</h2>' +
        '<p>Tu n\'es pas connecté dans ce navigateur. Le plus simple : les mettre dans <b>ton appli L\'HGG</b>, déjà connectée et synchronisée.</p>' +
        '<ol><li>Touche <b>Copier</b> ci-dessous.</li><li>Ouvre l\'appli <b>L\'HGG</b> ' + (ios ? '(icône de ton écran d\'accueil)' : '(dans ton Dock)') + '.</li><li>Va dans <b>Flashcards ▸ Mes erreurs</b> et touche <b>Coller depuis My Prépa</b>.</li></ol>' +
        '<button type="button" class="eb" data-copy>Copier les questions</button><p class="es" aria-live="polite"></p>' +
        '<button type="button" class="el" data-here>Non, me connecter ici pour les ranger</button></div>';
      d.querySelector('[data-copy]').addEventListener('click', function () {
        var b = this, s = d.querySelector('.es');
        var ok = function () { b.textContent = '✓ Copié : ouvre maintenant ton appli L\'HGG'; s.textContent = 'Les questions restent aussi ici tant que tu ne fermes pas cette page.'; };
        var fail = function () { s.innerHTML = 'Copie impossible ici : sélectionne le lien ci-dessous et copie-le.<input readonly value="' + link.replace(/"/g, '') + '">'; var i = s.querySelector('input'); i.focus(); i.select(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok, fail); else fail();
      });
      d.querySelector('[data-here]').addEventListener('click', function () { try { sessionStorage.setItem('hgg-import-ici', raw); } catch (e) {} d.remove(); });
      document.body.appendChild(d);
    };
    if (document.body) offer(); else document.addEventListener('DOMContentLoaded', offer);
  })();
  // ---------- « Reprendre où j'en étais » : la dernière page ouverte (et, dans une fiche, le dernier article lu) ----------
  (function () {
    var K = 'hgg-last', here = window.HGG_HERE || '';
    if (!here || here === 'index.html' || here === 'verification.html') return;
    var save = function (hash) {
      try {
        var L = JSON.parse(localStorage.getItem(K)) || [];
        var h1 = document.querySelector('.lhead h1, h0, .masthead h1, h1');
        var title = (h1 ? h1.textContent : document.title).trim().replace(/\s+/g, ' ').slice(0, 90);
        var sub = window.HGG_SUB && window.HGG_SUB.t ? window.HGG_SUB.t : '';
        var u = here.split('#')[0] + (hash || (here.indexOf('#') > 0 ? '#' + here.split('#')[1] : location.hash) || '');
        var sec = '';
        if (hash) { var el = document.getElementById(hash.slice(1)), tt = el && el.querySelector('.term, h2, h3'); sec = tt ? tt.textContent.trim().slice(0, 70) : ''; }
        L = L.filter(function (x) { return x.u.split('#')[0] !== u.split('#')[0]; });
        L.unshift({ u: u, t: title, s: sec || sub, at: Date.now() });
        localStorage.setItem(K, JSON.stringify(L.slice(0, 4)));
      } catch (e) {}
    };
    // compteur d'utilisation des outils (raccourcis « Tes exercices » de l'accueil)
    try {
      var uk = here.indexOf('cours/') === 0 ? '' : here.split('#')[0] === 'exercices.html' ? 'exercices.html' + (location.hash || '#page-blanche') : here.split('#')[0];
      if (uk) { var U = JSON.parse(localStorage.getItem('hgg-usage')) || {}; U[uk] = { n: ((U[uk] && U[uk].n) || 0) + 1, at: Date.now() }; localStorage.setItem('hgg-usage', JSON.stringify(U)); }
    } catch (e) {}
    document.addEventListener('DOMContentLoaded', function () {
      save();
      if (here.indexOf('cours/') === 0) {   // fiche : on retient l'article en haut de l'écran
        var tm = 0;
        addEventListener('scroll', function () {
          clearTimeout(tm);
          tm = setTimeout(function () {
            var best = null;
            document.querySelectorAll('.entry[id]').forEach(function (e) { var r = e.getBoundingClientRect(); if (r.top < innerHeight * 0.35) best = e; });
            if (best) save('#' + best.id);
          }, 400);
        }, { passive: true });
      }
      window.addEventListener('hgg-sub', function () { save(); });
    });
  })();
  window.HGG_REVEAL = function (el) {
    if (!el || calm()) return;
    el.classList.remove('hgg-stamp'); void el.offsetWidth; el.classList.add('hgg-stamp');
  };
  window.HGG_GO = function (txt) {
    if (calm() || !document.body) return;
    var fx = document.createElement('div');
    fx.className = 'hgg-go-fx'; fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML = '<b>' + (txt || 'C\'est parti !') + '</b>';
    document.body.appendChild(fx);
    setTimeout(function () { fx.remove(); }, 900);
  };
  window.HGG_LAUNCH = function (root, start, txt) {
    var panel = root.querySelector('.hgg-launch');
    var open = function () {
      if (panel) panel.classList.remove('hgg-leaving');
      root.classList.add('is-on');
      if (start) start();
      window.scrollTo(0, 0);
      root.querySelectorAll('[data-reveal]').forEach(function (el) { if (el.offsetParent) window.HGG_REVEAL(el); });
    };
    if (calm() || !panel || !panel.offsetParent) { open(); return; }
    panel.classList.add('hgg-leaving');
    window.HGG_GO(txt);
    setTimeout(open, 260);
  };
  window.HGG_LAUNCH.back = function (root) { root.classList.remove('is-on'); window.scrollTo(0, 0); };
  // tirage au sort façon machine à sous : les titres défilent, ralentissent, puis le vrai sujet tombe
  window.HGG_SHUFFLE = function (el, pool, last, done) {
    if (!el) { if (done) done(); return; }
    if (calm() || !pool || pool.length < 2) { el.textContent = last; if (done) done(); return; }
    var n = 0, N = 12;
    el.classList.add('hgg-spin');
    (function step() {
      if (n++ < N) { el.textContent = pool[Math.floor(Math.random() * pool.length)]; setTimeout(step, 35 + n * n * 2.4); return; }
      el.classList.remove('hgg-spin');
      el.textContent = last;
      window.HGG_REVEAL(el.closest('[data-reveal]') || el);
      if (done) done();
    })();
  };

  // défilements commandés par le site (retour à une position, haut de page au lancement d'un exercice) : immédiats,
  // sinon le défilement doux de la page les anime et la page « rebondit »
  (function () {
    var orig = window.scrollTo.bind(window);
    window.scrollTo = function (a, b) { if (typeof a === 'number') return orig({ left: a, top: b || 0, behavior: 'instant' }); return orig(a); };
  })();

  document.addEventListener('DOMContentLoaded', function () {
    bulbs();
    document.querySelectorAll('.hgg-launch > h2 + p:not([data-bulb])').forEach(function (p) { p.setAttribute('data-bulb', ''); p.setAttribute('data-bulb-at', 'prev'); });
    tipify(document.body);
    new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) tipify(n); }); }); }).observe(document.body, { childList: true, subtree: true });
    if (window.HGG_ICONE) document.querySelectorAll('.hgg-launch[data-ic]').forEach(function (L) { L.insertAdjacentHTML('afterbegin', window.HGG_ICONE(L.dataset.ic, 'lw')); });
    var host = document.querySelector('.topbar') || document.querySelector('.top .wrap');
    var inRev = (NAV.revision || []).some(function (p) { return isHere(p.href); });
    if (!host) return;
    // la barre du haut reste en place pendant les transitions entre pages (seul le contenu glisse)
    var barEl = host.closest('.topbar, .top') || host;
    try { barEl.style.viewTransitionName = 'hgg-bar'; } catch (e) {}
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);

    host.insertAdjacentHTML('afterbegin', '<span class="hgg-nav">' +
      '<button class="hgg-burger" type="button" title="Menu" aria-label="Ouvrir le menu" aria-expanded="false">' + svg('menu') + '</button>' +
      NAV.pages.map(function (p) { return '<a' + (p.href === HERE || (p.href === 'reviser.html' && inRev) ? ' class="here"' : '') + ' href="' + esc(BASE + p.href) + '" title="' + esc(p.t) + '" aria-label="' + esc(p.t) + '">' + svg(p.i) + '</a>'; }).join('') +
      '</span>');
    burger = host.querySelector('.hgg-burger');
    if (host.classList.contains('topbar')) {
      var defile = function () {
        host.classList.toggle('hgg-defile-g', host.scrollLeft > 2);
        host.classList.toggle('hgg-defile-d', host.scrollLeft + host.clientWidth < host.scrollWidth - 2);
      };
      host.addEventListener('scroll', defile, { passive: true });
      window.addEventListener('resize', defile);
      window.addEventListener('load', defile);
      if (document.fonts) document.fonts.ready.then(defile);
      setTimeout(defile, 600);
    }

    // ---------- aller lire une fiche puis revenir exactement où l'on était ----------
    // mémoire du navigateur, valable une heure
    var store = {
      get: function (k) { try { var v = JSON.parse(localStorage.getItem(k)); return v && Date.now() - v.at < 36e5 ? v : null; } catch (e) { return null; } },
      set: function (k, v) { try { if (v == null) localStorage.removeItem(k); else { v.at = Date.now(); localStorage.setItem(k, JSON.stringify(v)); } } catch (e) {} }
    };
    var inFiche = HERE.indexOf('cours/') === 0;
    var pageName = (NAV.pages.concat(NAV.revision || [], NAV.outils || []).filter(function (p) { return isHere(p.href); })[0] || {}).t;
    // liens visibles vers la même adresse (plusieurs éléments peuvent renvoyer au même article)
    var sameLinks = function (href) { return [].filter.call(document.querySelectorAll('a[href]'), function (x) { return x.getAttribute('href') === href && x.offsetParent; }); };
    if (!inFiche) {
      // un clic vers une fiche mémorise la page, le sous-niveau et la position
      document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[href*="cours/"]');
        if (!a || a.target === '_blank' || e.ctrlKey || e.metaKey) return;
        var t = (pageName || document.title.split(' — ')[0]).replace(/ \(.*\)$/, '') + (window.HGG_SUB ? ' · ' + window.HGG_SUB.t : '');
        store.set('hgg-from', { href: HERE + location.hash, y: Math.round(window.scrollY), t: t, a: a.getAttribute('href'), i: sameLinks(a.getAttribute('href')).indexOf(a), off: Math.round(a.getBoundingClientRect().top) });
      }, true);
      // retour depuis une fiche : on revient à la même position
      var rest = store.get('hgg-restore');
      if (rest && rest.page === HERE) {
        store.set('hgg-restore', null);
        // on remet le lien cliqué au même endroit de l'écran (sinon, la même position de défilement)
        var go = function () {
          var links = sameLinks(rest.a), l = links[rest.i] || links[0];
          if (l) window.scrollTo(0, window.scrollY + l.getBoundingClientRect().top - rest.off);
          else window.scrollTo(0, rest.y);
        };
        // plusieurs fois pendant le chargement (polices, images) ; on arrête si l'utilisateur fait défiler lui-même
        var stopped = false, stop = function () { stopped = true; };
        ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, stop, { once: true, passive: true }); });
        var again = function () { if (!stopped) go(); };
        go();
        window.addEventListener('load', function () { [0, 150, 400, 900].forEach(function (t) { setTimeout(again, t); }); });
        // la page change encore de taille (polices, images) : on recale à chaque fois pendant 4 secondes
        if (window.ResizeObserver) {
          var ro = new ResizeObserver(again);
          ro.observe(document.body);
          setTimeout(function () { ro.disconnect(); }, 4000);
        }
      }
    }
    var from = inFiche ? store.get('hgg-from') : null;
    if (from) {
      var ret = document.createElement('a');
      ret.className = 'hgg-return';
      ret.href = BASE + from.href;
      var head = from.t.split(' · ')[0], rest_ = from.t.slice(head.length);
      var TO = { 'Accueil': "à l'accueil", 'Lexique général': 'au lexique', 'Encyclopédie': "à l'encyclopédie", 'Flashcards': 'aux flashcards', 'Exercices': 'aux exercices', 'Cartes mentales': 'aux cartes mentales', 'Outils de révision': 'aux outils de révision' };
      ret.innerHTML = svg('back') + '<span>Revenir ' + esc((TO[head] || 'à ' + head) + rest_) + '</span>';
      ret.addEventListener('click', function () { store.set('hgg-restore', { page: from.href.split('#')[0], y: from.y, a: from.a, i: from.i, off: from.off }); store.set('hgg-from', null); });
      document.body.appendChild(ret);
    }

    // flèche retour : remonte d'un cran dans le fil d'Ariane (outil → Outils de révision ; sinon → accueil)
    if (HERE !== 'index.html') {
      var up = inRev ? { href: 'reviser.html', t: 'Retour aux outils de révision' } : { href: 'index.html', t: "Retour à l'accueil" };
      var back = document.createElement('a');
      back.className = 'hgg-back';
      back.href = from ? BASE + from.href : BASE + up.href;   // venu d'une autre page (L'essentiel…) : on y retourne
      back.title = up.t;
      back.setAttribute('aria-label', up.t);
      back.innerHTML = svg('back');
      // dans un sous-niveau, la flèche y remonte d'abord (ex. chapitre → tous les chapitres)
      back.addEventListener('click', function (e) {
        try { sessionStorage.setItem('hgg-vt', 'back'); } catch (x) {}   // transition « retour » (glisse vers la droite)
        if (from) { store.set('hgg-restore', { page: from.href.split('#')[0], y: from.y, a: from.a, i: from.i, off: from.off }); store.set('hgg-from', null); return; }
        if (window.HGG_SUB) { e.preventDefault(); window.HGG_SUB.back(); }
      });
      var nav = document.documentElement.classList.contains('hgg-verre') && host.querySelector('.hgg-nav');
      var slot = document.querySelector('.hgg-back-slot');   // une page peut lui réserver une place (carte mentale : rien en dessous)
      var headRow = document.querySelector('.lhead > .wrap');   // page avec un titre : la flèche se range devant le titre (elle ne flotte plus par-dessus le contenu)
      if (nav) nav.insertBefore(back, nav.firstChild);   // barre en verre : la flèche est dans la barre
      else if (slot) { back.classList.add('in-slot'); slot.appendChild(back); }
      else if (headRow && headRow.querySelector(':scope > h1')) { back.classList.add('in-slot', 'in-head'); headRow.insertBefore(back, headRow.firstChild); }
      else barEl.insertAdjacentElement('afterend', back);   // petit écran : dans la page, juste sous la barre ; grand écran : flottante
      // flottante : collée sous la barre ; bornée pour ne pas sautiller quand la page rebondit (iPhone) ou quand la barre défile
      var placeBack = function () { back.style.top = getComputedStyle(back).position === 'fixed' ? Math.min(Math.max(0, barEl.getBoundingClientRect().bottom), barEl.offsetHeight) + 12 + 'px' : ''; };
      placeBack();
      window.addEventListener('resize', placeBack);
      window.addEventListener('load', placeBack);
      window.addEventListener('scroll', placeBack, { passive: true });
    }

    // fil d'Ariane : où suis-je ? (Outils de révision › Flashcards)
    var logo = host.querySelector('.logo');
    if (logo && !logo.querySelector('.hgg-mark')) logo.insertAdjacentHTML('afterbegin', '<img class="hgg-mark lg-d" src="' + BASE + 'assets/logo.svg" alt="" width="26" height="26"><img class="hgg-mark lg-l" src="' + BASE + 'assets/logo-inverse.svg" alt="" width="26" height="26">');
    if (logo) {
      var trail = [], rev = NAV.pages.filter(function (p) { return p.href === 'reviser.html'; })[0];
      var mine = NAV.pages.concat(NAV.revision || [], NAV.outils || []).filter(function (p) { return isHere(p.href); })[0];
      if (inRev && rev) trail.push('<a href="' + esc(BASE + rev.href) + '">' + esc(rev.t) + '</a>');
      if (mine && HERE !== 'index.html') trail.push('<b>' + esc(mine.t.replace(/ \(.*\)$/, '')) + '</b>');
      if (trail.length) {
        logo.insertAdjacentHTML('afterend', '<span class="hgg-crumb">' + trail.join('<i>›</i>') + '</span>');
        // sous-niveau (chapitre de L'essentiel, paquet de flashcards…) : ajouté au bout du fil
        var crumb = host.querySelector('.hgg-crumb'), base = crumb.innerHTML;
        var subCrumb = function () {
          var sub = window.HGG_SUB;
          crumb.innerHTML = sub ? base.replace(/<b>(.*)<\/b>$/, '<a href="#" data-sub>$1</a>') + '<i>›</i><b>' + esc(sub.t) + '</b>' : base;
        };
        crumb.addEventListener('click', function (e) { if (e.target.closest('[data-sub]') && window.HGG_SUB) { e.preventDefault(); window.HGG_SUB.back(); } });
        window.addEventListener('hgg-sub', subCrumb);
        subCrumb();
      }
    }

    var html = '<div class="dh"><button class="set" type="button" aria-expanded="false">' + svg('gear') + 'Réglages</button><button class="x" type="button" aria-label="Fermer le menu">' + svg('close') + '</button></div>' +
      '<div class="sets" hidden><p class="lab">Apparence</p><div class="seg"><button type="button" data-t="light">Jour</button><button type="button" data-t="dark">Nuit</button><button type="button" data-t="auto">Auto</button></div>' +
      (window.HGG_THEME ? window.HGG_THEME.extraHtml() : '') + '<p class="lab" style="margin-top:12px">Travail</p><button type="button" class="focus">Mode concentration</button></div>' +
      '<div class="db">';
    html += plan();
    html += '<div class="sec">' + NAV.pages.map(function (p) { return link(p.href, 'pg', svg(p.i) + esc(p.t)); }).join('') +
      (NAV.revision || []).map(function (p) { return link(p.href, 'pg sub', svg(p.i) + esc(p.t)); }).join('') + '</div>';
    html += '<div class="sec">' + NAV.outils.map(function (p) { return link(p.href, 'pg', svg(p.i) + esc(p.t)); }).join('') + '</div></div>';

    veil = document.createElement('div');
    veil.className = 'hgg-veil';
    drawer = document.createElement('aside');
    drawer.className = 'hgg-drawer';
    drawer.setAttribute('aria-label', 'Menu du site');
    drawer.innerHTML = html;
    document.body.appendChild(veil);
    document.body.appendChild(drawer);
    document.body.insertAdjacentHTML('beforeend', '<div class="hgg-credit" aria-hidden="true">site conçu par Matéo · credit : nathank le boss je l\'aime</div>');

    burger.addEventListener('click', function (e) { e.stopPropagation(); open(); });
    veil.addEventListener('click', close);
    drawer.querySelector('.x').addEventListener('click', close);
    // réglages dans le menu (mêmes que la roue crantée)
    var sets = drawer.querySelector('.sets'), setBtn = drawer.querySelector('.set');
    function markTheme() { var t = window.HGG_THEME ? window.HGG_THEME.get() : 'light'; sets.querySelectorAll('[data-t]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.t === t); }); if (window.HGG_THEME) window.HGG_THEME.markExtra(sets); }
    setBtn.addEventListener('click', function () { sets.hidden = !sets.hidden; setBtn.setAttribute('aria-expanded', !sets.hidden); markTheme(); });
    sets.addEventListener('click', function (e) { if (window.HGG_THEME && window.HGG_THEME.onExtra(e, sets)) return; if (e.target.closest('.focus')) { close(); if (window.HGG_FOCUS) window.HGG_FOCUS.toggle(); return; } var b = e.target.closest('[data-t]'); if (b && window.HGG_THEME) { window.HGG_THEME.set(b.dataset.t); markTheme(); } });
    window.addEventListener('hgg-sync', markTheme);
    drawer.addEventListener('click', function (e) { if (e.target.closest('a[href^="#"]')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    // « Installer l'appli » : proposé dans le menu quand le navigateur le permet
    var inst = document.createElement('button'); inst.type = 'button'; inst.className = 'focus hgg-inst';
    var IS_MAC = /Macintosh/.test(navigator.userAgent) && !('ontouchend' in document);
    inst.hidden = window.HGG_APP.installed() || !(window.__hggInstall || IS_MAC);
    inst.textContent = IS_MAC ? "Installer sur ce Mac (marche hors ligne)" : "Installer l'appli sur cet appareil";
    sets.appendChild(inst);
    // état du hors ligne : tout le site est-il déjà téléchargé ?
    var offl = document.createElement('p'); offl.className = 'hgg-offst'; sets.appendChild(offl);
    function drawOff(st) {
      offl.textContent = (window.HGG_APP.installed() ? '✓ Appli installée sur cet appareil\n' : '') +
        (!st ? '' : st.done >= st.total ? '✓ Tout le site est disponible hors ligne' : 'Préparation du hors ligne… ' + Math.round(st.done / st.total * 100) + ' % (garde le site ouvert)');
    }
    window.HGG_APP.offline().then(drawOff); window.addEventListener('hgg-offline', function (e) { drawOff(e.detail); });
    window.addEventListener('hgg-installable', function () { inst.hidden = window.HGG_APP.installed(); });
    inst.addEventListener('click', function (e) { e.stopPropagation(); close(); window.HGG_APP.install(); });
  });

  // ---------- appli hors ligne (service worker) + rappel quotidien ----------
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__hggInstall = e; window.dispatchEvent(new Event('hgg-installable')); });
  var SW_OK = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1');
  if (SW_OK) window.addEventListener('load', function () { navigator.serviceWorker.register(BASE + 'sw.js').catch(function () {}); });
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  // le service worker ne lit pas le localStorage : on lui recopie le réglage du rappel (et « vu aujourd'hui »)
  function rappelMeta() {
    if (!SW_OK || !window.caches) return Promise.resolve();
    var r = {}; try { r = JSON.parse(localStorage.getItem('hgg-rappel') || '{}'); } catch (e) {}
    r.seen = today();
    // message du rappel : « 23 cartes à revoir aujourd'hui » (compté maintenant, pour le jour du rappel)
    try {
      var S = JSON.parse(localStorage.getItem('hgg-srs') || '{}') || {}, lim = new Date(); lim.setDate(lim.getDate() + 1); lim.setHours(4, 0, 0, 0);
      var n = 0; for (var id in S) { var v = S[id]; if (v && v.s && v.s !== 'new' && v.due <= lim.getTime()) n++; }
      var E = JSON.parse(localStorage.getItem('hgg-erreurs') || '{}') || {}, ne = Object.keys(E).length;
      r.msg = n || ne ? (n ? n + ' carte' + (n > 1 ? 's' : '') + ' à revoir aujourd\'hui' : '') + (n && ne ? ' et ' : '') + (ne ? ne + ' erreur' + (ne > 1 ? 's' : '') + ' à retravailler' : '') + '.' : "C'est l'heure de réviser : quelques nouvelles cartes t'attendent.";
      r.msg = r.msg.charAt(0).toUpperCase() + r.msg.slice(1);
    } catch (e) {}
    window.__hggRapMsg = r.msg;
    return caches.open('hgg-meta').then(function (c) { return c.match('/__hgg-rappel').then(function (m) { return m ? m.json() : {}; }).then(function (old) { r.told = old.told; return c.put('/__hgg-rappel', new Response(JSON.stringify(r))); }); }).catch(function () {});
  }
  rappelMeta();
  window.HGG_RAPPEL = {
    get: function () { try { return JSON.parse(localStorage.getItem('hgg-rappel') || '{}'); } catch (e) { return {}; } },
    supported: function () { return 'Notification' in window; },
    background: function () { return SW_OK && 'periodicSync' in (window.ServiceWorkerRegistration ? ServiceWorkerRegistration.prototype : {}); },
    set: function (on, h) {
      var cur = window.HGG_RAPPEL.get(); cur.on = !!on; if (h) cur.h = h;
      try { localStorage.setItem('hgg-rappel', JSON.stringify(cur)); } catch (e) {}
      rappelMeta();
      if (!on) return Promise.resolve('off');
      if (!('Notification' in window)) return Promise.resolve('unsupported');
      return Notification.requestPermission().then(function (perm) {
        if (perm !== 'granted') return perm;
        if (!SW_OK) return 'granted';
        return navigator.serviceWorker.ready.then(function (reg) {
          if (!reg.periodicSync) return 'granted';
          return navigator.permissions.query({ name: 'periodic-background-sync' }).then(function (st) {
            if (st.state !== 'granted') return 'granted';
            return reg.periodicSync.register('hgg-rappel', { minInterval: 3 * 3600 * 1000 }).then(function () { return 'background'; });
          }).catch(function () { return 'granted'; });
        });
      });
    },
  };
  // site ouvert à l'heure du rappel : petite notification si rien n'a encore été révisé aujourd'hui
  (function () {
    var r = window.HGG_RAPPEL.get(); if (!r.on || !r.h || !('Notification' in window) || Notification.permission !== 'granted') return;
    var p = r.h.split(':'), at = new Date(); at.setHours(+p[0], +p[1] || 0, 0, 0);
    var ms = at - new Date(); if (ms < 0 || ms > 12 * 3600 * 1000) return;
    setTimeout(function () {
      var log = {}; try { log = JSON.parse(localStorage.getItem('hgg-srs-log') || '{}'); } catch (e) {}
      var d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1); var k = d.toISOString().slice(0, 10); if (log[k] && log[k].n) return;
      try { new Notification("L'HGG en un peu plus de 2 min", { body: (window.__hggRapMsg || "C'est l'heure de réviser : tes flashcards du jour t'attendent."), icon: BASE + 'assets/icone-192.png', tag: 'hgg-rappel' }); } catch (e) {}
    }, ms);
  })();
  // hors ligne : on prévient une fois, discrètement
  // ---------- hors ligne : tout le site reste utilisable ; ce qui demande internet est grisé et bloqué ----------
  var docEl = document.documentElement;
  var online = function () { return navigator.onLine !== false; };
  window.HGG_NET = { on: online };
  function netToast(txt, ms) {
    if (!document.body) return;
    var t = document.querySelector('.hgg-net'); if (!t) { t = document.createElement('div'); t.className = 'hgg-net'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = txt;
    t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, ms || 3500);
  }
  var NEED = 'Il faut une connexion internet pour ça. Tout le reste du site marche hors ligne.';
  function pill() {
    if (!document.body || document.querySelector('.hgg-offpill')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'hgg-offpill';
    b.innerHTML = '<i></i>Hors ligne';
    b.title = 'Pas de connexion : fiches, flashcards, exercices et progression marchent normalement. Connexion au compte, synchronisation, classement, recherche Google et liens vers d\'autres sites reviendront avec internet.';
    b.addEventListener('click', function () { netToast(b.title, 7000); });
    document.body.appendChild(b);
  }
  function setNet(changed) {
    docEl.classList.toggle('hgg-off', !online());
    if (!online()) pill();
    window.dispatchEvent(new Event('hgg-net'));
    if (changed) netToast(online() ? '✓ De nouveau en ligne : synchronisation et classement reprennent' : 'Hors ligne : tout le site reste disponible ; ce qui demande internet est grisé', online() ? 2600 : 4500);
  }
  setNet(false);
  document.addEventListener('DOMContentLoaded', function () { setNet(false); });
  window.addEventListener('offline', function () { setNet(true); });
  window.addEventListener('online', function () { setNet(true); });
  // un lien vers un autre site, ou un bouton marqué data-net : bloqué sans connexion, avec une explication
  document.addEventListener('click', function (e) {
    if (online() || !e.target.closest) return;
    var el = e.target.closest('[data-net], a[href]'); if (!el) return;
    if (el.tagName === 'A' && !el.hasAttribute('data-net') && (!/^https?:/.test(el.href) || el.origin === location.origin)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    netToast(el.getAttribute('data-net') || NEED, 4000);
  }, true);
  var wopen = window.open;
  window.open = function (u) {
    try { if (!online() && u && new URL(u, location.href).origin !== location.origin) { netToast(NEED, 4000); return null; } } catch (e) {}
    return wopen.apply(window, arguments);
  };

  // ---------- installer l'appli (Mac : Safari « Ajouter au Dock », Chrome / Edge « Installer ») ----------
  window.HGG_APP = {
    installed: function () { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; },
    offline: function () {
      if (!window.caches) return Promise.resolve(null);
      return caches.open('hgg-files').then(function (c) { return c.match('/__hgg-ready'); }).then(function (m) { return m ? m.json() : null; })
        .then(function (r) { return r ? { done: r.total, total: r.total } : null; }).catch(function () { return null; });
    },
    install: function () {
      var p = window.__hggInstall;
      if (p) { p.prompt(); p.userChoice.then(function () { window.__hggInstall = null; }); return; }
      var ua = navigator.userAgent, saf = /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua), chr = /Chrome|Edg/.test(ua);
      var v = document.createElement('div'); v.className = 'hgg-instv';
      v.innerHTML = '<div class="hgg-inst-d" role="dialog" aria-modal="true" aria-label="Installer sur ce Mac"><button type="button" class="x" aria-label="Fermer">✕</button>' +
        '<img src="' + BASE + 'assets/icone-192.png" alt=""><h2>Installer L\'HGG sur ce Mac</h2>' +
        '<p>Une fois installée, l\'appli s\'ouvre dans sa propre fenêtre, depuis le Dock ou le bureau, <b>même sans connexion</b> : tout le site est déjà téléchargé.</p>' +
        (saf ? '<ol><li>Dans la barre des menus de Safari : <b>Fichier ▸ Ajouter au Dock…</b></li><li>Clique sur <b>Ajouter</b>. L\'icône apparaît dans le Dock.</li></ol>'
          : chr ? '<ol><li>Clique sur l\'icône <b>⊕ Installer</b> à droite de la barre d\'adresse<br><small>(ou menu ⋮ ▸ <b>Caster, enregistrer et partager ▸ Installer la page en tant qu\'appli</b>)</small></li><li>Confirme avec <b>Installer</b>.</li></ol>'
          : '<p class="w">Ce navigateur ne sait pas installer d\'appli. Ouvre le site dans <b>Safari</b> (macOS Sonoma ou plus récent) ou <b>Google Chrome</b>, puis reviens ici.</p>') +
        '<h3>Et sur le bureau ?</h3><ol><li>Ouvre le <b>Finder</b> ▸ menu <b>Aller ▸ Départ</b> ▸ dossier <b>Applications</b>' + (chr && !saf ? ' ▸ <b>Chrome Apps</b>' : '') + '.</li><li>Fais glisser <b>L\'HGG</b> sur le bureau en maintenant <b>⌥ Option + ⌘ Commande</b> : un raccourci est créé.</li></ol>' +
        '<p class="nb">Ouvre l\'appli au moins une fois avec internet : elle télécharge alors tout le site. Ensuite, elle se met à jour toute seule dès que tu es en ligne.</p></div>';
      function shut() { v.remove(); }
      v.addEventListener('click', function (e) { if (e.target === v || e.target.closest('.x')) shut(); });
      document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { shut(); document.removeEventListener('keydown', k); } });
      document.body.appendChild(v);
    },
  };
  // tant que tout le site n'est pas téléchargé, chaque page ouverte relance la suite (toutes les 20 s, le
  // navigateur arrêtant le service worker au bout d'un moment) ; il reprend là où il en était
  var fillT = null, offDone = false;
  if (SW_OK) {
    navigator.serviceWorker.addEventListener('message', function (e) {
      if (!e.data || e.data.hgg !== 'offline') return;
      offDone = e.data.done >= e.data.total;
      if (offDone && fillT) { clearInterval(fillT); fillT = null; }
      window.dispatchEvent(new CustomEvent('hgg-offline', { detail: e.data }));
    });
    var kick = function () { if (!online() || offDone) return; navigator.serviceWorker.ready.then(function (reg) { if (reg.active) reg.active.postMessage('hgg-fill'); }); };
    window.addEventListener('load', function () {
      window.HGG_APP.offline().then(function (st) {
        if (st) { offDone = true; return; }
        navigator.serviceWorker.ready.then(function (reg) { if (reg.active) reg.active.postMessage('hgg-state'); });
        setTimeout(kick, 1500); fillT = setInterval(kick, 20000);
      });
    });
    window.addEventListener('online', function () { setTimeout(kick, 1000); });
  }
})();

// ---------- accès réservé aux comptes : écran de connexion tant qu'on n'est pas connecté ----------
// (la connexion elle-même et la vérification « exclu ou pas » sont faites par sync.js)
(function () {
  var root = document.documentElement, box = null, known = false;
  try { known = localStorage.getItem('hgg-auth') === '1'; } catch (e) {}
  if (!known) root.classList.add('hgg-gate');
  var css = document.createElement('style');
  css.textContent =
    'html.hgg-gate body>*:not(.hgg-gatebox):not(.hgg-envoi){visibility:hidden!important}html.hgg-gate body{overflow:hidden}' +
    '.hgg-gatebox{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:20px;background:var(--bg,#F5F7FB)}' +
    '.hgg-gatebox .gc{width:min(420px,100%);padding:30px 26px 24px;background:var(--card,#fff);border-top:2px solid var(--ink,#0F1B33);text-align:center}' +
    '.hgg-gatebox img{width:72px;height:72px;display:block;margin:0 auto 14px}' +
    '.hgg-gatebox h1{margin:0 0 8px;font:700 24px/1.2 "Source Serif 4",Georgia,serif;color:var(--ink,#0F1B33)}' +
    '.hgg-gatebox p{margin:0 0 18px;font:400 15px/1.5 Inter,system-ui,sans-serif;color:var(--sub,#4A5468)}' +
    '.hgg-gatebox .gb{width:100%;display:flex;align-items:center;justify-content:center;gap:10px;font:600 15.5px Inter,system-ui,sans-serif;padding:13px;border-radius:2px;border:0;cursor:pointer;color:#fff;background:#0f1b33}' +
    '.hgg-gatebox .gb:disabled{opacity:.6;cursor:default}' +
    '.hgg-gatebox .gb svg{width:18px;height:18px;background:#fff;border-radius:50%;padding:2px}' +
    '.hgg-gatebox small{display:block;margin-top:14px;font:400 12.5px/1.45 Inter,system-ui,sans-serif;color:var(--sub,#5A6478)}' +
    '.hgg-gatebox .ge{color:var(--err,#b3372c);font-weight:600}' +
    '.hgg-gatebox .conf{margin-top:10px;font:400 11.5px/1.5 Inter,system-ui,sans-serif;color:var(--sub,#5A6478)}' +
    '.hgg-gatebox .conf summary{cursor:pointer;list-style:none;opacity:.7;text-decoration:underline}.hgg-gatebox .conf summary::-webkit-details-marker{display:none}' +
    '.hgg-gatebox .conf[open] summary{margin-bottom:4px}' +
    '[data-theme=dark] .hgg-gatebox .gb{background:#eef1f8;color:#0a0f1c}';
  document.head.appendChild(css);
  var G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
  function draw(msg) {
    if (!document.body) { document.addEventListener('DOMContentLoaded', function () { draw(msg); }); return; }
    if (!box) { box = document.createElement('div'); box.className = 'hgg-gatebox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Connexion'); document.body.appendChild(box); }
    var banned = msg === 'banni';
    box.innerHTML = '<div class="gc"><img src="' + (window.HGG_BASE || '') + 'assets/icone-192.png" alt=""><h1>' + (banned ? 'Accès retiré' : 'Connecte-toi pour réviser') + '</h1>' +
      '<p>' + (banned ? 'L\'administrateur du site a retiré l\'accès à ce compte.' : 'Le site est réservé aux élèves inscrits. Connecte-toi avec ton compte Google : ta progression te suivra aussi sur tous tes appareils.') + '</p>' +
      '<button type="button" class="gb">' + G + (banned ? 'Utiliser un autre compte' : 'Se connecter avec Google') + '</button>' +
      '<small class="gm">' + (navigator.onLine === false && !banned ? '<span class="ge">Pas de connexion internet. La première connexion en demande une ; ensuite, l\'appli marche aussi hors ligne.</span>' : msg && !banned ? '<span class="ge">' + msg + '</span>' : '') + '</small>' +
      '<details class="conf"><summary>Confidentialité</summary>Ton nom et ta région approximative (estimée d\'après ta connexion) sont visibles seulement par l\'administrateur du site.</details></div>';
    if (navigator.onLine === false && !banned) box.querySelector('.gb').disabled = true;
    window.addEventListener('online', function () { if (box) draw(msg); }, { once: true });
    box.querySelector('.gb').addEventListener('click', function () {
      if (!window.HGG_CLOUD || !window.HGG_CLOUD.login) { box.querySelector('.gm').innerHTML = '<span class="ge">Connexion impossible pour le moment : vérifie ta connexion internet puis recharge la page.</span>'; return; }
      this.disabled = true; var b = this;
      window.HGG_CLOUD.login().then(function () { b.disabled = false; }, function () { b.disabled = false; });
    });
  }
  window.HGG_GATE = {
    open: function () { try { localStorage.setItem('hgg-auth', '1'); } catch (e) {} var ev = document.querySelector('.hgg-envoi'); if (ev) ev.remove(); root.classList.remove('hgg-gate'); if (box) { box.remove(); box = null; } },
    close: function (msg) {
      // hors ligne, un compte déjà connecté sur cet appareil garde l'accès (l'appli marche sans internet)
      if (msg !== 'banni' && navigator.onLine === false && known) return;
      try { localStorage.removeItem('hgg-auth'); } catch (e) {} root.classList.add('hgg-gate'); draw(msg);
    },
  };
  if (!known) draw();
})();
