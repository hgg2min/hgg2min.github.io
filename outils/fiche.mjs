// Génère une fiche HTML dans la DA de la fiche « Guerre froide » à partir d'un fichier source texte.
// Usage : node outils/fiche.mjs sources/M1-T1-C2-monde-1913.txt   → cours/M1-T1-C2-monde-1913.html
//
// Format du fichier source :
//   titre: …            sous-titre: …          court: …  (nom court pour la barre et les en-têtes)
//   intro: …            (ce que pose l'introduction du cours)
//   # Introduction | Titre | phrase d'accroche     → section d'introduction (cadre général)
//   # I. Titre de la partie                         → bandeau de partie
//   ## A. Titre de la sous-partie | phrase d'accroche
//   ### 1. Titre de la sous-section
//   @Terme || suite de l'en-tête {#id}              → carte (niveau 1) ; 2 espaces de retrait = encadré (niveau 2), 4 = niveau 3
//   - point clé                                     → point (même retrait que sa carte ou son encadré)
//   % acteurs | phrase      % chiffres | phrase      % espaces | phrase   → index
//   %% Nom du groupe | étiquette courte pour le lexique
//   ! Nom | id-de-la-carte | description
//   [fig:nom | légende]                             → graphique ou schéma (outils/figures/nom.svg) sous la carte ou l'encadré au même retrait
//   -> M1-T1-C6#id-article                          → renvoi « Voir aussi » vers l'article d'une autre fiche (même retrait que la carte),
//                                                     pour ne pas recopier ce qui est déjà expliqué ailleurs
// Balises dans le texte : {d:date} {p:acteur} {l:lieu} {c:chiffre} {t:notion} *italique* ^{exposant}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) { console.error('Usage : node outils/fiche.mjs sources/M1-T1-C2-nom.txt'); process.exit(1); }
const lines = fs.readFileSync(src, 'utf8').split('\n');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const strip = (s) => s.replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '');
const slug = (s) => strip(s).toLowerCase().replace(/[«»"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plain = (s) => s.replace(/\{[dplct]:([^}]*)\}/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\^\{([^}]*)\}/g, '$1');
const CLS = { d: 'date', p: 'person', l: 'place', c: 'chiffre', t: 'term' };
const md = (s) => esc(s)
  .replace(/\{([dplct]):([^}]*)\}/g, (_, k, v) => `<span class="${CLS[k]}">${v.replace(/-(?=\d)/g, '&#8209;')}</span>`)
  .replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>')
  .replace(/\*([^*]+)\*/g, '<i>$1</i>')
  .replace(/ ([:;!?»])/g, '&nbsp;$1').replace(/« /g, '«&nbsp;');

// Couleurs des parties : une seule famille de bleus, sobres (le code couleur du texte, lui, ne change pas)
const PARTS = [
  { c: '#1f3a68', soft: '#e7ecf5' }, { c: '#2f5a9a', soft: '#e6eef9' },
  { c: '#3c6f8c', soft: '#e5f0f4' }, { c: '#515a86', soft: '#ebecf5' }, { c: '#2c5a66', soft: '#e4eff1' },
  { c: '#58708f', soft: '#ebf0f6' }, { c: '#3b4766', soft: '#e9ebf2' },
];
const INTRO = { c: '#3b4766', soft: '#eef1f6' };

// ---------- lecture du source ----------
const meta = {};
const sections = [];   // { id, part, code, hdr, titre, sub2, items: [ {type:'wash', titre} | entry ] }
const index = { acteurs: null, chiffres: null, espaces: null };
let part = null, partNum = 0, sec = null, ssCode = '', stack = [], idx = null, grp = null;
const usedIds = new Set();
const uniq = (id) => { let u = id, n = 2; while (usedIds.has(u)) u = `${id}-${n++}`; usedIds.add(u); return u; };

// Renvoi vers l'article d'une autre fiche : titre de l'article et nom court de la fiche lus dans cours/
function renvoi(code, id) {
  const COURS = path.join(ROOT, 'cours');
  const file = fs.readdirSync(COURS).find((f) => f.startsWith(code + '-') && f.endsWith('.html'));
  if (!file) throw new Error(`Renvoi : fiche ${code} introuvable dans cours/`);
  const h = fs.readFileSync(path.join(COURS, file), 'utf8');
  const e = h.match(new RegExp(`<div class="entry" id="${id}">\\s*<span class="term">([\\s\\S]*?)</span>`));
  if (!e) throw new Error(`Renvoi : article ${id} introuvable dans ${file}`);
  const [, mo, th, ch] = code.match(/M(\d+)-T(\d+)-C(\d+)/);
  const ou = th === '3' && mo === '1' ? `Éco ${ch}` : th === '1' && mo === '1' ? `chapitre ${ch}` : `module ${mo}, thème ${th}, chapitre ${ch}`;
  return { href: `${file}#${id}`, t: e[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&#8209;/g, '‑').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim(), ou };
}

for (const raw of lines) {
  if (!raw.trim() || raw.trim().startsWith('//')) continue;
  const indent = raw.match(/^ */)[0].length;
  const line = raw.trim();
  let m;
  if (!sections.length && !idx && (m = line.match(/^(titre|sous-titre|court|intro):\s*(.*)$/))) { meta[m[1]] = m[2]; continue; }
  if ((m = line.match(/^% (acteurs|chiffres|espaces)(?:\s*\|\s*(.*))?$/))) { idx = index[m[1]] = { sub2: m[2] || '', groups: [] }; continue; }
  if (idx) {
    if ((m = line.match(/^%% (.*?)(?:\s*\|\s*(.*))?$/))) { grp = { titre: m[1], court: m[2] || m[1], items: [] }; idx.groups.push(grp); continue; }
    if ((m = line.match(/^! (.*?)\s*\|\s*(.*?)\s*\|\s*(.*)$/))) { grp.items.push({ nom: m[1], carte: m[2], desc: m[3] }); continue; }
    throw new Error('Ligne d\'index non reconnue : ' + line);
  }
  if ((m = line.match(/^# Introduction\s*\|\s*(.*?)\s*\|\s*(.*)$/))) {
    part = { titre: 'Introduction', style: INTRO, intro: true };
    sec = { id: 'intro', part, code: 'Intro', hdr: `${meta.court} · Introduction`, titre: m[1], sub2: m[2], items: [] };
    sections.push(sec); ssCode = 'Intro'; continue;
  }
  if ((m = line.match(/^# (.*)$/))) { part = { titre: m[1], num: m[1].split('.')[0], style: PARTS[partNum++], band: true }; continue; }
  if ((m = line.match(/^## (.*?)(?:\s*\|\s*(.*))?$/))) {
    const letter = m[1].split('.')[0];
    sec = { id: `${part.num}-${letter}`, part, code: `${part.num}.${letter}`, hdr: `${part.titre} · ${letter}`, titre: m[1], sub2: m[2] || '', items: [], first: !sections.some((s) => s.part === part) };
    sections.push(sec); ssCode = sec.code; continue;
  }
  if ((m = line.match(/^### (.*)$/))) { sec.items.push({ type: 'wash', titre: m[1] }); ssCode = `${sec.code}.${m[1].split('.')[0]}`; continue; }
  if ((m = line.match(/^@(.*)$/))) {
    const level = indent / 2;
    let [term, rest = ''] = m[1].split('||').map((x) => x.trim());
    let id = null;
    rest = rest.replace(/\s*\{#([a-z0-9-]+)\}\s*$/, (_, x) => { id = x; return ''; });
    term = term.replace(/\s*\{#([a-z0-9-]+)\}\s*$/, (_, x) => { id = x; return ''; });
    const node = { type: 'entry', term, rest, pts: [], subs: [], figs: [], renvois: [], loc: ssCode };
    if (level === 0) { node.id = uniq(id || slug(plain(term))); sec.items.push(node); stack = [node]; }
    else { const parent = stack[level - 1]; if (!parent) throw new Error('Retrait sans carte parente : ' + line); node.anchor = stack[0].id; parent.subs.push(node); stack[level] = node; stack.length = level + 1; }
    continue;
  }
  if ((m = line.match(/^\[fig:([a-z0-9-]+)\s*(?:\|\s*(.*?))?\]$/))) {
    const owner = stack[indent / 2]; if (!owner) throw new Error('Figure sans carte : ' + line);
    const f = path.join(ROOT, 'outils', 'figures', m[1] + '.svg');
    if (!fs.existsSync(f)) throw new Error('Figure introuvable : outils/figures/' + m[1] + '.svg');
    owner.figs.push({ svg: fs.readFileSync(f, 'utf8').trim(), cap: m[2] || '' }); continue;
  }
  if ((m = line.match(/^-> (M\d+-T\d+-C\d+)#([a-z0-9-]+)$/))) { const owner = stack[indent / 2]; if (!owner) throw new Error('Renvoi sans carte : ' + line); owner.renvois.push(renvoi(m[1], m[2])); continue; }
  if ((m = line.match(/^- (.*)$/))) { const owner = stack[indent / 2]; if (!owner) throw new Error('Point sans carte : ' + line); owner.pts.push(m[1]); continue; }
  throw new Error('Ligne non reconnue : ' + line);
}

// ---------- rendu ----------
const pad = (n) => ' '.repeat(n);
function renderNode(n, depth) {
  const p = pad(4 + depth * 2);
  const head = `<span class="term">${md(n.term)}</span>${n.rest ? ' ' + md(n.rest) : ''}`;
  const pts = n.pts.length ? `\n${p}  <ul class="pts">\n${n.pts.map((x) => `${p}    <li>${md(x)}</li>`).join('\n')}\n${p}  </ul>` : '';
  const subs = n.subs.map((s) => renderNode(s, depth + 1)).join('');
  const figs = n.figs.map((f) => `\n${p}  <figure class="fig">${f.svg}${f.cap ? `<figcaption>${md(f.cap)}</figcaption>` : ''}</figure>`).join('');
  const rv = n.renvois.map((r) => `\n${p}  <p class="renvoi">→ Voir aussi <a href="${r.href}">${esc(r.t)}</a> <span class="renvoi-ou">(${esc(r.ou)})</span></p>`).join('');
  if (depth === 0) {
    if (!n.pts.length) throw new Error(`La carte « ${n.term} » doit avoir au moins un point (-)`);
    return `\n  <div class="entry" id="${n.id}">\n    ${head}${pts.replace(/\n {4}/g, '\n    ')}${rv}${figs}${subs}\n  </div>\n  <div class="divider"></div>\n`;
  }
  return `\n${p}<div class="sub">\n${p}  ${head}${pts}${rv}${figs}${subs}\n${p}</div>`;
}

let body = '';
let curPart = null;
for (const s of sections) {
  if (s.part.band && s.part !== curPart) body += `\n<div class="partband" style="--pc:${s.part.style.c}">${md(s.part.titre)}</div>\n`;
  curPart = s.part;
  const st = s.part.style;
  body += `\n  <section id="${s.id}" style="--accent:${st.c};--accent-soft:${st.soft}">\n  <div class="hdr">${md(s.hdr)}</div>\n  <div class="rule"></div>\n  <h1>${md(s.titre)}</h1>\n` +
    (s.sub2 ? `  <div class="sub2">${md(s.sub2)}</div>\n` : '');
  for (const it of s.items) {
    body += it.type === 'wash' ? `\n  <div class="wash"><h2>${md(it.titre)}</h2></div>\n` : renderNode(it, 0);
  }
  body = body.replace(/\n  <div class="divider"><\/div>\n$/, '\n');
  body += '\n  </section>\n';
}

// index
const IDX = {
  acteurs: { titre: 'Acteurs', color: '#1E7A4C', pre: 'act', cls: 'person' },
  chiffres: { titre: 'Chiffres clés', color: '#B8911F', pre: 'chf', cls: 'chiffre' },
  espaces: { titre: 'Échelles &amp; espaces', color: '#7A4C9C', pre: 'esp', cls: 'place' },
};
const allCards = new Set(sections.flatMap((s) => s.items.filter((i) => i.type === 'entry').map((i) => i.id)));
let idxHtml = '';
const idxIds = {};
for (const [k, conf] of Object.entries(IDX)) {
  const d = index[k];
  if (!d) continue;
  idxHtml += `<section id="${k}">\n<h1 class="idxh1biglex" style="color:${conf.color};border-color:${conf.color}">${conf.titre}</h1>\n` + (d.sub2 ? `<div class="sub2">${md(d.sub2)}</div>\n` : '');
  for (const g of d.groups) {
    idxHtml += `<h3 class="idxgrp">${md(g.titre)}</h3>\n<div class="idxgrid">\n`;
    for (const it of g.items) {
      const id = uniq(`${conf.pre}-${slug(plain(it.nom))}`);
      idxIds[k] = idxIds[k] || [];
      idxIds[k].push({ id, nom: plain(it.nom), loc: g.court });
      if (it.carte && !allCards.has(it.carte)) {
        const near = [...allCards].find((c) => c.startsWith(it.carte) || it.carte.startsWith(c));
        if (!near) throw new Error(`Index « ${it.nom} » : carte inconnue #${it.carte}\nCartes : ${[...allCards].join(', ')}`);
        it.carte = near;
      }
      const name = `<span class="${conf.cls}">${md(it.nom)}</span>`;
      idxHtml += `<div id="${id}">${it.carte ? `<a href="#${it.carte}">${name}</a>` : name} — ${md(it.desc)}</div>\n`;
    }
    idxHtml += '</div>\n';
  }
  idxHtml += '</section>\n\n';
}

// lexique
const coll = (a, b) => strip(a.t).replace(/^[«\s]+/, '').localeCompare(strip(b.t).replace(/^[«\s]+/, ''), 'fr', { sensitivity: 'base' });
const notions = [];
const walk = (n) => { notions.push({ t: plain(n.term), href: n.id || n.anchor, loc: n.loc }); n.subs.forEach(walk); };
sections.forEach((s) => s.items.filter((i) => i.type === 'entry').forEach(walk));
function lexBlock(id, titre, color, cls, list, phrase) {
  list.sort(coll);
  let html = `<section id="${id}">\n<h1 class="biglex" style="color:${color};border-color:${color}">${titre}</h1>\n<div class="sub2">${phrase}</div>\n<div class="lexcompact"><div class="lexcols">\n`;
  let letter = '';
  for (const it of list) {
    const L = strip(it.t).replace(/^[«"\s]+/, '')[0].toUpperCase();
    if (L !== letter) { letter = L; html += `<div class="lexletter">${L}</div>\n`; }
    html += `<div class="lexitem"><a href="#${it.href}"><span class="${cls}">${esc(it.t)}</span></a> <span class="loc">${esc(it.loc)}</span></div>\n`;
  }
  return html + '</div></div>\n</section>\n\n';
}
const acteurs = (idxIds.acteurs || []).map((x) => ({ t: x.nom, href: x.id, loc: x.loc }));
const espaces = (idxIds.espaces || []).map((x) => ({ t: x.nom, href: x.id, loc: x.loc }));
let lexHtml = lexBlock('lex-notions', 'Notions', '#1C5FA8', 'lex-notion', notions, `${notions.length} notions et concepts du cours, classés A à Z.`);
if (acteurs.length) lexHtml += lexBlock('lex-auteurs', 'Auteurs', '#1E7A4C', 'lex-auteur', acteurs, `${acteurs.length} acteurs — dirigeants, penseurs, organisations — classés A à Z.`);
if (espaces.length) lexHtml += lexBlock('lex-echelles', 'Échelles &amp; lieux', '#7A4C9C', 'lex-echelle', espaces, `${espaces.length} espaces et échelles géographiques, classés A à Z.`);

// barre du haut
const nav = [`<span class="grp-idx"><a href="#lex-notions">Lexique</a></span>`];
if (sections.some((s) => s.id === 'intro')) nav.push('<a href="#intro">Introduction</a>');
const partNums = [...new Set(sections.filter((s) => s.part.band).map((s) => s.part.num))];
for (const pn of partNums) nav.push(`<span class="grp-${pn}">${sections.filter((s) => s.part.num === pn).map((s) => `<a href="#${s.id}">${s.code}</a>`).join(' ')}</span>`);
nav.push(`<span class="grp-idx">${Object.keys(IDX).filter((k) => index[k]).map((k) => `<a href="#${k}">${{ acteurs: 'Acteurs', chiffres: 'Chiffres', espaces: 'Échelles' }[k]}</a>`).join(' ')}</span>`);

const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(meta.titre)} — Fiches cartes</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&display=swap" rel="stylesheet">
<style>
${fs.readFileSync(path.join(ROOT, 'outils', 'modele', 'fiche.css'), 'utf8')}</style>
</head>
<body>

<nav class="topbar">
  <b>${esc(meta.court)}<span class="som"> — sommaire</span></b>
  ${nav.join('\n  ')}
</nav>

<div class="page">

  <div class="masthead">
    <h0>${md(meta.titre)}</h0>
    <p class="tagline">${md(meta['sous-titre'] || 'Fiches cartes de révision — organisées selon le plan du cours, en points clés')}</p>
    <div class="introbox">
      <p class="introbox-title">Ce que pose l'introduction du cours</p>
      <p>${md(meta.intro || '')}</p>
    </div>
    <div class="legend">
      <span><i style="background:var(--cyan)"></i>notion</span>
      <span><i style="background:var(--tag)"></i>date / événement-repère</span>
      <span><i style="background:var(--person)"></i>acteur (pays, personne, organisation, opinion)</span>
      <span><i style="background:var(--place)"></i>échelle / espace</span>
      <span><i style="background:var(--gold)"></i>chiffre clé</span>
    </div>
  </div>


<div class="partband idxband">Lexique alphabétique
    <span class="sub">Nom ou notion &rarr; son emplacement dans le dossier. Cliquez pour y aller directement ; pour les portraits complets des acteurs, les chiffres clés et les descriptions détaillées, voir plus bas les sections Acteurs / Chiffres / Échelles.</span>
</div>

${lexHtml}${body}
 <div class="partband idxband">Index de révision
    <span class="sub">Acteurs, chiffres clés et échelles/espaces du cours — cliquez un nom pour revenir à sa fiche.</span>
</div>
${idxHtml}</div>

<script>
${fs.readFileSync(path.join(ROOT, 'outils', 'modele', 'fiche.js'), 'utf8')}</script>

</body>
</html>
`;
const out = path.join(ROOT, 'cours', path.basename(src).replace(/\.txt$/, '.html'));
fs.writeFileSync(out, html);
const nbCartes = sections.reduce((n, s) => n + s.items.filter((i) => i.type === 'entry').length, 0);
console.log(`✓ ${path.relative(ROOT, out)} : ${nbCartes} cartes, ${notions.length} notions, ${acteurs.length} acteurs, ${espaces.length} lieux`);
