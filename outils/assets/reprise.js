// Reprise d'une évaluation : à partir des erreurs d'un quiz ou d'une séance de flashcards,
// rédige un petit cours qui reprend chaque notion ratée, avec le code couleur des fiches.
//
// Algorithme :
//  1. chaque erreur est replacée dans le cours (chapitre → partie → article) grâce à notions.json ;
//  2. on cherche les liens entre erreurs :
//     - plusieurs erreurs sur la même notion,
//     - plusieurs notions de la même partie du cours (on les reprend ensemble, dans l'ordre chronologique si elles sont datées),
//     - une confusion : la réponse choisie est celle d'une autre notion (on met les deux côte à côte),
//     - une même famille de notions (régimes, écoles, notions économiques…) sur plusieurs parties : tableau comparatif ;
//  3. les erreurs sans lien sont reprises à part, avec leur contexte (chapitre, partie) ;
//  4. le texte est rédigé avec des phrases types, puis un résumé « À retenir ».
//
// Entrée : HGG_REPRISE.render(élément, erreurs, { src: 'quiz' | 'flash' })
// Une erreur : { f, a, at, label, q, ans, pick, conf: { n, q, ans }, fam, vf: { said, fake, real, li } }
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const STOP = new Set('avec dans pour par sur sous entre contre vers chez sans selon apres avant pendant depuis leur leurs cette ces son ses une des les aux qui que quoi dont elle elles ils est sont ont fait plus moins tres tout tous toute toutes autre autres meme comme mais donc ainsi alors aussi deux trois etre avoir lors celui celle quest quoi'.split(' '));
  const toks = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 7)));
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const FAM = {
    regime: 'régimes et formes de pouvoir', ri: 'notions de relations internationales', eco: 'notions économiques', ecole: 'écoles de pensée',
    concept: 'concepts géopolitiques', idee: 'idéologies et mouvements', colonial: 'notions de la domination coloniale', crime: 'crimes et justice internationale',
    org: 'organisations internationales', these: 'grandes thèses sur le monde', conflit: 'formes de conflit',
  };
  // couleurs des fiches (clair / sombre) : dates, acteurs, lieux, chiffres, notions
  const CSS = `
.rp{--rp-d:light-dark(#B3372C,#F0857A);--rp-p:light-dark(#1E7A4C,#5CC58F);--rp-l:light-dark(#C23B82,#E683BA);--rp-c:light-dark(#9C7A1E,#E0BE5A);--rp-t:light-dark(#A9E4DC,#1E4E4A);--rp-ok:light-dark(#1E7A4C,#5CC58F);--rp-ko:light-dark(#B3372C,#F0857A);
  text-align:left;margin-top:26px;border-top:1px solid var(--line);padding-top:22px;font:16px/1.6 Inter,system-ui,sans-serif;color:var(--ink)}
.rp h2.rp-h{font:700 clamp(24px,3vw,30px)/1.15 'Source Serif 4',Georgia,serif;margin:0 0 8px}
.rp .rp-lead{color:var(--sub);margin:0 0 14px;max-width:760px}
.rp .rp-plan{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px;padding:0;list-style:none}
.rp .rp-plan li{font:600 13px/1 Inter,sans-serif;padding:7px 11px;border-radius:999px;background:var(--bg2);border:1px solid var(--line)}
.rp .rp-plan li b{color:var(--sub);margin-right:4px}
.rp .rp-ch{margin:26px 0 10px;display:flex;align-items:center;gap:10px;font:700 20px/1.2 'Source Serif 4',Georgia,serif}
.rp .rp-ch .n{flex:none;display:inline-grid;place-items:center;min-width:34px;height:34px;padding:0 8px;border-radius:9px;background:var(--ink);color:var(--bg);font:800 15px/1 Inter,sans-serif}
.rp .rp-part{color:#fff;font:800 16px/1.3 Inter,sans-serif;padding:10px 14px;border-radius:10px;margin:14px 0 8px;background:var(--pc,#555)}
.rp .rp-part small{display:block;font-weight:500;opacity:.9;font-size:13px;margin-top:2px}
.rp .rp-link{margin:6px 0 10px;padding:10px 14px;border-radius:10px;background:var(--bg2);border-left:4px solid var(--pc,var(--line))}
.rp .rp-link b.k{font-weight:700}
.rp .rp-chrono{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px;font-size:14px}
.rp .rp-chrono span{padding:3px 9px;border-radius:7px;background:var(--card);border:1px solid var(--line)}
.rp .rp-chrono i{font-style:normal;color:var(--sub)}
.rp .rp-art{border:1px solid var(--line);border-left:5px solid var(--pc,var(--line));border-radius:12px;background:var(--card);padding:14px 16px;margin:10px 0}
.rp .rp-term{display:inline-block;font-weight:700;border-radius:5px;padding:1px 9px;background:var(--rp-t);font-size:17px;margin-bottom:8px}
.rp .rp-ctx{display:block;font:600 12px/1.4 Inter,sans-serif;color:var(--sub);text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px}
.rp .rp-err{margin:8px 0;padding:0 0 0 12px;border-left:2px solid var(--line)}
.rp .rp-q{margin:0 0 4px;font-weight:600}
.rp .rp-q .ty{font:700 11px/1 Inter,sans-serif;text-transform:uppercase;letter-spacing:.05em;padding:3px 7px;border-radius:6px;background:var(--bg2);color:var(--sub);margin-right:6px;vertical-align:2px}
.rp .rp-ko{margin:2px 0;color:var(--rp-ko)}
.rp .rp-ko s{text-decoration-thickness:1px}
.rp .rp-ok{margin:2px 0;color:var(--rp-ok);font-weight:600}
.rp .rp-conf{margin:8px 0 2px;padding:9px 12px;border-radius:9px;background:color-mix(in srgb,var(--rp-c) 12%,transparent);border:1px solid color-mix(in srgb,var(--rp-c) 40%,transparent)}
.rp .rp-keep{margin:10px 0 0}
.rp .rp-keep p{margin:0 0 4px;font:700 13px/1.3 Inter,sans-serif;color:var(--sub);text-transform:uppercase;letter-spacing:.04em}
.rp .rp-keep ul{margin:0;padding-left:19px}
.rp .rp-keep li{margin:3px 0}
.rp .rp-keep li.hit{font-weight:600}
.rp .rp-go{display:inline-block;margin-top:8px;font-weight:600;font-size:14px;color:var(--ink)}
.rp .d{font-weight:700;color:var(--rp-d)}.rp .p{font-weight:600;color:var(--rp-p)}.rp .l{font-weight:600;color:var(--rp-l)}.rp .c{font-weight:700;color:var(--rp-c)}.rp .t{font-weight:700;border-radius:4px;padding:0 5px;background:var(--rp-t)}
.rp .rp-vs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0}
.rp .rp-vs > div{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--card)}
.rp .rp-vs h4{margin:0 0 4px;font:700 15px/1.3 Inter,sans-serif}
.rp .rp-vs .ok{border-color:color-mix(in srgb,var(--rp-ok) 55%,transparent)}.rp .rp-vs .ok h4{color:var(--rp-ok)}
.rp .rp-vs .ko{border-color:color-mix(in srgb,var(--rp-ko) 45%,transparent)}.rp .rp-vs .ko h4{color:var(--rp-ko)}
.rp .rp-vs p{margin:0;font-size:14.5px}
.rp table.rp-tab{width:100%;border-collapse:collapse;margin:8px 0;font-size:14.5px}
.rp .rp-tab td,.rp .rp-tab th{border-bottom:1px solid var(--line);padding:7px 8px;text-align:left;vertical-align:top}
.rp .rp-tab th{font:700 12px/1.3 Inter,sans-serif;color:var(--sub);text-transform:uppercase;letter-spacing:.04em}
.rp .rp-sum{margin:24px 0 0;padding:14px 16px;border-radius:12px;background:var(--bg2)}
.rp .rp-sum h3{margin:0 0 6px;font:700 18px/1.2 'Source Serif 4',Georgia,serif}
.rp .rp-sum ol{margin:0;padding-left:22px}.rp .rp-sum li{margin:3px 0}
.rp .rp-leg{display:flex;flex-wrap:wrap;gap:10px 14px;margin:14px 0 0;font-size:13px;color:var(--sub)}
.rp .rp-wait{color:var(--sub)}
@media (max-width:620px){.rp .rp-vs{grid-template-columns:1fr}.rp .rp-art{padding:12px 13px}}`;
  function style() {
    if (document.getElementById('rp-css')) return;
    const s = document.createElement('style'); s.id = 'rp-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  let DATA = null;
  async function data() {
    if (DATA) return DATA;
    try { const r = await fetch((window.HGG_BASE || '') + 'notions.json'); DATA = await r.json(); } catch (e) { DATA = {}; }
    return DATA;
  }
  // une puce du cours, avec le code couleur : ⟦d|1945⟧ → date en rouge, etc.
  const bullet = (li) => esc(li).replace(/⟦(\w)\|([^⟧]*)⟧/g, (_, k, v) => `<span class="${'dplct'.includes(k) ? k : 't'}">${v}</span>`);
  const plain = (li) => String(li).replace(/⟦\w\|([^⟧]*)⟧/g, '$1');
  const year = (t) => { const m = String(t).match(/\b(1[5-9]\d\d|20\d\d)\b/); return m ? +m[1] : null; };
  const clean = (t) => String(t).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1]);
  // « Qu'est-ce que le fascisme ? » → « le fascisme »
  const notion = (q, fb) => {
    const m = String(q || '').match(/^(?:Qu['’]est-ce (?:que|qu['’])\s*|Que (?:désigne|veut dire|signifie|sont|proposent|pose|prévoit)\s+|Qui sont\s+|À quoi sert\s+|Pourquoi parle-t-on de\s+)(.+?)\s*\?\s*$/i);
    const n = m ? m[1].replace(/\s*\([^)]*\)\s*$/, '') : '';
    return /^(?:le|la|les|l['’]|un|une|des|du)\b/i.test(n) ? n : clean(fb || q);
  };
  const plural = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;
  // « de » + notion : du, des, d'un, de la…
  const de = (x) => { x = String(x); return /^le\s/i.test(x) ? 'du ' + x.slice(3) : /^les\s/i.test(x) ? 'des ' + x.slice(4) : /^[aeiouyéèêàâîôûh]/i.test(x) ? "d'" + x : 'de ' + x; };
  let CUR = {};
  // une confusion « proche » : même famille de notions, ou même chapitre
  const close = (it) => !!(it.conf && ((it.fam && it.conf.fam === it.fam) || it.conf.f === it.f));

  function errHtml(it) {
    let h = `<div class="rp-err"><p class="rp-q"><span class="ty">${esc(it.label || 'Question')}</span>${esc(it.q)}</p>`;
    if (it.vf) {
      const v = it.vf;
      if (v.fake) h += `<p class="rp-ko">✗ Tu as dit « ${esc(v.said)} » : la phrase était fausse.</p><p class="rp-ok">✓ Il fallait lire <b>${esc(v.real)}</b>, et non ${esc(v.fake)}.</p>`;
      else h += `<p class="rp-ko">✗ Tu as dit « ${esc(v.said)} » : la phrase était juste.</p><p class="rp-ok">✓ ${bullet(v.li)}</p>`;
    } else if (it.pick) {
      const C2 = it.conf && CUR[it.conf.f], A2 = C2 && C2.arts[it.conf.a];
      const cn = it.conf && (it.conf.n || notion(it.conf.q, A2 ? A2.t : ''));
      if (cn && close(it)) {
        // vraie confusion (notions de la même famille ou du même chapitre) → les deux côte à côte
        const where = it.conf.f !== it.f && C2 ? ` (chapitre ${C2.n} · ${esc(C2.t)})` : '';
        h += `<p class="rp-ko">✗ Tu as choisi la définition ${esc(de(cn))}${where}. Ne confonds pas les deux :</p>` +
          `<div class="rp-vs"><div class="ok"><h4>✓ ${esc(notion(it.q, it.at))}</h4><p>${esc(it.ans)}</p></div><div class="ko"><h4>✗ ${esc(cn)}</h4><p>${esc(it.pick)}</p></div></div>`;
      } else if (cn) {
        h += `<p class="rp-ko">✗ Tu as choisi la définition ${esc(de(cn))}${C2 ? `, une notion du chapitre ${C2.n}` : ''} qui n'a rien à voir ici.</p><p class="rp-ok">✓ ${esc(it.ans)}</p>`;
      } else h += `<p class="rp-ko">✗ Tu as répondu : <s>${esc(it.pick)}</s></p><p class="rp-ok">✓ ${esc(it.ans)}</p>`;
    } else h += `<p class="rp-ok">✓ ${esc(it.ans)}</p>`;
    return h + '</div>';
  }
  // les puces à retenir : celles qui parlent de la réponse d'abord
  function keep(A, its) {
    if (!A || !A.b || !A.b.length) return '';
    const want = new Set(); its.forEach((it) => toks([it.ans, it.q, it.vf ? plain(it.vf.li) : ''].join(' ')).forEach((w) => want.add(w)));
    const sc = A.b.map((li, i) => { let n = 0; for (const w of toks(plain(li))) if (want.has(w)) n++; return { li, i, n }; });
    const hitLi = its.map((it) => it.vf && it.vf.li).filter(Boolean);
    const pick = sc.sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 4).sort((a, b) => a.i - b.i);
    return `<div class="rp-keep"><p>À retenir</p><ul>${pick.map((x) => `<li${x.n >= 2 || hitLi.includes(x.li) ? ' class="hit"' : ''}>${bullet(x.li)}</li>`).join('')}</ul></div>`;
  }
  function artHtml(g, D) {
    const it = g.items[0], C = D[it.f], A = g.A, P = C && A && A.p >= 0 ? C.parts[A.p] : null;
    const t = A ? A.t : it.at || '';
    let h = `<div class="rp-art" style="--pc:${(P && P.c) || 'var(--line)'}">` + (g.ctx ? `<span class="rp-ctx">${g.ctx}</span>` : '') + `<span class="rp-term">${esc(t)}</span>`;
    if (g.items.length > 1) h += `<p style="margin:0 0 4px">${plural(g.items.length, 'erreur')} sur cette même notion : c'est un point à consolider en priorité.</p>`;
    h += g.items.map(errHtml).join('') + keep(A, g.items);
    if (it.f && it.a) h += `<a class="rp-go" href="${window.HGG_BASE || ''}cours/${esc(it.f)}#${esc(it.a)}">Relire dans la fiche →</a>`;
    return h + '</div>';
  }

  async function render(el, items, opt) {
    opt = opt || {};
    style();
    if (!items || !items.length) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="rp"><p class="rp-wait">Rédaction de ta reprise…</p></div>';
    const D = await data(); CUR = D;
    // 1. replacer chaque erreur dans le cours
    const arts = new Map();
    items.forEach((it, i) => {
      const C = D[it.f], A = C && C.arts && C.arts[it.a];
      const k = it.f + '#' + (A ? it.a : 'x' + i);
      if (!arts.has(k)) arts.set(k, { f: it.f, a: it.a, A, C, p: A ? A.p : -1, o: A ? A.o : 999, items: [] });
      arts.get(k).items.push(it);
    });
    const G = [...arts.values()];
    const chs = [...new Set(G.map((g) => g.f))].sort((a, b) => ((D[a] && D[a].n) || 99) - ((D[b] && D[b].n) || 99));
    // 2. liens : confusions entre notions, familles
    const confs = items.filter(close).length;
    const fams = {};
    items.forEach((it) => { if (it.fam) (fams[it.fam] = fams[it.fam] || []).push(it); });
    const famGroups = Object.entries(fams).filter(([, a]) => new Set(a.map((x) => x.f + '#' + x.a)).size >= 2 && new Set(a.map((x) => x.f + ':' + (arts.get(x.f + '#' + x.a) || {}).p)).size >= 2);
    let linked = 0, alone = 0;
    const byCh = chs.map((f) => {
      const gs = G.filter((g) => g.f === f), parts = [...new Set(gs.map((g) => g.p))].sort((a, b) => a - b);
      const ps = parts.map((p) => ({ p, gs: gs.filter((g) => g.p === p).sort((a, b) => a.o - b.o) }));
      ps.forEach((x) => { if (x.gs.length >= 2) linked += x.gs.length; });
      if (gs.length === 1) alone++;
      return { f, C: D[f], ps, n: gs.reduce((a, g) => a + g.items.length, 0) };
    });

    // 3. rédaction
    const nE = items.length, nN = G.length;
    let h = `<div class="rp"><h2 class="rp-h">Reprise : comprendre ${nE > 1 ? `tes ${nE} erreurs` : 'ton erreur'}</h2>`;
    const bits = [];
    if (linked) bits.push(`${plural(linked, 'notion')} se tiennent (même partie du cours) : on les reprend ensemble`);
    if (confs) bits.push(`${plural(confs, 'erreur vient', 'erreurs viennent')} d'une confusion entre deux notions voisines`);
    if (alone) bits.push(`${plural(alone, 'erreur est isolée', 'erreurs sont isolées')} : on rappelle son contexte`);
    h += `<p class="rp-lead">${opt.src === 'flash' ? 'Pendant cette séance' : 'Sur ce quiz'}, ${nE > 1 ? `tes ${nE} erreurs portent` : 'ton erreur porte'} sur ${plural(nN, 'notion')} ${byCh.length > 1 ? `réparties dans ${byCh.length} chapitres` : `du chapitre « ${esc((byCh[0].C && byCh[0].C.t) || '')} »`}. ` +
      (bits.length ? bits.join(' ; ') + '.' : '') + (opt.src === 'flash' ? ' Lis ce petit cours : ces cartes reviendront demain, tu les reconnaîtras.</p>' : ' Lis ce petit cours, puis refais le quiz : les mêmes pièges reviendront.</p>');
    if (byCh.length > 1) h += `<ol class="rp-plan">${byCh.map((c) => `<li><b>Ch. ${esc(c.C ? c.C.n : '?')}</b>${esc(c.C ? c.C.t : '')} · ${plural(c.n, 'erreur')}</li>`).join('')}</ol>`;
    for (const c of byCh) {
      const C = c.C || { n: '?', t: '', parts: [] };
      h += `<div class="rp-ch"><span class="n">${esc(C.n)}</span>${esc(C.t)}</div>`;
      const nArt = c.ps.reduce((a, x) => a + x.gs.length, 0);
      if (nArt === 1) {
        // erreur isolée : on rappelle le contexte
        const g = c.ps[0].gs[0], P = g.p >= 0 ? C.parts[g.p] : null;
        g.ctx = esc(`À part · ${P ? `${P.r || ROM[g.p]}. ${P.t}` : 'Introduction du chapitre'}`);
        h += `<p class="rp-lead" style="margin:4px 0 6px">Une seule erreur dans ce chapitre. Pour la replacer : elle se trouve ${P ? `dans la partie « ${esc(P.t)} »` : 'dans l\'introduction'}${g.A ? `, à la notion « ${esc(clean(g.A.t))} »` : ''}.</p>`;
        h += artHtml(g, D);
        continue;
      }
      if (c.ps.length > 1) h += `<p style="margin:4px 0 6px">Dans ce chapitre, tes erreurs touchent ${plural(c.ps.length, 'partie')} : ${list(c.ps.map((x) => `« ${esc(x.p >= 0 && C.parts[x.p] ? C.parts[x.p].t : 'Introduction')} »`))}.</p>`;
      for (const x of c.ps) {
        const P = x.p >= 0 ? C.parts[x.p] : null, pc = (P && P.c) || '#555';
        h += `<div class="rp-part" style="--pc:${pc}">${P ? `${P.r || ROM[x.p]}. ${esc(P.t)}` : 'Introduction'}<small>${plural(x.gs.length, 'notion')} à reprendre</small></div>`;
        if (x.gs.length >= 2) {
          const names = x.gs.map((g) => `<b class="k">${esc(clean(g.A ? g.A.t : g.items[0].at))}</b>`);
          const dated = x.gs.map((g) => ({ g, y: year(g.A ? g.A.t : '') })).filter((d) => d.y);
          h += `<div class="rp-link" style="--pc:${pc}">Ces erreurs sont liées : ${list(names)} appartiennent ${x.gs.length > 2 ? 'toutes' : 'toutes les deux'} à la même partie du cours. Les reprendre ensemble, dans l'ordre, aide à comprendre comment elles s'enchaînent.` +
            (dated.length >= 2 ? `<div class="rp-chrono">${dated.sort((a, b) => a.y - b.y).map((d) => `<span><span class="d">${d.y}</span> ${esc(clean(d.g.A.t))}</span>`).join('<i>→</i>')}</div>` : '') + '</div>';
        }
        h += x.gs.map((g) => artHtml(g, D)).join('');
      }
    }
    // familles de notions sur plusieurs parties : tableau comparatif
    for (const [fam, its] of famGroups) {
      h += `<div class="rp-ch"><span class="n">≈</span>Même famille : ${esc(FAM[fam] || fam)}</div><p style="margin:0 0 6px">Tu t'es trompé sur plusieurs ${esc(FAM[fam] || 'notions voisines')}. Côte à côte, elles se distinguent mieux :</p>` +
        `<table class="rp-tab"><tr><th>Notion</th><th>Définition</th></tr>${its.map((it) => `<tr><td><span class="t">${esc(notion(it.q, it.at))}</span></td><td>${esc(it.ans)}</td></tr>`).join('')}</table>`;
    }
    // résumé
    h += `<div class="rp-sum"><h3>À retenir en une ligne</h3><ol>${items.map((it) => `<li><b>${esc(it.vf ? clean(it.at) : notion(it.q, it.at))}</b> : ${it.vf ? (it.vf.fake ? esc(it.vf.real) : bullet(it.vf.li)) : esc(it.ans)}</li>`).join('')}</ol>` +
      `<div class="rp-leg">Code couleur des fiches : <span class="d">dates</span><span class="p">acteurs</span><span class="l">lieux</span><span class="c">chiffres</span><span class="t">notions</span></div></div></div>`;
    el.innerHTML = h;
  }
  window.HGG_REPRISE = { render };
})();
