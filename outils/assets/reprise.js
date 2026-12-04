// Reprise d'une évaluation et remise en contexte des notions du cours (quiz et flashcards).
//
// Pour chaque erreur, on rédige une courte leçon centrée sur le contexte :
//  1. où on est dans le cours (chapitre › partie › sous-partie) et à quel moment (« Nous sommes en février 1945 ») ;
//  2. les repères (quand, où, acteurs) avec le code couleur des fiches ;
//  3. ce que dit le cours : les puces de l'article, rédigées en phrases, la plus utile surlignée ;
//  4. d'où vient l'erreur : la réponse choisie est elle-même replacée dans son contexte
//     (autre notion → son chapitre et son moment ; mauvaise date → ce qui se passe cette année-là ; citation déformée…).
// L'article n'apparaît qu'en lien, pour aller le relire.
//
// Entrées :
//  HGG_REPRISE.render(élément, erreurs, { src: 'quiz' | 'flash' })
//    une erreur : { f, a, at, label, q, ans, pick, fam, ex: { k, q, f, a, fam, d, y, up }, vf: { said, fake, real, li } }
//  HGG_REPRISE.hint(f, a, aÉviter) → indice (où et quand, sans donner la réponse)
//  HGG_REPRISE.context(f, a, mots) → remise en contexte courte, affichée après chaque réponse du quiz
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const STOP = new Set('avec dans pour par sur sous entre contre vers chez sans selon apres avant pendant depuis leur leurs cette ces son ses une des les aux qui que quoi dont elle elles ils est sont ont fait plus moins tres tout tous toute toutes autre autres meme comme mais donc ainsi alors aussi deux trois etre avoir lors celui celle quest quoi'.split(' '));
  const toks = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 7)));
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const BASE = () => window.HGG_BASE || '';
  // couleurs des fiches (clair / sombre) : dates, acteurs, lieux, chiffres, notions
  const CSS = `
.rp,.rpc{--rp-d:light-dark(#B3372C,#F0857A);--rp-p:light-dark(#1E7A4C,#5CC58F);--rp-l:light-dark(#C23B82,#E683BA);--rp-c:light-dark(#9C7A1E,#E0BE5A);--rp-t:light-dark(#A9E4DC,#1E4E4A);--rp-ok:light-dark(#1E7A4C,#5CC58F);--rp-ko:light-dark(#B3372C,#F0857A);--rp-hl:light-dark(#FFF1B8,#4A3F12)}
.rp{text-align:left;margin-top:26px;border-top:1px solid var(--line);padding-top:22px;font:17px/1.65 Inter,system-ui,sans-serif;color:var(--ink)}
.rp h2.rp-h{font:700 clamp(24px,3vw,30px)/1.15 'Source Serif 4',Georgia,serif;margin:0 0 8px}
.rp .rp-lead{color:var(--sub);margin:0 0 16px;max-width:760px}
.rp .rp-ch{margin:28px 0 10px;display:flex;align-items:center;gap:10px;font:700 20px/1.2 'Source Serif 4',Georgia,serif}
.rp .rp-ch .n{flex:none;display:inline-grid;place-items:center;min-width:34px;height:34px;padding:0 8px;border-radius:9px;background:var(--ink);color:var(--bg);font:800 15px/1 Inter,sans-serif}
.rp .rp-card{border:1px solid var(--line);border-left:6px solid var(--pc,var(--line));border-radius:14px;background:var(--card);padding:16px 18px;margin:12px 0}
.rp .rp-path,.rpc .rp-path{display:block;font:700 12px/1.7 Inter,sans-serif;color:var(--sub);text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px}
.rp .rp-path b,.rpc .rp-path b{display:inline-block;line-height:1.4;margin-right:3px;color:#fff;background:var(--pc,#555);padding:2px 7px;border-radius:5px;letter-spacing:.02em}
.rp .rp-path i,.rpc .rp-path i{font-style:normal;opacity:.6;margin:0 5px}
.rp .rp-title{margin:0 0 10px;display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 10px;font:700 19px/1.3 'Source Serif 4',Georgia,serif}
.rp .rp-term{font-weight:700;border-radius:6px;padding:1px 9px;background:var(--rp-t)}
.rp .rp-title .when{font:600 14px/1.3 Inter,sans-serif;color:var(--sub)}
.rp .rp-qa{margin:0 0 12px;padding:10px 12px;border-radius:10px;background:var(--bg2)}
.rp .rp-qa + .rp-qa{margin-top:-4px}
.rp .rp-q{margin:0 0 4px;font-weight:600}
.rp .rp-q .ty{font:700 11px/1 Inter,sans-serif;text-transform:uppercase;letter-spacing:.05em;padding:3px 7px;border-radius:6px;background:var(--card);color:var(--sub);margin-right:6px;vertical-align:2px}
.rp .rp-ko{margin:2px 0;color:var(--rp-ko)}
.rp .rp-ko s{text-decoration-thickness:1px}
.rp .rp-ok{margin:2px 0;color:var(--rp-ok);font-weight:600}
.rp h4,.rpc h4{margin:12px 0 4px;font:800 12px/1.3 Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--sub)}
.rp .rp-txt,.rpc .rp-txt{margin:0;max-width:780px}
.rp .rp-txt .now,.rpc .rp-txt .now{font-weight:700}
.rp mark.hit,.rpc mark.hit{background:var(--rp-hl);color:inherit;border-radius:3px;padding:0 2px}
.rp-reps{display:flex;flex-wrap:wrap;gap:6px 14px;margin:2px 0 8px;font-size:14px}
.rp-reps > span{display:inline}
.rp-reps em{font:700 11px/1 Inter,sans-serif;font-style:normal;text-transform:uppercase;letter-spacing:.05em;color:var(--sub);margin-right:6px}
.rp .rp-short{margin:10px 0 0;padding:10px 13px;border-radius:9px;background:color-mix(in srgb,var(--rp-ko) 8%,var(--card));border-left:4px solid var(--rp-ko);font-size:16.5px;line-height:1.55}
.rp .rp-short b:first-child{display:block;font:800 12px/1.3 Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--rp-ko);margin-bottom:3px}
details.rp-more{margin-top:12px;border:1px solid var(--line);border-radius:12px;background:var(--bg2)}
details.rp-more > summary{cursor:pointer;list-style:none;padding:12px 16px;font:700 15px/1.35 Inter,system-ui,sans-serif;color:var(--ink);display:flex;align-items:center;gap:10px}
details.rp-more > summary::-webkit-details-marker{display:none}
details.rp-more > summary::before{content:'▸';display:inline-grid;place-items:center;width:24px;height:24px;border-radius:7px;background:var(--card);border:1px solid var(--line);font-size:13px;transition:transform .15s}
details.rp-more[open] > summary::before{transform:rotate(90deg)}
details.rp-more > .rp-in{padding:0 16px 14px}
.rp .rp-why{margin-top:12px;padding:10px 13px;border-radius:10px;border:1px solid color-mix(in srgb,var(--rp-ko) 35%,transparent);background:color-mix(in srgb,var(--rp-ko) 6%,transparent)}
.rp .rp-why h4{margin-top:0;color:var(--rp-ko)}
.rp .rp-why p{margin:0 0 4px}
.rp .rp-vs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 2px}
.rp .rp-vs > div{border:1px solid var(--line);border-radius:10px;padding:9px 12px;background:var(--card)}
.rp .rp-vs h5{margin:0 0 3px;font:700 14.5px/1.3 Inter,sans-serif}
.rp .rp-vs small{display:block;color:var(--sub);font-size:12.5px;margin-bottom:3px}
.rp .rp-vs .ok{border-color:color-mix(in srgb,var(--rp-ok) 55%,transparent)}.rp .rp-vs .ok h5{color:var(--rp-ok)}
.rp .rp-vs .ko{border-color:color-mix(in srgb,var(--rp-ko) 45%,transparent)}.rp .rp-vs .ko h5{color:var(--rp-ko)}
.rp .rp-vs p{margin:0;font-size:14.5px}
.rp .rp-go,.rpc .rp-go{display:inline-block;margin-top:10px;font-weight:600;font-size:13.5px;color:var(--sub)}
.rp .rp-go:hover,.rpc .rp-go:hover{color:var(--ink)}
.rp .rp-frise{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 6px;font-size:14px}
.rp .rp-frise span{padding:4px 10px;border-radius:8px;background:var(--card);border:1px solid var(--line)}
.rp .rp-frise i{font-style:normal;color:var(--sub)}
.rp .rp-sum{margin:26px 0 0;padding:14px 16px;border-radius:12px;background:var(--bg2)}
.rp .rp-sum h3{margin:0 0 6px;font:700 18px/1.2 'Source Serif 4',Georgia,serif}
.rp .rp-sum ol{margin:0;padding-left:22px}.rp .rp-sum li{margin:3px 0}
.rp .rp-leg{display:flex;flex-wrap:wrap;gap:10px 14px;margin:14px 0 0;font-size:13px;color:var(--sub)}
.rp .rp-wait{color:var(--sub)}
.rp .d,.rpc .d{font-weight:700;color:var(--rp-d)}.rp .p,.rpc .p{font-weight:600;color:var(--rp-p)}.rp .l,.rpc .l{font-weight:600;color:var(--rp-l)}.rp .c,.rpc .c{font-weight:700;color:var(--rp-c)}.rp .t,.rpc .t{font-weight:700;border-radius:4px;padding:0 5px;background:var(--rp-t)}
.rpc{font-size:16px;line-height:1.65}
.rpc .rp-txt{margin:0 0 4px}
@media (max-width:620px){.rp .rp-vs{grid-template-columns:1fr}.rp .rp-card{padding:13px 14px}}`;
  function style() {
    if (document.getElementById('rp-css')) return;
    const s = document.createElement('style'); s.id = 'rp-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  // ---------- données du cours ----------
  let DATA = null, YEARS = {}, LOAD = null;
  function data() {
    if (DATA) return Promise.resolve(DATA);
    if (!LOAD) LOAD = fetch(BASE() + 'notions.json').then((r) => r.json()).catch(() => ({})).then((d) => { DATA = d || {}; index(); return DATA; });
    return LOAD;
  }
  const art = (f, a) => { const C = DATA && DATA[f], A = C && C.arts && C.arts[a]; return A ? { C, A, P: A.p >= 0 ? C.parts[A.p] : null } : null; };
  // le moment de l'article : la partie datée de la parenthèse du titre
  // « Bataille de Stalingrad (août 1942 – février 1943) » → « août 1942 – février 1943 » ; « Totalitarisme (Hannah Arendt, 1951) » → « 1951 »
  const momentOf = (A) => {
    for (const m of String(A.t).matchAll(/\(([^()]*\d{4}[^()]*)\)/g)) {
      const bits = m[1].split(/,\s*/), d = bits.find((x) => /\d{4}/.test(x));
      if (d) return { d: d.replace(/^(?:révolution|conférence|résolution)\s+(?:de\s+)?/i, '').trim(), who: bits.filter((x) => x !== d && /^[A-ZÉ]/.test(x) && x.split(' ').length <= 4).join(', ') };
    }
    return { d: '', who: '' };
  };
  const whenOf = (A) => momentOf(A).d;
  // « (Jamal al-Din al-Afghani, 1838-1897) » : des dates de vie, pas le moment de la notion
  const life = (A) => { const { d, who } = momentOf(A), y = (d.match(/\b\d{4}\b/g) || []).map(Number); return !!who && y.length === 2 && y[1] - y[0] > 30; };
  const year = (t) => { const m = String(t).match(/\b(1[5-9]\d\d|20\d\d)\b/); return m ? +m[1] : null; };
  function index() {
    YEARS = {};
    for (const f in DATA) for (const a in DATA[f].arts) {
      const A = DATA[f].arts[a], y = !life(A) && year(whenOf(A));
      if (y) (YEARS[y] = YEARS[y] || []).push({ f, a, t: clean(A.t), n: DATA[f].n });
    }
  }
  // une autre notion du cours datée de cette année-là (pour replacer une mauvaise date)
  const yearOf = (y, f, a) => (YEARS[y] || []).find((x) => !(x.f === f && x.a === a)) || null;

  // ---------- écriture ----------
  const bullet = (li) => esc(li).replace(/⟦(\w)\|([^⟧]*)⟧/g, (_, k, v) => `<span class="${'dplct'.includes(k) ? k : 't'}">${v}</span>`);
  const plain = (li) => String(li).replace(/⟦\w\|([^⟧]*)⟧/g, '$1');
  const clean = (t) => String(t).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const plural = (n, s, p) => `${n} ${n > 1 ? (p || s + 's') : s}`;
  // une puce du cours rédigée en phrase : majuscule, point final
  const sent = (li) => {
    let s = String(li).trim().replace(/^(⟦\w\|)?(\S)/, (m, mk, c) => (mk || '') + c.toUpperCase());
    if (!/[.!?…]$/.test(s)) s += '.';
    return bullet(s);
  };
  // « Qu'est-ce que le fascisme ? » → « le fascisme »
  const notion = (q, fb) => {
    const m = String(q || '').match(/^(?:Qu['’]est-ce (?:que|qu['’])\s*|Que (?:désigne|veut dire|signifie|sont|proposent|pose|prévoit)\s+|Qui sont\s+|À quoi sert\s+|Pourquoi parle-t-on de\s+)(.+?)\s*\?\s*$/i);
    const n = m ? m[1].replace(/\s*\([^)]*\)\s*$/, '') : '';
    return /^(?:le|la|les|l['’]|un|une|des|du)\b/i.test(n) ? n : clean(fb || q);
  };
  // « de » + notion : du, des, d'un, de la…
  const de = (x) => { x = String(x); return /^le\s/i.test(x) ? 'du ' + x.slice(3) : /^les\s/i.test(x) ? 'des ' + x.slice(4) : /^[aeiouyéèêàâîôûh]/i.test(x) ? "d'" + x : 'de ' + x; };
  // une date du cours mise en phrase : « en 1945 », « le 22 juin 1941 », « d'août 1942 à février 1943 », « dans les années 1930 »
  const MOIS = '(?:janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)[a-zéû]*\\.?';
  const ONE = `(?:(?:\\d{1,2}|1er)\\s+)?(?:${MOIS}\\s+)?\\d{4}`;
  const vow = (s) => /^[aeiouyàâéèêîïôûh]/i.test(s);
  function enDate(w) {
    w = String(w || '').replace(/\s+/g, ' ').replace(/‑/g, '-').trim();
    if (!w) return '';
    let m = w.match(new RegExp(`^(${ONE})\\s*[–—-]\\s*(${ONE}|\\d{2})$`, 'i'));
    if (m) return /^\d{1,2}\s|^1er/.test(m[1]) ? `du ${m[1]} au ${m[2]}` : `${vow(m[1]) ? "d'" : 'de '}${m[1]} à ${m[2]}`;
    if (new RegExp(`^(?:\\d{1,2}|1er)\\s+${MOIS}\\s+\\d{4}$`, 'i').test(w)) return `le ${w}`;
    if (new RegExp(`^${MOIS}\\s+\\d{4}$`, 'i').test(w) || /^\d{4}$/.test(w)) return `en ${w}`;
    if (/^années\s/i.test(w)) return `dans les ${w}`;
    if (/^(?:fin|début|mi-|milieu)/i.test(w)) return w;
    return '';
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // repères colorés d'un article : quand, où, acteurs (sans ce qu'il faut éviter de dévoiler)
  function marks(A, k) {
    const out = [], seen = new Set();
    for (const li of A.b || []) for (const m of li.matchAll(/⟦(\w)\|([^⟧]*)⟧/g)) if (m[1] === k && m[2].length > 1 && !seen.has(norm(m[2]))) { seen.add(norm(m[2])); out.push(m[2]); }
    return out;
  }
  // les fiches repèrent régions et villes comme des acteurs : on les remet dans « Où »
  const LIEUX = new Set('Kiev|Crimée|Sébastopol|Donbass|Amérique latine|Afrique|Asie|Europe|Londres|Paris|Vienne|Rome|Berlin|Berlin-Ouest|Prague|Varsovie|Alaska|canal de Suez|Suez|Rotterdam|Anvers|Le Havre|Nantes|Balkans|Porto Rico|Guam|Tsushima|Formose|Tanger|Agadir|Bosnie-Herzégovine|Sarajevo|Alsace-Lorraine|Alsace-Moselle|corridor de Dantzig|Dantzig|Rhénanie|Ruhr|Sudètes|Levant|Fiume|Ottawa|Mandchourie|Indochine|Coventry|Hambourg|Dresde|Auschwitz|Auschwitz-Birkenau|Poméranie|Silésie|Prusse orientale|Kaliningrad|Yalta|Potsdam|San Francisco|Genève|La Haye|Saïgon|Hong Kong|Gaza|Cisjordanie|Sinaï|Jérusalem|Jérusalem-Est|Golan|Halabja|Katanga|Biafra|Hiroshima|Nagasaki|Stalingrad|Normandie|Hawaï|Pearl Harbor|Bandung|Belgrade|Alger|Diên Biên Phu|Sétif|Guelma|Brazzaville|Washington|Moscou|Pékin|Tokyo'.split('|').map(norm));
  const near = (v, list) => { const n = norm(v); return n.length > 1 && list.some((b) => b && (` ${b} `.includes(` ${n} `) || (b.length > 2 && ` ${n} `.includes(` ${b} `)))); };
  function reps(A, avoid, when) {
    avoid = (avoid || []).map(norm);
    const ok = (v) => !near(v, avoid);
    const dates = [when, ...marks(A, 'd')].filter((x, i, a) => x && /\d/.test(x) && a.findIndex((y) => norm(y) === norm(x)) === i && ok(x)).slice(0, 4);
    const P = marks(A, 'p'), where = [...marks(A, 'l'), ...P.filter((v) => LIEUX.has(norm(v)))].filter(ok).slice(0, 4), who = P.filter((v) => !LIEUX.has(norm(v)) && ok(v)).slice(0, 4);
    const row = (lab, a, k) => (a.length ? `<span><em>${lab}</em>${a.map((v) => `<span class="${k}">${esc(v)}</span>`).join(', ')}</span>` : '');
    const h = row('Dates', dates, 'd') + row('Où', where, 'l') + row('Acteurs', who, 'p');
    return h ? `<div class="rp-reps">${h}</div>` : '';
  }
  // le chemin dans le cours : Ch. 4 › II. La paix inachevée › A. Les négociations
  function path(x, withCh, avoid) {
    const { C, A, P } = x, bits = [], r = P ? esc(P.r || ROM[A.p]) : '';
    avoid = (avoid || []).map(norm);
    if (withCh) bits.push(`<b>Ch. ${esc(C.n)}</b> ${esc(C.t)}`);
    bits.push(!P ? 'Cadre général du chapitre' : withCh ? `${r}. ${esc(P.t)}` : `<b>${r}</b> ${esc(P.t)}`);
    if (A.s && !/^Cadre g/i.test(A.s) && !near(A.s.replace(/^[A-D]\.\s*/, ''), avoid)) bits.push(esc(A.s));
    return `<div class="rp-path">${bits.join('<i>›</i>')}</div>`;
  }
  // les phrases du cours : celles qui parlent de la réponse d'abord, la plus utile surlignée
  function lesson(A, want, max, skip) {
    const b = (A.b || []).filter((li) => li !== skip);
    if (!b.length) return '';
    const w = toks(want || '');
    const sc = b.map((li, i) => { let n = 0; for (const x of toks(plain(li))) if (w.has(x)) n++; return { li, i, n }; });
    const best = sc.reduce((a, x) => (x.n > a.n ? x : a), { n: 0, i: -1 });
    const keep = sc.slice().sort((a, c) => c.n - a.n || a.i - c.i).slice(0, max || 4).sort((a, c) => a.i - c.i);
    return keep.map((x) => (x.i === best.i && best.n >= 1 ? `<mark class="hit">${sent(x.li)}</mark>` : sent(x.li))).join(' ');
  }
  const lc = (s) => (/^[A-ZÉÈ][a-zéèêàâîôûç]/.test(s) && !/^[A-ZÉÈ][a-zéèêàâîôûç]+\s+[A-ZÉÈ]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  function now(x) {
    const { A, C } = x, w = whenOf(A), e = enDate(w);
    if (life(A)) return `<span class="now">Repère : <span class="p">${esc(momentOf(A).who)}</span> (<span class="d">${esc(w)}</span>).</span> `;
    if (e) return `<span class="now">Nous sommes ${esc(e)}.</span> `;
    if (w) return `<span class="now">Repère : <span class="d">${esc(w)}</span>.</span> `;
    const sub = String(A.s || '').replace(/^[A-H]\.\s*/, '');
    if (/\d{4}/.test(sub)) return `<span class="now">Le cadre : ${esc(lc(sub))}.</span> `;
    if (/\d{4}/.test(C.t)) return `<span class="now">Le cadre : ${esc(lc(C.t))}.</span> `;
    return '';
  }
  const go = (f, a, t) => `<a class="rp-go" href="${BASE()}cours/${esc(f)}#${esc(a)}">Relire l'article${t ? ` « ${esc(clean(t))} »` : ''} →</a>`;

  // ---------- indice (avant de répondre) : où et quand, sans la réponse ----------
  function hint(f, a, avoid) {
    const x = DATA && art(f, a);
    if (!x) return '';
    const w = whenOf(x.A), av = (avoid || []).map(norm);
    return `<div class="rpc" style="--pc:${esc((x.P && x.P.c) || '#555')}">${path(x, true, av)}${reps(x.A, av, near(w, av) ? '' : w)}</div>`;
  }
  // ---------- explication complète d'une notion (dans le texte repliable) ----------
  // contexte rédigé + fonctionnement (explications/*.json), puis ce que dit le cours
  const LAB = { notion: 'Comment ça fonctionne', evenement: 'Ce qui se joue', auteur: 'Le raisonnement' };
  const prose = (s) => esc(s).replace(/\b(1[5-9]\d\d|20\d\d)\b/g, '<span class="d">$1</span>');
  function explain(x, want, skip) {
    const { A } = x, X = A.x, w = whenOf(A);
    let h = `<h4>Le contexte</h4>${reps(A, [], w)}`;
    if (X && (X.c || X.f)) {
      h += `<p class="rp-txt">${X.c ? prose(X.c) : now(x)}</p>`;   // le contexte rédigé dit déjà le moment
      if (X.f) h += `<h4>${LAB[X.k] || LAB.notion}</h4><p class="rp-txt">${prose(X.f)}</p>`;
      const l = lesson(A, want, 3, skip);
      if (l) h += `<h4>Dans le cours</h4><p class="rp-txt">${l}</p>`;
    } else h += `<p class="rp-txt">${now(x)}${lesson(A, want, 4, skip)}</p>`;
    return h;
  }
  // titre du texte repliable, selon le type de notion
  const more = (A) => `Comprendre : le contexte et ${A && A.x && A.x.k === 'evenement' ? 'ce qui se joue' : A && A.x && A.x.k === 'auteur' ? 'le raisonnement' : 'le fonctionnement'}`;
  // ---------- remise en contexte courte (après chaque réponse du quiz) ----------
  // quand le moment n'est pas clair (pas de date précise) ou que le cours tient en peu de mots,
  // on ajoute le contexte rédigé (explications/*.json) avant ce que dit le cours
  function context(f, a, want, skip) {
    const x = DATA && art(f, a);
    if (!x) return '';
    const { A } = x, l = lesson(A, want, 3, skip), clear = life(A) || !!whenOf(A);
    const thin = l.replace(/<[^>]+>/g, '').length < 120, c = A.x && A.x.c && (!clear || thin) ? A.x.c : '';
    const txt = c ? `<p class="rp-txt">${clear ? now(x) : ''}${prose(c)}</p><p class="rp-txt">${l}</p>` : `<p class="rp-txt">${now(x)}${l}</p>`;
    return `<div class="rpc" style="--pc:${esc((x.P && x.P.c) || '#555')}">${path(x, true)}${reps(A, [], whenOf(A))}${txt}${go(f, a, A.t)}</div>`;
  }

  // ---------- pourquoi c'est faux, en une ou deux phrases ----------
  // « Qu'est-ce que la dénazification ? » → « la dénazification » ; '' si la question n'a pas cette forme
  const nOf = (q) => {
    const d = String(q || '').match(/^Définition (de la |du |des |de l['’]|d['’]une? |d['’])(.+?)\s*(?:\([^)]*\))?\s*$/i);
    if (d) return ({ 'de la ': 'la ', 'du ': 'le ', 'des ': 'les ' }[d[1].toLowerCase()] || (/une? $/i.test(d[1]) ? d[1].slice(2) : "l'")) + d[2];
    const n = notion(q, ''); return /^(?:le|la|les|l['’]|un|une|des|du)\b/i.test(n) ? n : '';
  };
  function short(it) {
    const e = it.ex || {}, n = Math.abs(e.d || 0);
    if (it.vf) {
      const v = it.vf;
      if (!v.fake) return `La phrase était juste, telle quelle : il fallait répondre « Vrai ».`;
      const y = year(v.fake), o = y && year(v.real) ? yearOf(y, it.f, it.a) : null;
      return `La phrase était fausse : le cours dit <b>${esc(v.real)}</b>, et non ${esc(v.fake)}${o ? ` (<span class="d">${y}</span>, c'est plutôt « ${esc(o.t)} »)` : ''}.`;
    }
    if (!it.pick) {
      const x = art(it.f, it.a), b = x && lesson(x.A, [it.ans, it.q].join(' '), 1);
      return b || '';
    }
    if ((e.k === 'def' || e.k === 'flr') && e.f) {
      const y2 = art(e.f, e.a), cn = notion(e.q, y2 ? y2.A.t : ''), here = nOf(it.q);
      const where = e.f === it.f ? (e.a === it.a ? 'même article' : 'même chapitre') : y2 ? `chapitre ${esc(y2.C.n)}, ${esc(y2.C.t)}` : '';
      if (e.k === 'def') return `Tu as pris la définition ${esc(de(cn))}${where ? ` (${where})` : ''} ${here ? `pour celle ${esc(de(here))}` : 'à la place de la bonne'}.`;
      return `Tu as donné la réponse d'une autre question : « ${esc(e.q)} »${where ? ` (${where})` : ''}.`;
    }
    if (e.k === 'year') { const o = !String(it.ans).includes(e.y) && yearOf(e.y, it.f, it.a); return `Mauvaise date : ${plural(n, 'an')} trop ${e.d < 0 ? 'tôt' : 'tard'}${o ? `. <span class="d">${e.y}</span>, c'est plutôt « ${esc(o.t)} » (chapitre ${esc(o.n)})` : ''}.`; }
    if (e.k === 'day') return `Bonne année, mais ${plural(n, 'jour')} trop ${e.d < 0 ? 'tôt' : 'tard'}.`;
    if (e.k === 'num') return `Ordre de grandeur trop ${e.up ? 'élevé' : 'bas'}.`;
    if (e.k === 'pw') return `Tu as choisi « ${esc(it.pick)} »${e.t ? ` : ${esc(e.t)}` : ''}.`;
    if (e.k === 'cit') return `Citation déformée : quelques mots ont été changés.`;
    if (e.k === 'qc') return `Dans ta réponse à cette question de cours, il manquait : <b>${esc(it.ans)}</b>. Déplie le texte ci-dessous pour relire l'article.`;
    if (e.k === 'ecrit') return `À l'écrit, il fallait retrouver l'élément clé : <b>${esc(it.ans)}</b>. Déplie le texte ci-dessous pour l'accrocher à un repère du cours.`;
    if (e.k === 'aut') return `Mauvais auteur : ${esc(it.pick)} est de la même époque, mais la phrase n'est pas de lui.`;
    return `Ta réponse ne correspond pas à cette notion : relis son contexte ci-dessous.`;
  }
  // ---------- la notion confondue, en détail (dans le texte repliable) ----------
  function confusion(it, x) {
    const e = it.ex || {};
    if (it.vf && !it.vf.fake) return `<h4>La phrase du cours</h4><p class="rp-txt">${sent(it.vf.li)}</p>`;
    if (!(it.pick && e.k === 'def' && e.f) && !(it.pick && e.k === 'flr' && e.f)) return '';
    const y2 = art(e.f, e.a), cn = notion(e.q, y2 ? y2.A.t : ''), sameArt = e.f === it.f && e.a === it.a;
    let h = `<h4>${e.k === 'def' ? `L'autre notion : ${esc(cn)}` : 'La question dont tu as donné la réponse'}</h4>`;
    if (y2 && !sameArt) {
      const pk = toks(it.pick), sit = (y2.A.b || []).find((li) => { const t = toks(plain(li)); let k = 0; for (const w of t) if (pk.has(w)) k++; return t.size && k / t.size < 0.4; });
      const w2 = enDate(whenOf(y2.A));
      h += `<p class="rp-txt">On la voit ${e.f === it.f ? 'dans ce même chapitre' : `au chapitre ${esc(y2.C.n)} (${esc(y2.C.t)})`}${y2.P ? `, partie « ${esc(y2.P.t)} »` : ''}${w2 ? `, ${esc(w2)}` : ''}.${y2.A.x && y2.A.x.c ? ' ' + prose(y2.A.x.c) : sit ? ' ' + sent(sit) : ''}</p>`;
    }
    if (e.k === 'def') h += `<div class="rp-vs"><div class="ok"><h5>✓ ${esc(nOf(it.q) || clean(x ? x.A.t : it.at))}</h5><small>${x ? esc(clean(x.A.t)) : ''}${x && whenOf(x.A) ? ` · ${esc(whenOf(x.A))}` : ''}</small><p>${esc(it.ans)}</p></div><div class="ko"><h5>✗ ${esc(cn)}</h5><small>${y2 ? esc(clean(y2.A.t)) : ''}${y2 && whenOf(y2.A) ? ` · ${esc(whenOf(y2.A))}` : ''}</small><p>${esc(it.pick)}</p></div></div>`;
    else h += `<p class="rp-txt">« ${esc(e.q)} » : ${esc(it.pick)}</p>`;
    return h;
  }
  function qaHtml(it, src) {
    let h = `<div class="rp-qa"><p class="rp-q"><span class="ty">${esc(it.label || 'Question')}</span>${esc(it.q)}</p>`;
    if (it.vf) h += it.vf.fake ? `<p class="rp-ok">✓ C'était faux : ${esc(it.vf.real)}, et non ${esc(it.vf.fake)}</p>` : `<p class="rp-ok">✓ C'était vrai</p>`;
    else {
      if (it.pick && src !== 'flash') h += `<p class="rp-ko">✗ Ta réponse : <s>${esc(it.pick)}</s></p>`;
      h += `<p class="rp-ok">✓ ${esc(it.ans)}</p>`;
    }
    const s = short(it);
    return h + (s ? `<p class="rp-short"><b>${it.pick || it.vf ? 'Pourquoi c\'est faux' : 'Pour t\'en souvenir'}</b>${s}</p>` : '') + '</div>';
  }
  function card(g, src) {
    const x = g.x, it = g.items[0];
    if (!x) return `<div class="rp-card">${g.items.map((i) => qaHtml(i, src)).join('')}${it.f && it.a ? go(it.f, it.a, it.at) : ''}</div>`;
    const { A, P } = x, want = g.items.map((i) => [i.ans, i.q, i.vf ? plain(i.vf.li) : ''].join(' ')).join(' ');
    let h = `<div class="rp-card" style="--pc:${esc((P && P.c) || '#555')}">${path(x, false)}` +
      `<h3 class="rp-title"><span class="rp-term">${esc(clean(A.t))}</span>${A.t !== clean(A.t) ? `<span class="when">${esc((String(A.t).match(/\(([^)]*)\)/) || [])[1] || '')}</span>` : ''}</h3>`;
    h += g.items.map((i) => qaHtml(i, src)).join('');
    h += `<details class="rp-more"><summary>${more(A)}</summary><div class="rp-in">${explain(x, want)}${g.items.map((i) => confusion(i, x)).join('')}${go(it.f, it.a)}</div></details>`;
    return h + '</div>';
  }

  async function render(el, items, opt) {
    opt = opt || {};
    style();
    if (!items || !items.length) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="rp"><p class="rp-wait">Rédaction de ta reprise…</p></div>';
    await data();
    // chaque erreur rangée à sa place dans le cours (plusieurs erreurs sur un même article : une seule fiche)
    const by = new Map();
    items.forEach((it, i) => {
      const x = art(it.f, it.a), k = x ? it.f + '#' + it.a : 'x' + i;
      if (!by.has(k)) by.set(k, { f: it.f, x, items: [], p: x ? x.A.p : 99, o: x ? x.A.o : 999 });
      by.get(k).items.push(it);
    });
    const G = [...by.values()];
    const chs = [...new Set(G.map((g) => g.f))].sort((a, b) => ((DATA[a] && DATA[a].n) || 99) - ((DATA[b] && DATA[b].n) || 99));
    const nE = items.length;
    let h = `<div class="rp"><h2 class="rp-h">Reprise : ${nE > 1 ? `tes ${nE} erreurs` : 'ton erreur'} remise${nE > 1 ? 's' : ''} en contexte</h2>` +
      `<p class="rp-lead">Pour chaque ${opt.src === 'flash' ? 'carte à revoir' : 'erreur'} : ${opt.src === 'flash' ? 'l\'essentiel à retenir' : 'pourquoi c\'est faux, en une phrase'}, puis un texte à déplier pour comprendre la notion (contexte, fonctionnement, ce que dit le cours). ${opt.tail || (opt.src === 'flash' ? 'Ces cartes reviendront demain : tu les reconnaîtras.' : 'Refais ensuite tes erreurs : les mêmes pièges reviendront.')}</p>`;
    // tes erreurs dans le temps (si elles sont datées)
    const dated = G.filter((g) => g.x && !life(g.x.A)).map((g) => ({ g, y: year(whenOf(g.x.A)) })).filter((d) => d.y).sort((a, b) => a.y - b.y);
    if (dated.length >= 3) h += `<h4 style="margin:0 0 6px;font:800 12px/1.3 Inter,sans-serif;text-transform:uppercase;letter-spacing:.06em;color:var(--sub)">Dans le temps</h4><div class="rp-frise">${dated.map((d) => `<span><span class="d">${d.y}</span> ${esc(clean(d.g.x.A.t))}</span>`).join('<i>→</i>')}</div>`;
    for (const f of chs) {
      const C = DATA[f] || { n: '?', t: '' };
      const gs = G.filter((g) => g.f === f).sort((a, b) => a.p - b.p || a.o - b.o);
      h += `<div class="rp-ch"><span class="n">${esc(C.n)}</span>${esc(C.t)}</div>`;
      h += gs.map((g) => card(g, opt.src)).join('');
    }
    h += `<div class="rp-sum"><h3>À retenir en une ligne</h3><ol>${items.map((it) => `<li><b>${esc(it.vf ? clean(it.at) : notion(it.q, it.at))}</b> : ${it.vf ? (it.vf.fake ? esc(it.vf.real) : bullet(it.vf.li)) : esc(it.ans)}</li>`).join('')}</ol>` +
      `<div class="rp-leg">Code couleur des fiches : <span class="d">dates</span><span class="p">acteurs</span><span class="l">lieux</span><span class="c">chiffres</span><span class="t">notions</span></div></div></div>`;
    el.innerHTML = h;
  }
  // garder sa place dans la correction quand on part lire le cours ou le lexique : position et textes dépliés
  function view() {
    const ds = [...document.querySelectorAll('.rp details.rp-more')];
    return { y: Math.round(window.scrollY), open: ds.map((d, i) => (d.open ? i : -1)).filter((i) => i >= 0) };
  }
  function back(v) {
    if (!v) return;
    const ds = document.querySelectorAll('.rp details.rp-more');
    (v.open || []).forEach((i) => { if (ds[i]) ds[i].open = true; });
    const go = () => window.scrollTo({ top: v.y || 0, behavior: 'instant' });
    go(); requestAnimationFrame(go); setTimeout(go, 120);
  }
  window.HGG_REPRISE = { render, data, hint, context, short, yearOf, notion, de, style, view, back, ready: () => !!DATA };
})();
