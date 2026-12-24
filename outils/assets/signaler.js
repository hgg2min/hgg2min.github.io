// « Signaler une erreur » : un petit drapeau ⚑ discret au bout du titre de chaque article des fiches (sur ordinateur,
// il n'apparaît qu'au survol de l'article), et un lien en bas du menu ☰ sur toutes les pages (sur téléphone, il vise
// l'article affiché au milieu de l'écran). Le signalement part dans Firebase (collection « signalements ») ;
// seul l'administrateur le lit, dans le menu ☰ → Compte → « ⚑ Signalements ».
(function () {
  if (window.HGG_SIGNALER) return;
  var FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4.5c4-2 7 2 11 0.2V13c-4 1.8-7-2.2-11-0.2"/></svg>';
  var txt = function (el) { return (el && el.textContent || '').replace(/\s+/g, ' ').trim(); };

  var st = document.createElement('style');
  st.textContent =
    '.hgg-flag{display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;width:24px;height:24px;margin-left:4px;padding:0;border:0;border-radius:50%;background:none;color:#A39C8F;cursor:pointer;opacity:0;transition:opacity .15s,color .15s,background-color .15s}' +
    '.hgg-flag svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}' +
    '.entry:hover>.hgg-flag,.hgg-flag:focus-visible{opacity:.7}.hgg-flag:hover{opacity:1;color:#B3372C;background:rgba(179,55,44,.07)}' +
    '.hgg-flag:focus-visible{outline:2px solid #7C869B;outline-offset:2px}' +
    '@media (hover:none){.hgg-flag{display:none}}' +
    'html.hgg-quiz .hgg-flag{display:none}@media print{.hgg-flag,.hgg-sig,.hgg-sig-veil{display:none!important}}' +
    '.hgg-drawer .hgg-siglink{display:flex;align-items:center;gap:7px;margin:14px 18px 0;padding:0;border:0;background:none;color:#7C869B;font:500 12.5px Inter,system-ui,sans-serif;cursor:pointer}' +
    '.hgg-drawer .hgg-siglink svg{width:14px;height:14px;stroke-width:1.7}.hgg-drawer .hgg-siglink:hover{color:#B3372C}' +
    '.hgg-sig-veil{position:fixed;inset:0;z-index:10010;background:rgba(20,20,19,.32);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.hgg-sig{box-sizing:border-box;width:min(440px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:18px 18px 16px;border-radius:14px;background:#FFFFFF;color:#0F1B33;border:1px solid #E6EAF1;box-shadow:0 18px 48px rgba(0,0,0,.22);font:14.5px/1.5 Inter,system-ui,sans-serif}' +
    '.hgg-sig h2{display:flex;align-items:center;gap:8px;margin:0 0 4px;font:600 19px/1.25 "Source Serif 4",Georgia,serif;color:inherit}' +
    '.hgg-sig h2 svg{width:17px;height:17px;flex:none;fill:none;stroke:#B3372C;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}' +
    '.hgg-sig .lieu{margin:0 0 12px;font-size:13px;color:#5A6478}.hgg-sig .lieu b{color:#0F1B33;font-weight:600}' +
    '.hgg-sig textarea{box-sizing:border-box;display:block;width:100%;min-height:104px;resize:vertical;padding:10px 12px;border:1.5px solid #CDD5E3;border-radius:10px;background:#fff;color:#0F1B33;font:15px/1.45 Inter,system-ui,sans-serif}' +
    '.hgg-sig textarea:focus{outline:none;border-color:#0F1B33}' +
    '.hgg-sig .bas{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:12px}' +
    '.hgg-sig .msg{margin-right:auto;font-size:12.5px;color:#5A6478}.hgg-sig .msg.err{color:#B3372C}' +
    '.hgg-sig button{font:600 14px Inter,system-ui,sans-serif;padding:9px 14px;border-radius:9px;border:1.5px solid #CDD5E3;background:none;color:#0F1B33;cursor:pointer}' +
    '.hgg-sig button.go{background:#0F1B33;border-color:#0F1B33;color:#fff}.hgg-sig button.go:disabled{opacity:.45;cursor:default}' +
    '.hgg-sig .ok{text-align:center;padding:10px 0 4px}.hgg-sig .ok p{margin:6px 0 14px;color:#5A6478}' +
    '[data-theme=dark] .hgg-sig{background:#141C30;color:#EEF1F8;border-color:#232D45}' +
    '[data-theme=dark] .hgg-sig .lieu,[data-theme=dark] .hgg-sig .msg,[data-theme=dark] .hgg-sig .ok p{color:#9EA7BD}[data-theme=dark] .hgg-sig .lieu b{color:#EEF1F8}' +
    '[data-theme=dark] .hgg-sig textarea{background:#18213A;color:#EEF1F8;border-color:#2C3854}[data-theme=dark] .hgg-sig textarea:focus{border-color:#EEF1F8}' +
    '[data-theme=dark] .hgg-sig button{color:#EEF1F8;border-color:#2C3854}[data-theme=dark] .hgg-sig button.go{background:#EEF1F8;border-color:#EEF1F8;color:#0A0F1C}' +
    '[data-theme=dark] .hgg-flag{color:#7C869B}[data-theme=dark] .hgg-flag:hover{color:#F0857A;background:rgba(240,133,122,.1)}';
  document.head.appendChild(st);

  // nom lisible de la page : titre de la fiche ou de l'outil (sans « — Fiches cartes »)
  function pageName() { return (document.title || location.pathname).split(' — ')[0].trim(); }
  // article visé : celui du drapeau, sinon celui qui est au milieu de l'écran (fiches)
  function entryInView() {
    var mid = innerHeight / 2, best = null, d = 1e9;
    document.querySelectorAll('.entry[id]').forEach(function (en) {
      var r = en.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      var x = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
      if (x < d) { d = x; best = en; }
    });
    return best;
  }
  function titleOf(en) { return en ? txt(en.querySelector(':scope > .term')) || en.id : ''; }

  var veil = null, last = null;
  function close() {
    if (!veil) return;
    veil.remove(); veil = null;
    document.removeEventListener('keydown', onKey, true);
    if (last && last.focus) last.focus();
  }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }

  function open(en) {
    close();
    last = document.activeElement;
    var art = titleOf(en), where = '<b>' + esc(pageName()) + '</b>' + (art ? ' · ' + esc(art) : '');
    veil = document.createElement('div');
    veil.className = 'hgg-sig-veil';
    veil.innerHTML = '<div class="hgg-sig" role="dialog" aria-modal="true" aria-labelledby="hgg-sig-t">' +
      '<h2 id="hgg-sig-t">' + FLAG + 'Signaler une erreur</h2><p class="lieu">' + where + '</p>' +
      '<textarea maxlength="1000" placeholder="Qu\'est-ce qui ne va pas ? (date fausse, faute, explication à corriger…)" aria-label="Décris l\'erreur"></textarea>' +
      '<div class="bas"><span class="msg"></span><button type="button" class="no">Annuler</button>' +
      '<button type="button" class="go" disabled data-net="Envoyer un signalement demande une connexion internet.">Envoyer</button></div></div>';
    document.body.appendChild(veil);
    document.addEventListener('keydown', onKey, true);
    var ta = veil.querySelector('textarea'), go = veil.querySelector('.go'), msg = veil.querySelector('.msg');
    ta.addEventListener('input', function () { go.disabled = ta.value.trim().length < 3; });
    veil.addEventListener('click', function (e) { if (e.target === veil || e.target.closest('.no')) close(); });
    go.addEventListener('click', function () {
      var cloud = window.HGG_CLOUD;
      if (!cloud || !cloud.report) { msg.className = 'msg err'; msg.textContent = 'Connecte-toi d\'abord (menu ☰ → Compte).'; return; }
      go.disabled = true; msg.className = 'msg'; msg.textContent = 'Envoi…';
      cloud.report({ page: location.pathname.slice(0, 200), ref: en ? en.id.slice(0, 120) : '', titre: (art ? pageName() + ' · ' + art : pageName()).slice(0, 200), texte: ta.value.trim().slice(0, 1000) })
        .then(function () {
          veil.querySelector('.hgg-sig').innerHTML = '<div class="ok"><h2 id="hgg-sig-t" style="justify-content:center">' + FLAG + 'Merci !</h2><p>Ton signalement est arrivé, il sera corrigé au plus vite.</p><button type="button" class="go">Fermer</button></div>';
          veil.querySelector('.go').addEventListener('click', close);
          veil.querySelector('.go').focus();
        })
        .catch(function (e) {
          go.disabled = false; msg.className = 'msg err';
          msg.textContent = (e && e.message === 'login') ? 'Connecte-toi d\'abord (menu ☰ → Compte).' : 'Envoi impossible, réessaie dans un moment.';
        });
    });
    ta.focus();
  }
  function esc(s) { return String(s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }

  // drapeaux des articles (fiches)
  function flags() {
    document.querySelectorAll('.entry[id]').forEach(function (en) {
      var term = en.querySelector(':scope > .term');
      if (!term || en.querySelector(':scope > .hgg-flag')) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'hgg-flag'; b.innerHTML = FLAG;
      b.title = 'Signaler une erreur dans cet article';
      b.setAttribute('aria-label', 'Signaler une erreur : ' + txt(term));
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(en); });
      en.insertBefore(b, en.querySelector(':scope > .hgg-ex, :scope > .pts, :scope > .sub'));
    });
  }
  // lien en bas du menu ☰ (le menu est construit par nav.js)
  function menu() {
    var db = document.querySelector('.hgg-drawer .db');
    if (!db) { setTimeout(menu, 150); return; }
    if (db.querySelector('.hgg-siglink')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'hgg-siglink';
    b.innerHTML = FLAG + 'Signaler une erreur sur cette page';
    b.addEventListener('click', function () {
      var x = document.querySelector('.hgg-drawer .x');
      var en = entryInView();
      if (x) x.click();
      open(en);
    });
    db.appendChild(b);
  }
  function start() { flags(); menu(); }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start);

  window.HGG_SIGNALER = { open: open };
})();
