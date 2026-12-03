// Roulette : chaque menu déroulant du site devient un bouton qui ouvre une roulette à faire tourner
// (molette, pavé tactile, doigt ou flèches du clavier). La liste d'origine reste cachée et garde sa valeur,
// donc le code des pages ne change pas : il lit select.value et reçoit l'événement « change » comme avant.
// Pour garder le menu classique : <select data-natif>.
(function () {
  if (window.HGG_ROULETTE) return;
  window.HGG_ROULETTE = true;
  var H = 40, esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // une valeur changée par le code de la page (select.value = …) met aussi le bouton à jour
  var P = HTMLSelectElement.prototype;
  ['value', 'selectedIndex'].forEach(function (k) {
    var d = Object.getOwnPropertyDescriptor(P, k);
    if (!d || !d.set) return;
    Object.defineProperty(P, k, { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { d.set.call(this, v); if (this.__rl) this.__rl.sync(); } });
  });

  var css = document.createElement('style');
  css.textContent =
    '.rl-native{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important;overflow:hidden!important}' +
    '.rl-btn{display:inline-flex;align-items:center;gap:10px;max-width:100%;min-width:0;font:600 14px Inter,system-ui,sans-serif;padding:8px 10px 8px 12px;border:1.5px solid var(--line,#ddd);border-radius:10px;background:var(--card,#fff);color:var(--ink,#1c1c1a);cursor:pointer;text-align:left;transition:border-color .15s,box-shadow .15s}' +
    '.rl-btn:hover{border-color:var(--ink,#1c1c1a)}' +
    '.rl-btn[aria-expanded=true]{border-color:var(--ink,#1c1c1a);box-shadow:0 0 0 3px color-mix(in srgb,var(--ink,#000) 12%,transparent)}' +
    '.rl-btn>span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.rl-btn svg{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;opacity:.65}' +
    '.rl-btn:disabled{opacity:.5;cursor:default}' +
    '.rl-pop{position:fixed;z-index:10000;background:var(--card,#fff);color:var(--ink,#1c1c1a);border:1px solid var(--line,#ddd);border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.28);overflow:hidden;animation:rlIn .16s ease-out}' +
    '@keyframes rlIn{from{opacity:0;transform:translateY(-6px) scale(.98)}}' +
    '.rl-drum{position:relative;height:' + (H * 5) + 'px;overflow-y:auto;scroll-snap-type:y mandatory;overscroll-behavior:contain;scrollbar-width:none;outline:none;perspective:520px}' +
    '.rl-drum::-webkit-scrollbar{display:none}' +
    '.rl-pad{height:' + (H * 2) + 'px}' +
    '.rl-it{height:' + H + 'px;display:flex;align-items:center;justify-content:center;padding:0 18px;scroll-snap-align:center;font:600 15px Inter,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;will-change:transform,opacity;transform-origin:50% 50%}' +
    '.rl-it>b{overflow:hidden;text-overflow:ellipsis;font-weight:inherit}' +
    '.rl-it.g{font:700 11px Inter,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.8px;color:var(--sub,#6b6456);cursor:default;scroll-snap-align:none}' +
    '.rl-it.cur{font-weight:700}' +
    '.rl-it.dis{opacity:.35;cursor:default}' +
    '.rl-band{position:absolute;left:8px;right:8px;top:' + (H * 2) + 'px;height:' + H + 'px;border-radius:10px;background:color-mix(in srgb,var(--ink,#000) 7%,transparent);border:1.5px solid color-mix(in srgb,var(--ink,#000) 22%,transparent);pointer-events:none}' +
    '.rl-fade{position:absolute;left:0;right:0;height:' + (H * 1.6) + 'px;pointer-events:none;z-index:2}' +
    '.rl-fade.t{top:0;background:linear-gradient(var(--card,#fff),transparent)}.rl-fade.b{bottom:0;background:linear-gradient(transparent,var(--card,#fff))}' +
    '.rl-hint{display:flex;justify-content:space-between;gap:10px;padding:7px 12px 9px;font:500 11.5px Inter,system-ui,sans-serif;color:var(--sub,#6b6456);border-top:1px solid var(--line,#ddd)}' +
    '.rl-hint button{border:0;background:var(--ink,#1c1c1a);color:var(--card,#fff);font:700 12.5px Inter,system-ui,sans-serif;padding:5px 12px;border-radius:999px;cursor:pointer}' +
    '@media (prefers-reduced-motion:reduce){.rl-pop{animation:none}}';
  document.head.appendChild(css);

  var CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 9 5-5 5 5M7 15l5 5 5-5"/></svg>';
  var cur = null;   // roulette ouverte

  // ---------- carrousel en ligne (panneaux de lancement) : pas de clic, on fait défiler directement ----------
  var CSS2 = document.createElement('style');
  CSS2.textContent =
    '.rl-car{position:relative;display:flex;align-items:center;gap:4px;min-width:0;border:1.5px solid var(--line,#ddd);border-radius:12px;background:var(--card,#fff);padding:4px}' +
    '.rl-car[hidden]{display:none}' +
    '.rl-track{flex:1;min-width:0;display:flex;align-items:center;gap:6px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;outline:none;padding:3px 0;-webkit-mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent);mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent)}' +
    '.rl-track::-webkit-scrollbar{display:none}' +
    '.rl-track::before,.rl-track::after{content:"";flex:0 0 50%}' +
    '.rl-c{flex:none;max-width:78%;scroll-snap-align:center;padding:9px 14px;border-radius:9px;font:600 15px/1.25 Inter,system-ui,sans-serif;color:var(--ink,#1c1c1a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;opacity:.42;user-select:none;transition:opacity .15s,background-color .15s,color .15s}' +
    '.rl-c small{display:block;font:700 10px Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.7}' +
    '.rl-c:hover{opacity:.7}' +
    '.rl-c.on{opacity:1;background:var(--hgg-grad,var(--c,var(--ink,#1c1c1a)));color:#fff}' +
    '.rl-c.dis{opacity:.2;cursor:default}' +
    '.rl-nav{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:0;background:none;color:var(--sub,#6b6456);cursor:pointer;font:700 20px/1 Inter,system-ui,sans-serif}' +
    '.rl-nav:hover{background:color-mix(in srgb,var(--ink,#000) 8%,transparent);color:var(--ink,#1c1c1a)}' +
    '.rl-car:focus-within{border-color:var(--ink,#1c1c1a)}';
  document.head.appendChild(CSS2);

  function inline(sel) {
    var car = document.createElement('div');
    car.className = 'rl-car';
    car.innerHTML = '<button type="button" class="rl-nav" tabindex="-1" aria-label="Précédent">‹</button><div class="rl-track" role="listbox" tabindex="0"></div><button type="button" class="rl-nav" tabindex="-1" aria-label="Suivant">›</button>';
    var lab = sel.getAttribute('aria-label') || (sel.id && document.querySelector('label[for="' + sel.id + '"]') ? document.querySelector('label[for="' + sel.id + '"]').textContent : '');
    var track = car.querySelector('.rl-track');
    if (lab) track.setAttribute('aria-label', lab.trim());
    sel.classList.add('rl-native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    sel.insertAdjacentElement('afterend', car);
    var chips = [], sig = '', applying = false, settleT = 0, raf = 0, uid = 'rl' + Math.random().toString(36).slice(2, 8);
    track.setAttribute('aria-orientation', 'horizontal');
    function build() {
      var s2 = Array.prototype.map.call(sel.options, function (o) { return o.value + '|' + o.text + '|' + o.disabled; }).join('\n');
      if (s2 === sig) return false;
      sig = s2;
      track.innerHTML = Array.prototype.map.call(sel.options, function (o) {
        var g = o.parentNode.tagName === 'OPTGROUP' ? '<small>' + esc(o.parentNode.label) + '</small>' : '';
        return '<span class="rl-c' + (o.disabled ? ' dis' : '') + '" role="option" id="' + uid + '-' + o.index + '" aria-selected="false"' + (o.disabled ? ' aria-disabled="true"' : '') + ' data-i="' + o.index + '" title="' + esc(o.text) + '">' + g + esc(o.text) + '</span>';
      }).join('');
      chips = Array.prototype.slice.call(track.children);
      return true;
    }
    function centerOf() {
      var r = track.getBoundingClientRect(), mid = r.left + r.width / 2, best = -1, bd = 1e9;
      chips.forEach(function (c, k) { var q = c.getBoundingClientRect(), d = Math.abs(q.left + q.width / 2 - mid); if (d < bd) { bd = d; best = k; } });
      return best;
    }
    function paint() { raf = 0; var k = centerOf(); chips.forEach(function (c, j) { c.classList.toggle('on', j === k); c.setAttribute('aria-selected', j === k ? 'true' : 'false'); }); if (chips[k]) track.setAttribute('aria-activedescendant', chips[k].id); }
    function goTo(k, smooth) {
      var c = chips[k]; if (!c || !track.clientWidth) return;
      track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
      if (!smooth) paint();
    }
    function settle() {
      var k = centerOf(); if (k < 0) return;
      var o = sel.options[+chips[k].dataset.i];
      if (o.disabled) { goTo(k + 1 < chips.length ? k + 1 : k - 1, true); return; }
      if (sel.selectedIndex !== o.index) {
        applying = true; sel.selectedIndex = o.index; applying = false;
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    var sync = function () {
      build();
      car.hidden = sel.hidden;
      if (!applying) goTo(sel.selectedIndex, false);
    };
    track.addEventListener('scroll', function () {
      if (!raf) raf = requestAnimationFrame(paint);
      clearTimeout(settleT); settleT = setTimeout(settle, 140);
    }, { passive: true });
    // la molette verticale fait défiler le carrousel horizontalement
    track.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault(); track.scrollLeft += e.deltaY;
    }, { passive: false });
    track.addEventListener('click', function (e) { var c = e.target.closest('.rl-c'); if (c && !c.classList.contains('dis')) goTo(chips.indexOf(c), true); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); goTo(e.key === 'Home' ? 0 : chips.length - 1, true); return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); goTo(Math.max(0, Math.min(chips.length - 1, centerOf() + (e.key === 'ArrowRight' ? 1 : -1))), true);
    });
    var navs = car.querySelectorAll('.rl-nav');
    navs[0].addEventListener('click', function () { goTo(Math.max(0, centerOf() - 1), true); });
    navs[1].addEventListener('click', function () { goTo(Math.min(chips.length - 1, centerOf() + 1), true); });
    sel.__rl = { sync: sync, btn: car };
    build(); car.hidden = sel.hidden;
    new MutationObserver(sync).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'hidden'] });
    sel.addEventListener('change', function () { if (!applying) goTo(sel.selectedIndex, false); });
    // le panneau peut être caché au chargement : on centre le choix dès qu'il devient visible
    var w0 = 0;
    if (window.ResizeObserver) new ResizeObserver(function () { if (track.clientWidth && track.clientWidth !== w0) { w0 = track.clientWidth; goTo(sel.selectedIndex, false); } }).observe(track);
  }

  function enhance(sel) {
    if (sel.__rl || sel.multiple || sel.hasAttribute('data-natif') || sel.closest('.rl-pop')) return;
    if (sel.closest('.hgg-launch')) { inline(sel); return; }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rl-btn' + (sel.className ? ' ' + sel.className : '');
    btn.style.cssText = sel.style.cssText;
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    var lab = sel.getAttribute('aria-label') || (sel.id && document.querySelector('label[for="' + sel.id + '"]') ? document.querySelector('label[for="' + sel.id + '"]').textContent : '');
    if (lab) btn.setAttribute('aria-label', lab.trim());
    sel.classList.add('rl-native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    sel.insertAdjacentElement('afterend', btn);
    var sync = function () {
      var o = sel.options[sel.selectedIndex];
      btn.innerHTML = '<span>' + esc(o ? o.text : '') + '</span>' + CHEV;
      btn.disabled = sel.disabled; btn.hidden = sel.hidden;
      if (lab) btn.setAttribute('aria-label', lab.trim() + ' : ' + (o ? o.text : ''));
    };
    sel.__rl = { sync: sync, btn: btn };
    sync();
    new MutationObserver(sync).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'hidden'] });
    sel.addEventListener('change', sync);
    btn.addEventListener('click', function () { if (cur && cur.sel === sel) close(); else open(sel, btn); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(sel, btn); }
    });
  }

  function close() {
    if (!cur) return;
    var c = cur; cur = null;
    c.btn.setAttribute('aria-expanded', 'false');
    c.pop.remove();
    removeEventListener('pointerdown', c.out, true); removeEventListener('resize', close); removeEventListener('scroll', c.onPageScroll, true);
  }

  function open(sel, btn) {
    close();
    var items = [];
    Array.prototype.forEach.call(sel.children, function (ch) {
      if (ch.tagName === 'OPTGROUP') {
        items.push({ g: ch.label });
        Array.prototype.forEach.call(ch.children, function (o) { items.push({ o: o, i: o.index }); });
      } else if (ch.tagName === 'OPTION') items.push({ o: ch, i: ch.index });
    });
    if (!items.some(function (x) { return x.o; })) return;
    var pop = document.createElement('div');
    pop.className = 'rl-pop';
    pop.innerHTML = '<div style="position:relative"><div class="rl-band"></div><div class="rl-fade t"></div><div class="rl-fade b"></div>' +
      '<div class="rl-drum" role="listbox" tabindex="0"><div class="rl-pad"></div>' +
      items.map(function (x, k) {
        return x.g != null ? '<div class="rl-it g" data-k="' + k + '">' + esc(x.g) + '</div>'
          : '<div class="rl-it' + (x.o.disabled ? ' dis' : '') + '" role="option" data-k="' + k + '"><b>' + esc(x.o.text) + '</b></div>';
      }).join('') + '<div class="rl-pad"></div></div></div>' +
      '<div class="rl-hint"><span>Fais tourner la roulette</span><button type="button">OK</button></div>';
    document.body.appendChild(pop);
    var drum = pop.querySelector('.rl-drum'), els = drum.querySelectorAll('.rl-it');
    // place : sous le bouton, ou au-dessus s'il n'y a pas la place ; en bas de l'écran sur téléphone
    var r = btn.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight;
    var w = Math.min(Math.max(r.width, 280), 480, vw - 24), ph = H * 5 + 38;
    if (vw < 600) { pop.style.left = '12px'; pop.style.right = '12px'; pop.style.bottom = '12px'; }
    else {
      pop.style.width = w + 'px';
      pop.style.left = Math.max(12, Math.min(r.left, vw - w - 12)) + 'px';
      pop.style.top = (r.bottom + 6 + ph < vh || r.top < ph + 6 ? Math.min(r.bottom + 6, vh - ph - 8) : r.top - ph - 6) + 'px';
    }
    btn.setAttribute('aria-expanded', 'true');

    var raf = 0, settleT = 0, picked = -1;
    var paint = function () {
      raf = 0;
      var mid = drum.scrollTop + H * 2.5;
      for (var k = 0; k < els.length; k++) {
        var c = H * 2 + k * H + H / 2, d = (c - mid) / H;
        if (Math.abs(d) > 4) { if (els[k].style.opacity !== '0') { els[k].style.opacity = '0'; } continue; }
        var a = Math.max(-75, Math.min(75, d * 20));
        els[k].style.transform = 'rotateX(' + (-a).toFixed(1) + 'deg) scale(' + (1 - Math.min(Math.abs(d), 3) * 0.05).toFixed(3) + ')';
        els[k].style.opacity = (1 - Math.min(Math.abs(d), 3) * 0.27).toFixed(2);
      }
    };
    var centerK = function () { return Math.max(0, Math.min(items.length - 1, Math.round(drum.scrollTop / H))); };
    var nearestOpt = function (k, dir) {
      for (var s = 0; s < items.length; s++) {
        var a = k + s * (dir || 1), b = k - s * (dir || 1);
        if (items[a] && items[a].o && !items[a].o.disabled) return a;
        if (items[b] && items[b].o && !items[b].o.disabled) return b;
      }
      return k;
    };
    var apply = function (k) {
      els.forEach ? els.forEach(function (e) { e.classList.remove('cur'); }) : null;
      if (els[k]) els[k].classList.add('cur');
      var it = items[k];
      if (!it || !it.o || it.o.disabled || sel.selectedIndex === it.i) return;
      sel.selectedIndex = it.i;
      sel.dispatchEvent(new Event('input', { bubbles: true }));
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    };
    var settle = function () {
      var k = centerK(), n = nearestOpt(k, drum.scrollTop / H > k ? 1 : -1);
      if (n !== k) { drum.scrollTo({ top: n * H, behavior: 'smooth' }); return; }
      if (n !== picked) { picked = n; apply(n); }
    };
    drum.addEventListener('scroll', function () {
      if (!raf) raf = requestAnimationFrame(paint);
      clearTimeout(settleT); settleT = setTimeout(settle, 130);
    }, { passive: true });
    drum.addEventListener('click', function (e) {
      var el = e.target.closest('.rl-it'); if (!el || el.classList.contains('g') || el.classList.contains('dis')) return;
      var k = +el.dataset.k;
      if (k === centerK()) { picked = k; apply(k); close(); btn.focus(); return; }
      drum.scrollTo({ top: k * H, behavior: 'smooth' });
      picked = k; apply(k);
      setTimeout(function () { if (cur && cur.pop === pop) { close(); btn.focus(); } }, 380);
    });
    drum.addEventListener('keydown', function (e) {
      var k = centerK();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var n = nearestOpt(k + (e.key === 'ArrowDown' ? 1 : -1), e.key === 'ArrowDown' ? 1 : -1); drum.scrollTo({ top: n * H, behavior: 'smooth' }); }
      else if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(); btn.focus(); }
    });
    pop.querySelector('.rl-hint button').addEventListener('click', function () { close(); btn.focus(); });
    var start = items.findIndex(function (x) { return x.o && x.i === sel.selectedIndex; });
    picked = start < 0 ? nearestOpt(0, 1) : start;
    drum.scrollTop = picked * H;
    if (els[picked]) els[picked].classList.add('cur');
    paint();
    drum.focus({ preventScroll: true });
    var out = function (e) { if (!pop.contains(e.target) && !btn.contains(e.target)) close(); };
    var onPageScroll = function (e) { if (!pop.contains(e.target)) close(); };
    cur = { sel: sel, btn: btn, pop: pop, out: out, onPageScroll: onPageScroll };
    addEventListener('pointerdown', out, true); addEventListener('resize', close); addEventListener('scroll', onPageScroll, true);
  }

  function scan(root) { (root.querySelectorAll ? root.querySelectorAll('select') : []).forEach(enhance); if (root.tagName === 'SELECT') enhance(root); }
  var go = function () {
    scan(document);
    new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); }); }); }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
