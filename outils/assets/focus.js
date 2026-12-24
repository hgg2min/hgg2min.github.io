// Mode concentration : masque toute l'interface (barres, menus, boutons), passe en plein écran
// et lance un minuteur Pomodoro (25 min de travail, 5 min de pause). L'état suit l'élève de page en page.
(function () {
  var KEY = 'hgg-focus', WORK = 25 * 60, PAUSE = 5 * 60;
  var root = document.documentElement;
  function get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function set(v) { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) {} }
  // appliqué dès le <head> : pas de flash de l'interface en changeant de page
  if (get()) root.classList.add('hgg-focus');

  var CSS =
    'html.hgg-focus .top,html.hgg-focus .topbar,html.hgg-focus #hgg-prog,html.hgg-focus #hgg-dock,html.hgg-focus .hgg-back,html.hgg-focus .hgg-credit,' +
    'html.hgg-focus .hgg-return,html.hgg-focus .lhead>.wrap>p,html.hgg-focus footer,html.hgg-focus .hgg-drawer,html.hgg-focus .hgg-veil{display:none!important}' +
    'html.hgg-focus body{background:var(--bg,#FFFFFF)}' +
    'html.hgg-focus main,html.hgg-focus .page{max-width:980px;margin-inline:auto}' +
    '.hgg-pomo{position:fixed;right:max(14px,env(safe-area-inset-right,0px));bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:10050;display:none;align-items:center;gap:10px;' +
      'padding:8px 10px 8px 14px;border-radius:999px;background:#0F1B33;color:#fff;font:600 14px Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);opacity:.55;transition:opacity .2s}' +
    '.hgg-pomo:hover,.hgg-pomo.ring{opacity:1}' +
    'html.hgg-focus .hgg-pomo{display:flex}' +
    '.hgg-pomo b{font-variant-numeric:tabular-nums;font-size:16px}' +
    '.hgg-pomo .ph{font-size:13px;font-weight:600;color:#8fb4ff}' +
    '.hgg-pomo.pause .ph{color:#8BD3A8}' +
    '.hgg-pomo button{border:0;border-radius:999px;background:rgba(255,255,255,.14);color:#fff;font:600 12.5px Inter,system-ui,sans-serif;padding:6px 10px;cursor:pointer}' +
    '.hgg-pomo button:hover{background:rgba(255,255,255,.26)}' +
    '.hgg-pomo.ring{animation:hggRing 1s ease 3}' +
    '@keyframes hggRing{50%{transform:scale(1.08)}}' +
    '@media print{.hgg-pomo{display:none!important}}';

  function start() {
    set({ phase: 'work', end: Date.now() + WORK * 1000, n: 0 });
    root.classList.add('hgg-focus');
    try { if (document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {}); } catch (e) {}
    tick();
  }
  function stop() {
    set(null);
    root.classList.remove('hgg-focus');
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
  }
  function beep() {
    try {
      var A = new (window.AudioContext || window.webkitAudioContext)(), o = A.createOscillator(), g = A.createGain();
      o.frequency.value = 660; g.gain.setValueAtTime(0.0001, A.currentTime); g.gain.exponentialRampToValueAtTime(0.15, A.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, A.currentTime + 0.6);
      o.connect(g); g.connect(A.destination); o.start(); o.stop(A.currentTime + 0.65);
    } catch (e) {}
  }
  window.HGG_FOCUS = { on: function () { return !!get(); }, toggle: function () { get() ? stop() : start(); } };

  var pill = null;
  function tick() {
    var s = get();
    if (!pill) return;
    if (!s) { pill.classList.remove('ring'); return; }
    var left = Math.round((s.end - Date.now()) / 1000);
    if (left <= 0) {   // fin d'une phase : on passe à la suivante
      var work = s.phase === 'work';
      s = { phase: work ? 'pause' : 'work', end: Date.now() + (work ? PAUSE : WORK) * 1000, n: s.n + (work ? 1 : 0) };
      set(s); left = work ? PAUSE : WORK;
      beep(); pill.classList.remove('ring'); void pill.offsetWidth; pill.classList.add('ring');
    }
    pill.classList.toggle('pause', s.phase === 'pause');
    pill.querySelector('.ph').textContent = s.phase === 'work' ? 'Concentration' + (s.n ? ' · ' + (s.n + 1) : '') : 'Pause';
    pill.querySelector('b').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  }

  document.addEventListener('DOMContentLoaded', function () {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    pill = document.createElement('div');
    pill.className = 'hgg-pomo';
    pill.setAttribute('role', 'status');
    pill.innerHTML = '<span class="ph"></span><b></b><button type="button" class="skip" title="Passer à la phase suivante" aria-label="Passer à la phase suivante"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 5 9 7-9 7zM18 5v14"/></svg></button><button type="button" class="quit">Quitter</button>';
    document.body.appendChild(pill);
    pill.querySelector('.quit').addEventListener('click', stop);
    pill.querySelector('.skip').addEventListener('click', function () { var s = get(); if (s) { s.end = Date.now(); set(s); tick(); } });
    // Échap ne quitte pas (trop facile à toucher par erreur) ; raccourci : Maj + F
    document.addEventListener('keydown', function (e) {
      if (e.shiftKey && (e.key === 'F' || e.key === 'f') && !e.target.closest('input,textarea,[contenteditable]')) { e.preventDefault(); window.HGG_FOCUS.toggle(); }
    });
    tick();
    setInterval(tick, 1000);
    window.addEventListener('storage', function (e) { if (e.key === KEY) { root.classList.toggle('hgg-focus', !!get()); tick(); } });
  });
})();
