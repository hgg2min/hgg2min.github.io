// Construit le site à partir des fiches du dossier « cours/ », de « programme.json » et de « essentiel.json ».
// Usage : node outils/build.mjs   → génère le dossier « _site/ »
// Les PDF demandent en plus Playwright (Chromium) et pdftotext ; sans eux, le reste du site est construit quand même.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COURS = path.join(ROOT, 'cours');
const OUT = path.join(ROOT, '_site');
const TPL = path.join(ROOT, 'outils', 'gabarits');

// Générateur de PDF (navigateur Chromium via Playwright) : facultatif en local, toujours présent en ligne
let playwright = null;
try { playwright = createRequire(import.meta.url)('playwright'); } catch { console.warn('⚠ Playwright absent : les PDF ne seront pas générés.'); }
const HAS_PDF = !!playwright;
const pdfName = (file) => file.replace(/\.html$/i, '.pdf');

const programme = JSON.parse(fs.readFileSync(path.join(ROOT, 'programme.json'), 'utf8'));

// ---------- utilitaires texte ----------
const ENT = { nbsp: ' ', ndash: '–', mdash: '—', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  rarr: '→', larr: '←', hellip: '…', laquo: '«', raquo: '»', middot: '·', eacute: 'é', egrave: 'è',
  agrave: 'à', ccedil: 'ç', rsquo: '’', lsquo: '‘', times: '×', deg: '°', euro: '€' };
function decode(s) {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? m);
}
const text = (html) => decode(html.replace(/<[^>]+>/g, '')).replace(/[‑]/g, '-').replace(/\s+/g, ' ').trim();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[«»"“”()]/g, '').replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

// ---------- lecture des fiches ----------
const FICHE_RE = /^M(\d+)-T(\d+)-C(\d+)-([a-z0-9-]+)\.html$/i;
const fiches = [];
const ignores = [];

for (const file of fs.readdirSync(COURS).sort()) {
  if (!file.toLowerCase().endsWith('.html')) { if (!file.startsWith('.')) ignores.push({ file, raison: "ce n'est pas un fichier .html" }); continue; }
  const m = file.match(FICHE_RE);
  if (!m) { ignores.push({ file, raison: 'nom mal formé (attendu : M1-T1-C5-nom-de-la-fiche.html, sans espace ni accent)' }); continue; }
  const html = fs.readFileSync(path.join(COURS, file), 'utf8');
  const [, mod, th, ch] = m.map((x, i) => (i > 0 && i < 4 ? +x : x));
  const h0 = html.match(/<h0[^>]*>([\s\S]*?)<\/h0>/i);
  const title = html.match(/<title>([\s\S]*?)<\/title>/i);
  const titre = h0 ? text(h0[1]) : title ? text(title[1]).split(' — ')[0] : file;
  const tag = html.match(/<p class="tagline">([\s\S]*?)<\/p>/i);
  const introM = html.match(/<div class="introbox">([\s\S]*?)<\/div>/i);
  let intro = '';
  if (introM) {
    const ps = [...introM[1].matchAll(/<p(?: class="([^"]*)")?>([\s\S]*?)<\/p>/g)].filter((p) => p[1] !== 'introbox-title');
    intro = ps.map((p) => text(p[2])).join(' ');
  }

  // Descriptions de l'index (acteurs / chiffres / espaces) : <div id="act-…">…</div> sur une ligne
  const desc = {};
  for (const d of html.matchAll(/<div id="((?:act|esp|chf)-[^"]+)">([\s\S]*?)<\/div>\s*\n/g)) {
    const t = text(d[2]);
    const i = t.indexOf(' — ');
    desc[d[1]] = { nom: i > 0 ? t.slice(0, i) : t, texte: i > 0 ? t.slice(i + 3) : '' };
  }
  // Cartes du cours : <div class="entry" id="…"><span class="term">…</span> … <li>…</li>
  const entries = {};
  for (const e of html.matchAll(/<div class="entry" id="([^"]+)">\s*([\s\S]*?)<ul class="pts">\s*<li>([\s\S]*?)<\/li>/g)) {
    entries[e[1]] = { titre: text(e[2]), point: text(e[3]) };
  }
  // Lexique de la fiche
  const lex = [];
  for (const l of html.matchAll(/<div class="lexitem"><a href="#([^"]+)"><span class="lex-(\w+)">([\s\S]*?)<\/span><\/a>\s*(?:<span class="loc">([\s\S]*?)<\/span>)?/g)) {
    lex.push({ ancre: l[1], cat: l[2], terme: text(l[3]), loc: l[4] ? text(l[4]) : '' });
  }
  // Chiffres clés (section #chiffres)
  for (const [id, d] of Object.entries(desc)) {
    if (id.startsWith('chf-')) lex.push({ ancre: id, cat: 'chiffre', terme: d.nom, loc: 'Chiffres clés' });
  }
  const nbCartes = Object.keys(entries).length;
  // titre court pour les étiquettes (lexique) : la partie avant « : »
  const court = titre.split(' : ')[0];
  // Plan de la fiche (parties I., II. → sous-parties A., B. → cartes) : sert aux cartes mentales toutes faites
  const plan = [];
  let part = null, sub = null;
  for (const t of html.matchAll(/<div class="partband[^"]*"(?: style="[^"]*background:([^;"]+)[^"]*")?>([\s\S]*?)(?:<span class="sub">[\s\S]*?<\/span>)?\s*<\/div>|<h1>([\s\S]*?)<\/h1>|<div class="entry" id="([^"]+)">/g)) {
    if (t[2] !== undefined) {
      const tt = text(t[2]);
      part = /^[IVX]+\./.test(tt) ? { t: tt, c: (t[1] || '').trim(), subs: [] } : null;
      sub = null;
      if (part) plan.push(part);
    } else if (t[3] !== undefined) {
      if (part) { sub = { t: text(t[3]), ids: [] }; part.subs.push(sub); }
    } else if (part) {
      if (!sub) { sub = { t: '', ids: [] }; part.subs.push(sub); }
      sub.ids.push(t[4]);
    }
  }
  // Cours d'économie (thème marqué « matiere: eco » dans programme.json) : « Éco · » devant le nom court
  const thInfo = programme.modules.find((x) => x.num === mod)?.themes.find((x) => x.num === th);
  const eco = thInfo?.matiere === 'eco';
  fiches.push({ file, mod, th, ch, eco, slug: m[4], titre, court: eco ? `Éco · ${court}` : court, tagline: tag ? text(tag[1]) : '', intro, html, desc, entries, lex, nbCartes, plan });
}

// ---------- l'essentiel de chaque chapitre (essentiel.json) ----------
// Une seule catégorie : les éléments les plus importants, rangés par type.
// Chaque élément devient une flashcard : recto « q », verso « r » (écrits dans le fichier, ou tirés de la fiche).
let essentiel = {};
try { essentiel = JSON.parse(fs.readFileSync(path.join(ROOT, 'essentiel.json'), 'utf8')); } catch { console.warn('⚠ essentiel.json absent ou illisible'); }
const ESS_GROUPS = [
  { k: 'citations', label: 'Citations', c: '#B3372C' },
  { k: 'definitions', label: 'Définitions', c: '#1C5FA8' },
  { k: 'oeuvres', label: 'Auteurs & œuvres', c: '#7A4C9C' },
  { k: 'notions', label: 'Notions', c: '#0F7A82' },
  { k: 'acteurs', label: 'Acteurs', c: '#3BA36A' },
  { k: 'dates', label: 'Dates', c: '#C2410C' },
  { k: 'chiffres', label: 'Chiffres clés', c: '#9C7A1E' },
  { k: 'echelles', label: 'Échelles & lieux', c: '#C23B82' },
];
const FLASH = ['citations', 'definitions', 'oeuvres', 'dates', 'chiffres'];   // apprenables par cœur → flashcards
for (const f of fiches) {
  const src = essentiel[f.file] || {};
  f.ess = [];
  f.essIds = new Set();
  for (const g of ESS_GROUPS) {
    const items = [];
    for (const it of src[g.k] || []) {
      const en = f.entries[it.id], d = f.desc[it.id];
      if (!en && !d) { console.warn(`⚠ Essentiel introuvable dans ${f.file} : ${it.id}`); continue; }
      let q = it.q, r = it.r;
      if (!q) {
        if (en) { q = en.titre; r = en.point; }
        else if (it.id.startsWith('chf-')) { q = d.texte.split(' ; ')[0].replace(/^./, (c) => c.toUpperCase()); r = d.nom; }   // chiffre : on part du sens, on retrouve le chiffre
        else { q = d.nom; r = d.texte; }
      }
      const lx = f.lex.find((l) => l.ancre === it.id);
      const loc = lx && /^(Intro|I|II|III|IV|V)/.test(lx.loc) ? lx.loc : '';
      items.push({ id: it.id, q, r, w: it.pourquoi || '', loc, ...(it.pieges && it.pieges.length ? { p: it.pieges } : {}) });
      f.essIds.add(it.id);
    }
    if (items.length) f.ess.push({ ...g, items });
  }
  f.essCount = f.ess.reduce((n, g) => n + g.items.length, 0);
}

// ---------- lexique général ----------
const CATS = {
  notion: { label: 'Notion', pluriel: 'Notions' },
  auteur: { label: 'Acteur', pluriel: 'Acteurs & auteurs' },
  echelle: { label: 'Lieu', pluriel: 'Échelles & lieux' },
  chiffre: { label: 'Chiffre', pluriel: 'Chiffres clés' },
};
const lexMap = new Map();
for (const f of fiches) {
  for (const l of f.lex) {
    const cat = CATS[l.cat] ? l.cat : 'notion';
    const key = cat + '|' + norm(l.terme);
    let e = lexMap.get(key);
    if (!e) {
      e = { t: l.terme.replace(/^«\s*|\s*»$/g, ''), c: cat, d: '', v: '', o: [] };
      lexMap.set(key, e);
    }
    if (f.essIds.has(l.ancre)) {
      const en = f.entries[l.ancre];
      if (!en || norm(en.titre).startsWith(norm(e.t)) || norm(e.t).startsWith(norm(en.titre))) e.s = 1;
    }
    if (!e.d) {
      const d = f.desc[l.ancre];
      const en = f.entries[l.ancre];
      if (d && d.texte) e.d = d.texte;
      else if (en) {
        if (norm(en.titre).startsWith(norm(e.t)) || norm(e.t).startsWith(norm(en.titre))) e.d = en.point;
        else e.v = en.titre;
      }
    }
    if (!e.o.some((o) => o.f === f.file && o.a === l.ancre)) {
      e.o.push({ f: f.file, a: l.ancre, l: l.loc, n: `M${f.mod}·T${f.th}·${f.ch}`, ti: f.court });
    }
  }
}
const lexique = [...lexMap.values()].sort((a, b) => norm(a.t).localeCompare(norm(b.t), 'fr'));

// ---------- écriture ----------
const ordered = [...fiches].sort((a, b) => a.mod - b.mod || a.th - b.th || a.ch - b.ch);
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ['cours', 'telechargements', 'assets', 'assets/parcours']) fs.mkdirSync(path.join(OUT, d), { recursive: true });
const ASSETS = path.join(ROOT, 'outils', 'assets');
const asset = (name) => fs.readFileSync(path.join(ASSETS, name), 'utf8');
fs.copyFileSync(path.join(ASSETS, 'site.css'), path.join(OUT, 'assets', 'site.css'));
for (const n of ['icone-192.png', 'icone-512.png', 'icone-180.png', 'icone-32.png', 'icone-64.png', 'icone.svg', 'logo.svg', 'logo-inverse.svg', 'logo-cercle.svg']) fs.copyFileSync(path.join(ASSETS, n), path.join(OUT, 'assets', n));

for (const n of fs.readdirSync(path.join(ASSETS, 'parcours'))) fs.copyFileSync(path.join(ASSETS, 'parcours', n), path.join(OUT, 'assets', 'parcours', n));

const site = programme.site;
// Numéro de version de la feuille de style : force les navigateurs à recharger la nouvelle version
const CSS_V = createHash('sha1').update(asset('site.css')).digest('hex').slice(0, 8);
const THEME = `<script>\n${asset('theme.js')}</script>\n<script>\n${asset('rang.js')}</script>\n<script>\n${asset('ds.js')}</script>\n<script>\n${asset('focus.js')}</script>\n<script>\n${asset('gestes.js')}</script>\n<script>\n${asset('roulette.js')}</script>\n<script>\n${asset('icones.js')}</script>\n<script>\n${asset('recherche.js')}</script>\n`;
// Menu latéral : plan du site commun à toutes les pages
const MOD_COLORS = ['#1E7A4C', '#1C5FA8', '#7A4C9C', '#B3372C'];
const NAV_DATA = {
  // barre du haut : accueil, encyclopédie (lexique + dates), outils de révision
  pages: [
    { href: 'index.html', t: 'Accueil', i: 'home' },
    { href: 'lexique.html', t: 'Encyclopédie', i: 'book' },
    { href: 'reviser.html', t: 'Outils de révision', i: 'tools' },
  ],
  // pages rangées dans « Outils de révision » (menu ☰ et page de choix)
  revision: [
    { href: 'progression.html', t: 'Tableau de bord', i: 'chart' },
    { href: 'revision.html', t: 'Flashcards', i: 'target' },
    { href: 'exercices.html#defi', t: 'Défi du jour', i: 'cal' },
    { href: 'quiz.html', t: 'Quiz (niveaux 1, 2, 3)', i: 'check' },
    { href: 'exercices.html#page-blanche', t: 'Page blanche', i: 'pen' },
    { href: 'exercices.html#seance', t: 'Séance d\'apprentissage', i: 'target' },
    { href: 'exercices.html#questions-de-cours', t: 'Questions de cours', i: 'pen' },
    { href: 'exercices.html#deux-minutes', t: 'Mode 2 minutes', i: 'cal' },
    { href: 'exercices.html#plan-dissertation', t: 'Plan de dissertation', i: 'pen' },
    { href: 'methode.html', t: 'Méthode de la dissertation', i: 'pen' },
    { href: 'exercices.html#ordres-de-grandeur', t: 'Ordre de grandeur', i: 'chart' },
    { href: 'kholles.html', t: 'Khôlles & annales', i: 'mic' },
    { href: 'frises.html', t: 'Frises chronologiques', i: 'timeline' },
    { href: 'placer.html', t: 'Placer (frise et carte)', i: 'globe' },
    { href: 'carte-mentale.html', t: 'Cartes mentales', i: 'map' },
    { href: 'globe.html', t: 'Globe (axes et batailles)', i: 'globe' },
    { href: 'essentiel.html', t: "L'essentiel", i: 'star' },
  ],
  outils: [{ href: 'verification.html', t: 'Vérification des fiches', i: 'check' }],
};
// les polices viennent de fonts.gstatic.com : connexion ouverte d'avance (gagne ~100-300 ms au premier affichage)
const PRECO = (m) => '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' + m;
// version des icônes dans l'adresse : Safari et l'écran d'accueil reprennent le nouveau logo dès qu'il change
const ICON_V = createHash('md5').update(fs.readFileSync(path.join(ASSETS, 'icone-180.png'))).update(fs.readFileSync(path.join(ASSETS, 'logo.svg'))).digest('hex').slice(0, 8);
const NAV = (base, here) => `<link rel="manifest" href="${base}manifest.webmanifest?v=${ICON_V}">\n<link rel="icon" href="${base}assets/icone.svg?v=${ICON_V}" type="image/svg+xml">\n<link rel="icon" href="${base}assets/icone-32.png?v=${ICON_V}" type="image/png" sizes="32x32">\n<link rel="icon" href="${base}assets/icone-64.png?v=${ICON_V}" type="image/png" sizes="64x64">\n<link rel="apple-touch-icon" sizes="180x180" href="${base}assets/icone-180.png?v=${ICON_V}">\n<meta name="theme-color" content="#1C1C1A">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<script>window.HGG_NAV = ${JSON.stringify(NAV_DATA).replace(/</g, '\\u003c')}; window.HGG_BASE = '${base}'; window.HGG_HERE = '${here}';</script>\n<script>\n${asset('nav.js')}</script>\n<script>\n${asset('signaler.js')}</script>\n<script type="module">\n${asset('sync.js')}</script>\n`;
const tpl = (name, vars, here = name === 'accueil.html' ? 'index.html' : name) => fs.readFileSync(path.join(TPL, name), 'utf8')
  .replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '')
  .replace('</head>', THEME + NAV('', here) + '</head>')
  .replace('href="assets/site.css"', `href="assets/site.css?v=${CSS_V}"`)
  .replace(/<link[^>]*fonts\.googleapis\.com\/css2/, PRECO);

// Fiches : version « téléchargement » (fiche d'origine + affichage téléphone + mise en page d'impression)
// et version « lecture en ligne » (la même + barres de navigation, fiches des noms, essentiels)
const PRINT_CSS = `\n<style>\n${asset('telephone.css')}${asset('impression.css')}</style>\n`;
const PRINT_JS = `\n<script>\n${asset('impression.js')}</script>\n`;
const withPrint = (h) => {
  if (!/name="viewport"/i.test(h)) h = h.replace(/<meta charset="utf-8">/i, '$&\n<meta name="viewport" content="width=device-width, initial-scale=1">');
  return h.replace('</head>', PRINT_CSS + '</head>').replace('</body>', PRINT_JS + '</body>');
};
// complément de chaque article (chevron dans la fiche en ligne) : seulement la version « long », rédigée pour compléter l'article sans le répéter
const STOP = new Set('alors aussi autre autres avec avoir bien cela celle celles celui ceux cette ces dans depuis deux donc dont elle elles encore entre est etre fait faire font leur leurs lors mais meme moins tous tout toute toutes plus pour quand que qui sans selon sont sous suite tres une avant apres comme ainsi enfin elle ils son ses sur par pas peu ont'.split(' '));
const words = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/<[^>]+>/g, ' ').match(/[a-z0-9]{4,}/g) || [];
const explFiche = (f) => {
  let E = {}; try { E = JSON.parse(fs.readFileSync(path.join(ROOT, 'explications', f.file.replace(/\.html$/, '.json')), 'utf8')); } catch { return {}; }
  const o = {};
  for (const [id, e] of Object.entries(E)) {
    if (id.startsWith('_') || !e || !e.long) continue;
    const c = e.long.contexte || '', x = e.long.fonctionnement || '';
    if (!c && !x) continue;
    o[id] = { k: e.type || 'notion', c, f: x };
    // contrôle : une phrase du complément ne doit pas redire l'article (même partiellement)
    const at = f.html.indexOf(`<div class="entry" id="${id}"`);
    if (at < 0) { console.warn(`⚠ explications/${f.file.replace(/\.html$/, '.json')} : article ${id} introuvable`); continue; }
    const body = f.html.slice(at, f.html.indexOf('<div class="divider">', at) >>> 0 || undefined);
    const bw = new Set(words(decode(body))), bt = decode(body.replace(/<[^>]+>/g, ' ')).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    for (const ph of (c + ' ' + x).replace(/\*/g, '').split(/(?<=[.!?…])\s+/)) {
      const w = words(ph).filter((y) => !STOP.has(y)); if (w.length < 5) continue;
      const share = w.filter((y) => bw.has(y)).length / w.length;
      const raw = ph.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
      let seq = ''; for (let i = 0; i + 4 <= raw.length; i++) { const g = raw.slice(i, i + 4).join(' '); if (g.length > 14 && bt.includes(' ' + g + ' ')) { seq = g; break; } }
      if (share >= 0.5 || seq) console.warn(`⚠ redite possible (${f.court || f.file} #${id}) : « ${ph.slice(0, 90)}… »${seq ? ` [« ${seq} »]` : ''} ${Math.round(share * 100)} % de mots communs`);
    }
  }
  return o;
};
const READ = `<style>\n${asset('lecture.css')}</style>\n<script>\n${asset('lecture.js')}</script>\n`;
const dock = (f) => `
<nav id="hgg-dock" aria-label="Navigation du site">
  ${HAS_PDF ? `<a class="dl" href="../telechargements/${pdfName(f.file)}" download title="Télécharger la fiche en PDF (prête à imprimer)">⬇ PDF</a>` : ''}
  <a class="dl" href="../telechargements/${f.file}" download title="Télécharger la fiche en HTML (interactive, s'ouvre dans le navigateur)">⬇ HTML</a>
</nav>
<script>window.HGG_ESS = ${JSON.stringify({ file: f.file, ids: [...f.essIds].filter((id) => f.entries[id]), flash: [...new Set(f.ess.filter((g) => FLASH.includes(g.k)).flatMap((g) => g.items.map((it) => it.id)))].filter((id) => f.entries[id]) })};</script>
<script>window.HGG_EXPL = ${JSON.stringify(explFiche(f)).replace(/</g, '\\u003c')};</script>
${READ}`;
for (const f of fiches) {
  const h = withPrint(f.html);
  fs.writeFileSync(path.join(OUT, 'telechargements', f.file), h);
  fs.writeFileSync(path.join(OUT, 'cours', f.file), h.replace(/<link[^>]*fonts\.googleapis\.com\/css2/, PRECO).replace('</head>', THEME + NAV('../', `cours/${f.file}`) + '</head>').replace('</body>', dock(f) + '</body>'));
}

// Accueil
const lexCount = (f) => f.lex.filter((l) => l.cat !== 'chiffre').length;
let modulesHtml = '';
let navHtml = '';
for (const mod of programme.modules) {
  navHtml += `<a href="#m${mod.num}">Module ${mod.num}</a>`;
  let themesHtml = '';
  let nbMod = 0;
  const soon = [];   // thèmes sans aucune fiche : une seule ligne compacte « À venir » au lieu de grands cadres vides
  // Thèmes « en parallèle » (cours d'économie) : petite bande rangée sous les cartes du thème d'HGG qu'ils accompagnent
  const paralleles = mod.themes.filter((th) => th.parallele && fiches.some((f) => f.mod === mod.num && f.th === th.num));
  const ecoOf = (hggTh, c) => paralleles.filter((p) => p.parallele.theme === hggTh).flatMap((p) => Object.entries(p.parallele.chapitres)
    .filter(([, v]) => v.hgg.includes(c)).map(([n]) => ({ p, n: +n, f: fiches.find((f) => f.mod === mod.num && f.th === p.num && f.ch === +n) })));
  const ecoBand = (hggTh) => paralleles.filter((p) => p.parallele.theme === hggTh).map((p) => {
    const par = p.parallele;
    const hggF = (n) => fiches.find((f) => f.mod === mod.num && f.th === hggTh && f.ch === n);
    const items = Object.entries(par.chapitres).map(([n, v]) => {
      const f = fiches.find((x) => x.mod === mod.num && x.th === p.num && x.ch === +n);
      const vis = v.hgg.map((c) => { const h = hggF(c); return h ? `<a href="cours/${h.file}">${c}. ${esc(h.court)}</a>` : `${c}`; }).join(' · ');
      // position dans la colonne du chapitre d'HGG de la même époque (écran large) : colonne, rangée, largeur
      const col = Math.min(...v.hgg);
      const row = Object.entries(par.chapitres).filter(([m, w]) => +m < +n && Math.min(...w.hgg) === col).length + 1;
      const span = ` style="--col:${col};--row:${row};--span:${v.hgg.length}"`;
      if (!f) return `
          <div class="eco-card todo" id="eco-${p.num}-${n}"${span}><div class="eco-top"><span class="eco-n">Éco ${n}</span><span class="eco-ep">${esc(v.epoque)}</span><span class="badge">À venir</span></div>
            <h5>${esc(v.titre || 'Chapitre ' + n)}</h5><p class="eco-par">↔ HGG ${vis}</p></div>`;
      return `
          <article class="eco-card" id="eco-${p.num}-${n}"${span}><div class="eco-top"><span class="eco-n">Éco ${n}</span><span class="eco-ep">${esc(v.epoque)}</span></div>
            <h5><a href="cours/${f.file}">${esc(f.titre)}</a></h5>
            <p class="eco-par">↔ HGG ${vis}</p>
            <div class="eco-act"><a class="btn primary" href="cours/${f.file}">Lire</a>${HAS_PDF ? `<a class="btn" href="telechargements/${pdfName(f.file)}" download title="Prête à imprimer">PDF</a>` : ''}<span class="stats">${f.nbCartes} cartes</span></div>
          </article>`;
    }).join('');
    return `
        <div class="eco-band" id="m${mod.num}-t${p.num}">
          <div class="eco-head"><span class="eco-tag">Éco</span><b>${esc(par.titre || p.titre)}</b><span class="eco-th">Thème ${p.num} · ${esc(p.titre)}</span><span class="eco-sub">${esc(par.sousTitre || '')}</span></div>
          <div class="eco-grid" style="--cols:${Math.max(...fiches.filter((f) => f.mod === mod.num && f.th === hggTh).map((f) => f.ch), 0)}">${items}</div>
        </div>`;
  }).join('');
  for (const th of mod.themes) {
    if (th.parallele && paralleles.includes(th)) continue;
    if (!fiches.some((f) => f.mod === mod.num && f.th === th.num)) { soon.push(th); continue; }
    const fs_ = fiches.filter((f) => f.mod === mod.num && f.th === th.num).sort((a, b) => a.ch - b.ch);
    nbMod += fs_.length;
    const max = Math.max(th.nbChapitres || 0, ...fs_.map((f) => f.ch), 0);
    let cards = '';
    for (let c = 1; c <= max; c++) {
      const f = fs_.find((x) => x.ch === c);
      if (f) {
        cards += `
        <article class="card">
          <div class="card-top"><span class="num">${c}${th.nbChapitres ? ` / ${th.nbChapitres}` : ''}</span><span class="badge ok">Prête</span></div>
          <h4><a href="cours/${f.file}">${esc(f.titre)}</a></h4>
          <p class="stats">${f.nbCartes} cartes · ${lexCount(f)} termes au lexique</p>
          ${f.essCount ? `<a class="ess-link" href="essentiel.html#f-${f.slug}">◎ L'essentiel du chapitre (${f.essCount})</a>` : ''}
          ${ecoOf(th.num, c).map((e) => `<a class="eco-chip" href="#eco-${e.p.num}-${e.n}" title="Cours d'économie de la même époque">Éco ${e.n} · ${esc(e.p.parallele.chapitres[e.n].epoque)}</a>`).join('')}
          <div class="actions">
            <a class="btn primary" href="cours/${f.file}">Lire</a>
            ${HAS_PDF ? `<a class="btn" href="telechargements/${pdfName(f.file)}" download title="Prête à imprimer">⬇ PDF</a>` : ''}
            <a class="btn" href="telechargements/${f.file}" download title="Interactive, s'ouvre dans le navigateur">⬇ HTML</a>
          </div>
        </article>`;
      } else {
        cards += `
        <div class="card todo">
          <div class="card-top"><span class="num">${c}${th.nbChapitres ? ` / ${th.nbChapitres}` : ''}</span><span class="badge">À venir</span></div>
          <h4>Sous-chapitre ${c}</h4>
          <p class="desc">La fiche apparaîtra ici dès qu'elle sera prête.</p>
        </div>`;
      }
    }
    if (!max) cards = `<div class="card todo wide"><p class="desc">Aucune fiche pour l'instant.</p></div>`;
    themesHtml += `
      <div class="theme" id="m${mod.num}-t${th.num}">
        <h3><span class="tnum">Thème ${th.num}</span> ${esc(th.titre)}</h3>
        ${th.points?.length ? `<details class="points"><summary>Au programme officiel</summary><ul>${th.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></details>` : ''}
        <div class="grid${paralleles.some((p) => p.parallele.theme === th.num) ? ' with-eco' : ''}" style="--cols:${max}">${cards}</div>${ecoBand(th.num)}
      </div>`;
  }
  if (soon.length) themesHtml += `
      <div class="soon"><span class="lt">${nbMod ? 'À venir dans ce module' : 'À venir'}</span><ul>${soon.map((th) => `<li id="m${mod.num}-t${th.num}"><details><summary><span class="tnum">Thème ${th.num}</span> ${esc(th.titre)}</summary>${th.points?.length ? `<ul>${th.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</details></li>`).join('')}</ul></div>`;
  modulesHtml += `
    <section class="module m${mod.num}${nbMod ? '' : ' empty'}" id="m${mod.num}">
      <div class="mhead"><span class="mnum">Module ${mod.num}</span><span class="mcount">${nbMod ? `${nbMod} fiche${nbMod > 1 ? 's' : ''}` : 'bientôt'}${(() => { const n = fiches.filter((f) => f.mod === mod.num && f.eco).length; return n ? ` · ${n} en éco` : ''; })()}</span></div>
      <h2>${esc(mod.titre)}</h2>
      ${themesHtml}
    </section>`;
}
// Carte d'avancement : une rangée par module, un groupe de cases par thème
let progress = '';
for (const mod of programme.modules) {
  const groups = mod.themes.map((th) => {
    const fs_ = fiches.filter((f) => f.mod === mod.num && f.th === th.num);
    const n = Math.max(th.nbChapitres || th.points?.length || 1, ...fs_.map((f) => f.ch));
    let cells = '';
    for (let c = 1; c <= n; c++) {
      const f = fs_.find((x) => x.ch === c);
      cells += f ? `<a href="cours/${f.file}" title="Thème ${th.num} · n°${c} : ${esc(f.titre)}" aria-label="${esc(f.titre)}"></a>`
        : `<span title="Thème ${th.num} · n°${c} : à venir"></span>`;
    }
    return `<div class="cells" title="Thème ${th.num} : ${esc(th.titre)}">${cells}</div>`;
  }).join('');
  const nb = fiches.filter((f) => f.mod === mod.num).length;
  progress += `<div class="maprow m${mod.num}"><a class="lab" href="#m${mod.num}">Module ${mod.num}<small>${nb} fiche${nb > 1 ? 's' : ''}</small></a><div class="themes">${groups}</div></div>`;
}
const nbTermes = lexique.filter((e) => e.c !== 'chiffre').length;
// « Mes cours » en haut de l'accueil : chaque fiche, à lire ou à télécharger, sans descendre dans la page
const coursHtml = [...fiches].sort((a, b) => a.mod - b.mod || a.th - b.th || a.ch - b.ch).map((f) => `
      <li style="--c:var(--m${f.mod})"><a class="cl" href="cours/${f.file}"><span class="n">${f.eco ? 'É' + f.ch : f.ch}</span><span class="t">${esc(f.court || f.titre)}</span></a>` +
  `${HAS_PDF ? `<a class="dl" href="telechargements/${pdfName(f.file)}" download title="Télécharger le PDF (à imprimer)" aria-label="PDF : ${esc(f.court || f.titre)}">PDF</a>` : ''}<a class="dl" href="telechargements/${f.file}" download title="Télécharger la fiche interactive (HTML)" aria-label="HTML : ${esc(f.court || f.titre)}">HTML</a></li>`).join('');
fs.writeFileSync(path.join(OUT, 'index.html'), tpl('accueil.html', {
  TITRE: esc(site.titre), SOUSTITRE: esc(site.sousTitre), NAV: navHtml, MODULES: modulesHtml, PROGRESS: progress, COURS: coursHtml,
  NBFICHES: fiches.length, NBTERMES: nbTermes, NBCHIFFRES: lexique.length - nbTermes,
  DEBUT: esc(site.debutPrepa || ''), CONCOURS: esc(site.concours || ''),
  // termes du lexique pour les suggestions de la barre de recherche (tolérantes aux fautes)
  TERMES: JSON.stringify(lexique.filter((e) => e.o && e.o.length).map((e) => [e.t, `cours/${e.o[0].f}#${e.o[0].a}`, e.c])).replace(/</g, '\\u003c'),
}));

// ---------- aperçu des nouveautés, réservé au compte administrateur (voir sync.js) ----------
// L'accès aux fiches (outils/assets/parcours.js) : modules → frise des thèmes → voyage entre les chapitres.
// Les images et les repères viennent de parcours.json.
const parcours = JSON.parse(fs.readFileSync(path.join(ROOT, 'parcours.json'), 'utf8'));
const pcModules = programme.modules.map((mod) => {
  const de = (th) => fiches.filter((f) => f.mod === mod.num && f.th === th).sort((a, b) => a.ch - b.ch);
  // Thèmes « en parallèle » (cours d'économie) : leurs chapitres renvoient à ceux d'HGG de la même époque, et inversement
  const paralleles = mod.themes.filter((th) => th.parallele && de(th.num).length);
  const ecoOf = (hggTh, c) => paralleles.filter((p) => p.parallele.theme === hggTh).flatMap((p) => Object.entries(p.parallele.chapitres)
    .filter(([, v]) => v.hgg.includes(c)).map(([n, v]) => ({ h: `m${mod.num}-t${p.num}-c${n}`, t: `Éco ${n} · ${v.epoque}` })));
  const themes = mod.themes.map((th) => {
    const par = paralleles.includes(th) ? th.parallele : null;
    const liste = de(th.num);
    const r = parcours.themes[`${mod.num}-${th.num}`] || {};
    const total = par ? Object.keys(par.chapitres).length : Math.max(th.nbChapitres || 0, ...liste.map((f) => f.ch), 0);
    const chapitres = [];
    for (let c = 1; liste.length && c <= total; c++) {
      const f = liste.find((x) => x.ch === c), v = par?.chapitres[c];
      const vu = parcours.chapitres[`${mod.num}-${th.num}-${c}`] || {};
      const visuel = vu.visuel || 'globe';
      const titre = f ? f.titre : v?.titre || `Chapitre ${c}`;
      const liens = v
        ? v.hgg.flatMap((n) => { const h = de(par.theme).find((x) => x.ch === n); return h ? [{ h: `m${mod.num}-t${par.theme}-c${n}`, t: `↔ HGG ${n}. ${h.court}` }] : []; })
        : ecoOf(th.num, c);
      chapitres.push({
        n: c, titre, court: f?.court || v?.titre || `Chapitre ${c}`,
        epoque: vu.epoque || v?.epoque || '', visuel, courbe: visuel.startsWith('courbe-'),
        vue: vu.vue || [20, 10], legende: vu.legende || [], note: vu.note || '', lieux: vu.lieux || [], liens,
        ...(f ? {
          href: `cours/${f.file}`, html: `telechargements/${f.file}`, pdf: HAS_PDF ? `telechargements/${pdfName(f.file)}` : '',
          stats: par ? `${f.nbCartes} cartes` : `${f.nbCartes} cartes · ${lexCount(f)} termes au lexique`,
          ess: f.essCount ? { href: `essentiel.html#f-${f.slug}`, n: f.essCount } : null,
        } : { todo: true }),
      });
    }
    return {
      n: th.num, titre: par?.titre || th.titre, eco: !!par, nb: liste.length, total: par || th.nbChapitres ? total : 0,
      de: r.de || 0, a: r.a || 0, periode: r.periode || '', visuel: r.visuel || '', points: th.points || [], chapitres,
    };
  });
  const nb = fiches.filter((f) => f.mod === mod.num).length;
  const ev = parcours.modules[mod.num] || {};
  return { n: mod.num, titre: mod.titre, nb, evenement: ev.evenement || '', annee: ev.annee || '', photo: ev.photo || '', credit: ev.credit || '', themes };
});
const apercuModules = `<section class="pc" id="parcours" data-vue="modules">
  <div class="pc-tete wrap"><nav class="pc-fil" aria-label="Où tu es dans le programme"></nav><h2>Le programme</h2><p class="pc-sous"></p></div>
  <div class="pc-view"></div>
  <noscript><ul>${fiches.map((f) => `<li><a href="cours/${f.file}">${esc(f.titre)}</a></li>`).join('')}</ul></noscript>
</section>
<script id="parcours-data" type="application/json">${JSON.stringify({ modules: pcModules }).replace(/</g, '\\u003c')}</script>`;
fs.writeFileSync(path.join(OUT, 'apercu.html'), tpl('apercu.html', {
  TITRE: esc(site.titre), SOUSTITRE: esc(site.sousTitre), NAV: navHtml, MODULES: apercuModules, PARCOURS_CSS: asset('parcours.css'), PARCOURS_JS: asset('parcours.js'), PROGRESS: progress, COURS: coursHtml,
  NBFICHES: fiches.length, NBTERMES: nbTermes, NBCHIFFRES: lexique.length - nbTermes,
  DEBUT: esc(site.debutPrepa || ''), CONCOURS: esc(site.concours || ''),
  // termes du lexique pour les suggestions de la barre de recherche (tolérantes aux fautes)
  TERMES: JSON.stringify(lexique.filter((e) => e.o && e.o.length).map((e) => [e.t, `cours/${e.o[0].f}#${e.o[0].a}`, e.c])).replace(/</g, '\\u003c'),
}, 'index.html'));

// Lexique
fs.writeFileSync(path.join(OUT, 'lexique.html'), tpl('lexique.html', {
  TITRE: esc(site.titre), NBTERMES: lexique.length,
  DATA: JSON.stringify({ cats: CATS, items: lexique }).replace(/</g, '\\u003c'),
}));

// L'essentiel : chaque chapitre, ses éléments rangés par type, avec un mode révision
let essHtml = '';
for (const f of [...fiches].sort((a, b) => a.mod - b.mod || a.th - b.th || a.ch - b.ch)) {
  if (!f.essCount) continue;
  const tabs = f.ess.map((g) => `<a href="#f-${f.slug}-${g.k}" class="gt" style="background:${g.c}">${g.label} <b>${g.items.length}</b></a>`).join('');
  const groups = f.ess.map((g) => `
    <div class="grp" id="f-${f.slug}-${g.k}" style="--g:${g.c}">
      <div class="gh"><h3><span class="tag">${g.items.length}</span> ${g.label}</h3><button class="btn quiz" type="button" aria-pressed="false">Mode révision</button></div>
      <p class="score"></p>
      <ol class="elist">${g.items.map((e, k) => `
        <li class="eit" data-k="${f.file}#${e.id}"><span class="en">${k + 1}</span><div class="eb">
          <div class="et"><a href="cours/${f.file}#${e.id}">${esc(e.q)}</a>${e.loc ? `<span class="loc">${esc(e.loc)}</span>` : ''}</div>
          <div class="hide"><p class="ans">${esc(e.r)}</p>${e.w ? `<p class="why">${esc(e.w)}</p>` : ''}</div>
        </div></li>`).join('')}
      </ol>
    </div>`).join('');
  essHtml += `
  <section class="ess m${f.mod}" id="f-${f.slug}" data-file="${f.file}">
    <div class="ehead">
      <div><p class="where">Module ${f.mod} · Thème ${f.th} · n°${f.ch}</p><h2>${esc(f.titre)}</h2></div>
      <div class="etools"><a class="btn" href="revision.html">◎ Flashcards</a><a class="btn" href="cours/${f.file}">Lire la fiche</a></div>
    </div>
    <nav class="gtabs">${tabs}</nav>
    ${groups}
  </section>`;
}
fs.writeFileSync(path.join(OUT, 'essentiel.html'), tpl('essentiel.html', {
  TITRE: esc(site.titre), CONTENU: essHtml || '<p class="empty">Aucun essentiel pour l\'instant.</p>',
}));

// Espace révision : flashcards (répétition espacée façon Anki) sur l'essentiel de chaque chapitre
fs.writeFileSync(path.join(OUT, 'revision.html'), tpl('revision.html', {
  TITRE: esc(site.titre), REPRISE: asset('reprise.js'), SRS: asset('srs.js'),
  DATA: JSON.stringify({
    fiches: ordered.map((f) => ({ file: f.file, t: f.court, n: f.ch, m: f.mod, th: f.th })),
    groups: Object.fromEntries(ESS_GROUPS.map((g) => [g.k, { t: g.label, c: g.c }])),
    // seuls les éléments à restituer mot pour mot deviennent des flashcards (pas les notions, acteurs et lieux, à comprendre)
    cards: ordered.flatMap((f) => f.ess.filter((g) => FLASH.includes(g.k)).flatMap((g) => g.items.map((it, i) => ({ id: `${f.file}#${g.k}#${i}`, f: f.file, a: it.id, type: g.k, q: it.q, r: it.r })))),
  }).replace(/</g, '\\u003c'),
}));

// Placer : frise chronologique et carte (données dans placer.json, fond de carte dans outils/carte/monde.json)
{
  const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'placer.json'), 'utf8'));
  const MAP = JSON.parse(fs.readFileSync(path.join(path.dirname(TPL), 'carte', 'monde.json'), 'utf8'));
  const ids = new Set(MAP.countries.map((c) => c.id));
  // Article de la fiche lié à chaque élément (affiché après la réponse) : choisi automatiquement
  // d'après les mots du titre, ou imposé avec « a » (ancre de la carte) dans placer.json.
  const STOPW = new Set('les des une dans pour par sur aux avec de du la le et en au l d un est son ses'.split(' '));
  const toks = (t) => text(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 2 && !STOPW.has(w) && !/^\d+$/.test(w)).map((w) => w.replace(/(es|s|x|e)$/, ''));
  const blocks = {};
  for (const f of ordered) blocks[f.file] = f.html.split('<div class="entry" id="').slice(1).map((b) => {
    const id = b.slice(0, b.indexOf('"'));
    const body = b.slice(0, b.search(/<div class="divider">|<\/section>/) >>> 0 || undefined);
    const lis = [...body.replace(/<div class="sub">[\s\S]*?<\/div>/g, '').matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<\/?a\b[^>]*>/g, '').replace(/\s+/g, ' ').trim()).slice(0, 8);
    const en = f.entries[id] || {};
    return { id, titre: en.titre || id, lis, tt: new Set(toks(en.titre || '')), tx: new Set(toks(body)), years: new Set((text(body).match(/\b1[5-9]\d\d|20[0-4]\d\b/g) || []).map(Number)) };
  });
  const article = (x, file) => {
    const list = blocks[file] || [];
    let best = null, bs = 0;
    if (x.a === '-') return null;
    if (x.a) {
      const [pre, id] = x.a.includes('#') ? x.a.split('#') : [x.c, x.a];
      const ff = ordered.find((g) => g.file.startsWith(pre));
      best = ff && (blocks[ff.file] || []).find((b) => b.id === id);
      if (!best) { console.warn(`⚠ placer.json : article ${x.a} introuvable (${x.t})`); return null; }
      file = ff.file;
    } else for (const b of list) {
      const it = toks(x.t.replace(/\(.*?\)/g, ''));
      let sc = 0;
      for (const w of it) { if (b.tt.has(w)) sc += 3; else if (b.tx.has(w)) sc += 0.6; }
      if (x.y && b.years.has(x.y)) sc += 1;
      if (sc > bs) { bs = sc; best = b; }
    }
    if (!best || (!x.a && bs < 3)) return null;
    return { f: file, a: best.id, t: best.titre, l: best.lis };
  };
  const usedIds = new Set(P.organisations.flatMap((o) => [...o.pays, ...(o.option || [])]).flatMap((k) => P.blocs[k] || [k]));
  const ficheOf = (c) => (ordered.find((f) => f.file.startsWith(c)) || {}).file;
  const keep = (x) => { const f = ficheOf(x.c); if (!f) console.warn(`⚠ placer.json : chapitre ${x.c} introuvable (${x.t})`); return f; };
  for (const o of P.organisations) for (const k of [...o.pays, ...(o.option || [])]) if (!P.blocs[k] && !ids.has(k)) console.warn(`⚠ placer.json : pays ${k} absent de la carte (${o.t})`);
  fs.writeFileSync(path.join(OUT, 'placer.html'), tpl('placer.html', {
    TITRE: esc(site.titre),
    DATA: JSON.stringify({
      fiches: ordered.map((f) => ({ file: f.file, t: f.court, n: f.ch })),
      frise: P.frise.filter(keep).map((x) => ({ f: ficheOf(x.c), t: x.t, y: x.y, m: x.m || 0, d: x.d || 0, art: article(x, ficheOf(x.c)) })),
      points: P.points.filter(keep).map((x) => ({ f: ficheOf(x.c), t: x.t, lat: x.lat, lon: x.lon, r: x.r || 300, art: article(x, ficheOf(x.c)) })),
      orgs: P.organisations.filter(keep).map((x) => ({ f: ficheOf(x.c), t: x.t, pays: x.pays, option: x.option || [], art: article(x, ficheOf(x.c)) })),
      // banque de dates par thème : une série de la frise tire ses 10 dates dans un seul thème
      themes: (P.themes || []).filter(keep).map((th) => ({ id: th.id, f: ficheOf(th.c), t: th.t, ev: th.ev.map(([y, m, d, t]) => {
        const known = P.frise.find((x) => x.t === t && keep(x));
        const own = ficheOf(th.c);
        let art = known ? article(known, ficheOf(known.c)) : article({ t, y }, own);
        if (!art) for (const g of ordered) if (g.file !== own && (art = article({ t, y }, g.file))) break;
        return { t, y, m, d, art };
      }) })),
      blocs: P.blocs,
      // petits pays : un rond cliquable seulement s'ils servent dans un exercice (Luxembourg, Singapour…)
      map: { w: MAP.w, h: MAP.h, latT: MAP.latT, countries: MAP.countries.map((c) => (c.dot && !usedIds.has(c.id) ? { id: c.id, n: c.n, d: c.d } : c)) },
    }).replace(/</g, '\\u003c'),
  }));
}
// Placer, onglet « Géographie » (pays, capitales, fleuves, drapeaux) : données chargées seulement à l'ouverture de l'onglet
// (outils/carte/geo.json, produit par outils/carte/generer-geo.py) et drapeaux SVG affichés un par un
fs.copyFileSync(path.join(TPL, '..', 'carte', 'geo.json'), path.join(OUT, 'geo.json'));
fs.mkdirSync(path.join(OUT, 'assets', 'drapeaux'), { recursive: true });
for (const n of fs.readdirSync(path.join(ASSETS, 'drapeaux'))) fs.copyFileSync(path.join(ASSETS, 'drapeaux', n), path.join(OUT, 'assets', 'drapeaux', n));

// Quiz : pour chaque chapitre et chaque grande partie du plan, les puces du cours avec leurs éléments repérés
// (dates, acteurs, lieux, chiffres, notions) ; la page fabrique les questions (texte à trous, article à retrouver, flashcards)
{
  const Q = [], NOTIONS = {};
  let qdefs = {};
  try { qdefs = JSON.parse(fs.readFileSync(path.join(ROOT, 'quiz-definitions.json'), 'utf8')); } catch { console.warn('⚠ quiz-definitions.json absent ou illisible'); }
  // questions à choix multiples rédigées article par article (quiz-questions.json) : [question, réponse, [[piège, pourquoi]…]]
  let qqs = {};
  try { qqs = JSON.parse(fs.readFileSync(path.join(ROOT, 'quiz-questions.json'), 'utf8')); } catch { console.warn('⚠ quiz-questions.json absent ou illisible'); }
  for (const f of ordered) {
    const bodies = {};
    for (const b of f.html.split('<div class="entry" id="').slice(1)) {
      const id = b.slice(0, b.indexOf('"'));
      bodies[id] = b.slice(0, b.search(/<div class="divider">|<\/section>/) >>> 0 || undefined);
    }
    const flash = {};
    for (const g of f.ess) if (FLASH.includes(g.k)) for (const it of g.items) (flash[it.id] = flash[it.id] || []).push([it.q, it.r, g.k, it.p || []]);   // [question, réponse, type, pièges]
    // puces d'un article, avec les repères du code couleur : ⟦d|date⟧ ⟦p|acteur⟧ ⟦l|lieu⟧ ⟦c|chiffre⟧ ⟦t|notion⟧
    const bul = (id) => [...bodies[id].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => decode(m[1]
      .replace(/<span class="(date|person|place|chiffre|term)">([\s\S]*?)<\/span>/g, (_, c, v) => `⟦${c[0]}|${text(v)}⟧`)
      .replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()).filter((x) => x.length > 12 && x.length < 420);
    // notions.json : de quoi rédiger la reprise des erreurs (partie, couleur de la partie, puces de chaque article)
    const pOf = {}, sOf = {}; f.plan.forEach((p, pi) => p.subs.forEach((x) => x.ids.forEach((id) => { if (!(id in pOf)) { pOf[id] = pi; sOf[id] = x.t.replace(/\s+/g, ' ').trim(); } })));
    const arts = {}; let o = 0;
    for (const id of Object.keys(bodies)) if (f.entries[id]) arts[id] = { t: f.entries[id].titre, p: pOf[id] ?? -1, s: sOf[id] || '', o: o++, b: bul(id).slice(0, 8) };
    // explications/<fiche>.json : contexte et fonctionnement de chaque notion, rédigés pour la reprise
    let expl = {};
    try { expl = JSON.parse(fs.readFileSync(path.join(ROOT, 'explications', f.file.replace(/\.html$/, '.json')), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.warn(`⚠ explications/${f.file.replace(/\.html$/, '.json')} illisible : ${e.message}`); }
    for (const [id, e] of Object.entries(expl)) {
      if (id.startsWith('_')) continue;
      if (!arts[id]) { console.warn(`⚠ explications : article ${id} introuvable dans ${f.file}`); continue; }
      arts[id].x = { k: e.type || 'notion', c: e.contexte || '', f: e.fonctionnement || '' };
    }
    NOTIONS[f.file] = { n: f.ch, t: f.court, parts: f.plan.map((p) => ({ r: (p.t.match(/^([IVX]+)\./) || [])[1] || '', t: p.t.replace(/^[IVX]+\.\s*/, ''), c: p.c || '' })), arts };
    const qq = {};
    for (const d of qqs[f.file] || []) { if (!f.entries[d.a]) { console.warn(`⚠ quiz-questions.json : article ${d.a} introuvable dans ${f.file}`); continue; } (qq[d.a] = qq[d.a] || []).push([d.q, d.r, d.p || []]); }
    const parts = f.plan.map((p) => {
      const ids = [...new Set(p.subs.flatMap((x) => x.ids))].filter((id) => f.entries[id] && bodies[id]);
      const e = ids.map((id) => {
        const l = bul(id);
        return { a: id, t: f.entries[id].titre, l, fl: flash[id] || [], ...(qq[id] ? { qq: qq[id] } : {}) };
      }).filter((x) => x.l.length || x.fl.length || x.qq);
      return { t: p.t.replace(/^[IVX]+\.\s*/, ''), r: (p.t.match(/^([IVX]+)\./) || [])[1] || '', e };
    }).filter((p) => p.e.length >= 3);
    // questions « Qu'est-ce que… ? » (quiz-definitions.json) : rangées avec leur article ; article hors du plan → 1re partie
    for (const d of qdefs[f.file] || []) {
      if (!f.entries[d.a]) { console.warn(`⚠ quiz-definitions.json : article ${d.a} introuvable dans ${f.file}`); continue; }
      let host = null;
      for (const P of parts) for (const E of P.e) if (E.a === d.a) host = E;
      if (!host && parts.length) host = parts[0].e[0];
      if (host) (host.df = host.df || []).push([d.q, d.r, d.fam || '', d.a, f.entries[d.a].titre]);   // [question, définition, famille, article, titre]
    }
    if (parts.length) Q.push({ f: f.file, n: f.ch, t: f.court, parts });
  }
  fs.writeFileSync(path.join(OUT, 'quiz.html'), tpl('quiz.html', { TITRE: esc(site.titre), DATA: JSON.stringify({ quiz: Q }).replace(/</g, '\\u003c'), REPRISE: asset('reprise.js') }));
  fs.writeFileSync(path.join(OUT, 'notions.json'), JSON.stringify(NOTIONS));
  // Règle 1 (CLAUDE.md) : chaque article d'une fiche doit avoir au moins un exercice rédigé
  // (question de quiz, question « Qu'est-ce que… ? » ou flashcard de L'essentiel)
  {
    let sans = 0;
    for (const f of ordered) {
      const ok = new Set([...(qqs[f.file] || []).map((d) => d.a), ...(qdefs[f.file] || []).map((d) => d.a), ...f.ess.filter((g) => FLASH.includes(g.k)).flatMap((g) => g.items.map((it) => it.id))]);
      const manque = Object.keys(f.entries).filter((id) => !ok.has(id));
      if (manque.length) { sans += manque.length; console.warn(`⚠ ${manque.length} article(s) sans exercice dans ${f.file} : ${manque.join(', ')}`); }
    }
    if (!sans) console.log('✓ exercices : chaque article a au moins une question');
    // la bonne réponse ne doit pas se deviner parce qu'elle est nettement plus longue (plus détaillée) que les pièges
    // (même règle que tell() dans gabarits/quiz.html : plus longue que tous les pièges, d'au moins 35 % et 8 caractères)
    const longues = [];
    for (const [file, L] of Object.entries(qqs)) if (Array.isArray(L)) L.forEach((d, i) => {
      const mx = Math.max(0, ...(d.p || []).map((p) => String(p[0]).length)), lr = String(d.r).length;
      if (mx && lr > mx && lr >= 1.35 * mx && lr - mx >= 8) longues.push(`${file.slice(0, 8)} n°${i} « ${d.r} »`);
    });
    if (longues.length) console.warn(`⚠ ${longues.length} question(s) où la bonne réponse se repère à sa longueur (raccourcir la réponse ou détailler les pièges) :\n   ${longues.join('\n   ')}`);
    else console.log('✓ quiz : aucune bonne réponse repérable à sa longueur');
  }
  // Règle 2 (CLAUDE.md) : pas de contenu en double entre fiches. Deux articles de même titre dans deux fiches
  // doivent être reliés par un renvoi « Voir aussi » (ligne « -> M1-T1-C6#id » dans la source) dans au moins un sens.
  {
    const nt = (t) => norm(t.replace(/\s*\(.*$/, '')).replace(/^(l|la|le|les) /, '');
    const seen = new Map();
    for (const f of ordered) for (const [id, e] of Object.entries(f.entries)) {
      const k = nt(e.titre); if (k.length < 4) continue;
      for (const [g, gid] of seen.get(k) || []) {
        if (g === f) continue;
        const lie = (a, aid, b, bid) => { const body = a.html.split(`<div class="entry" id="${aid}">`)[1] || ''; return body.slice(0, body.indexOf('<div class="divider">')).includes(`href="${b.file}#${bid}"`); };
        if (!lie(f, id, g, gid) && !lie(g, gid, f, id)) console.warn(`⚠ doublon possible sans renvoi : ${g.file}#${gid} et ${f.file}#${id} (« ${e.titre} »)`);
      }
      seen.set(k, [...(seen.get(k) || []), [f, id]]);
    }
  }
}

// Le globe : grands axes d'échange et grandes batailles, avec un renvoi vers les fiches
{
  const G = JSON.parse(fs.readFileSync(path.join(ROOT, 'globe.json'), 'utf8'));
  const renvoi = ([label, ref]) => {
    const [code, id] = ref.split('#'), f = ordered.find((x) => x.file.startsWith(code));
    if (!f || !f.html.includes(`id="${id}"`)) { console.warn(`⚠ globe.json : renvoi introuvable ${ref}`); return null; }
    return [label, `cours/${f.file}#${id}`];
  };
  for (const a of G.axes) a.fiches = a.fiches.map(renvoi).filter(Boolean);
  for (const b of G.batailles) b.fiche = renvoi(b.fiche) || [b.titre, 'lexique.html'];
  delete G._aide;
  G.zooms = JSON.parse(fs.readFileSync(path.join(ROOT, 'globe-zooms.json'), 'utf8'));
  // les fleuves qui peuvent être mis en avant (cartes de bataille et d'événement) et les frontières de chaque époque
  const carte = path.join(ROOT, 'outils', 'carte');
  const CLES = JSON.parse(fs.readFileSync(path.join(carte, 'globe-detail.json'), 'utf8')).cles;
  for (const b of G.batailles) for (const [k] of b.fleuves || []) if (!CLES[k]) console.warn(`⚠ globe.json : fleuve inconnu « ${k} » (${b.id})`);
  G.epoques = JSON.parse(fs.readFileSync(path.join(ROOT, 'globe-epoques.json'), 'utf8')).epoques;
  for (const ep of G.epoques) {
    const noms = new Set(JSON.parse(fs.readFileSync(path.join(carte, `globe-front-${ep.fond}.json`), 'utf8')).map(([n]) => n));
    const absents = ep.camps.flatMap((c) => c.pays.filter((n) => !noms.has(n)));
    if (absents.length) console.warn(`⚠ globe-epoques.json (${ep.id}) : pays absents de la carte ${ep.fond} : ${absents.join(', ')}`);
  }
  // les événements de la chronologie : une ligne par événement dans globe-evenements.txt
  G.events = [];
  for (const [n, line] of fs.readFileSync(path.join(ROOT, 'globe-evenements.txt'), 'utf8').split('\n').entries()) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [y, d, t, la, lo, ref, x, ...plus] = line.split('|');
    const faute = (quoi) => console.warn(`⚠ globe-evenements.txt, ligne ${n + 1} (« ${t} ») : ${quoi}`);
    if (!x || !Number.isFinite(+y) || !Number.isFinite(+la) || !Number.isFinite(+lo)) { faute('ligne mal formée'); continue; }
    const [chap, id] = ref.split('#');
    const code = chap[0] === 't' ? `M1-T2-C${chap.slice(1)}` : chap[0] === 'e' ? `M1-T3-C${chap.slice(1)}` : `M1-T1-C${chap}`;
    const f = ordered.find((q) => q.file.startsWith(code + '-'));
    if (!f) { faute(`fiche introuvable ${ref}`); continue; }
    if (id && !f.html.includes(`id="${id}"`)) faute(`article introuvable ${ref}`);
    const e = { y: +y, d, t, p: [+la, +lo], x, c: code, f: [id && f.entries[id] ? f.entries[id].titre : f.court, `cours/${f.file}${id ? '#' + id : ''}`] };
    for (const q of plus.filter(Boolean)) {
      if (q[0] === '@') { e.z = q.slice(1); if (!G.zooms[e.z]) { faute(`zoom inconnu ${q}`); delete e.z; } }
      else if (q[0] === '!') { e.b = q.slice(1); if (!G.batailles.some((b) => b.id === e.b)) { faute(`bataille inconnue ${q}`); delete e.b; } }
      else if (q[0] === '~') e.fl = q.slice(1).split('~').map((a) => {
        const [texte, date, type, pts] = a.split(';');
        const points = (pts || '').trim().split(' ').map((p) => p.split(',').map(Number));
        if (!'rbo'.includes(type) || points.length < 2 || points.some((p) => p.length !== 2 || !p.every(Number.isFinite))) faute(`flèche mal formée « ${texte} »`);
        return [texte, date, type, points];
      });
      else if (q[0] === '>') { e.fin = +q.slice(1); if (!(e.fin >= e.y)) faute(`année de fin fausse « ${q} »`); }
      else if (q[0] === '&') e.k = q.slice(1).split(',').map((v) => { const [k, note] = v.split(':'); if (!CLES[k]) faute(`fleuve inconnu « ${k} »`); return note ? [k, note] : [k]; });
      else if (q[0] === '=') e.n = q.slice(1).split(';').map((v) => { const [nom, a, b] = v.split(','); if (!Number.isFinite(+a) || !Number.isFinite(+b)) faute(`lieu mal formé « ${v} »`); return [nom, +a, +b]; });
      else faute(`champ non compris « ${q} »`);
    }
    G.events.push(e);
  }
  // les liens d'analyse de chaque événement (globe-liens.txt) : « année|titre|Clé : explication~…|année titre → pourquoi~… »
  {
    const cle = (y, t) => `${y} ${t}`, rang = new Map(G.events.map((e, i) => [cle(e.y, e.t), i]));
    for (const [n, line] of fs.readFileSync(path.join(ROOT, 'globe-liens.txt'), 'utf8').split('\n').entries()) {
      if (!line.trim() || line.startsWith('#')) continue;
      const [y, t, cles, vers] = line.split('|');
      const faute = (quoi) => console.warn(`⚠ globe-liens.txt, ligne ${n + 1} (« ${t} ») : ${quoi}`);
      const i = rang.get(cle(y, t));
      if (i === undefined) { faute('événement introuvable dans globe-evenements.txt'); continue; }
      const couper = (sep) => (v) => { const k = v.indexOf(sep); return k < 0 ? (faute(`« ${sep.trim()} » manquant dans « ${v} »`), [v, '']) : [v.slice(0, k), v.slice(k + sep.length)]; };
      G.events[i].l = [(cles || '').split('~').filter(Boolean).map(couper(' : ')),
        (vers || '').split('~').filter(Boolean).map(couper(' → ')).flatMap(([a, x]) => { const j = rang.get(a); if (j === undefined) faute(`lien inconnu « ${a} »`); return j === undefined || j === i ? [] : [[G.events[j], x]]; })];
    }
    const sans_liens = G.events.filter((e) => !e.l);
    if (sans_liens.length) console.warn(`⚠ ${sans_liens.length} événement(s) du globe sans liens d'analyse (globe-liens.txt) : ${sans_liens.slice(0, 5).map((e) => cle(e.y, e.t)).join(' ; ')}`);
  }
  // le cours lié à un événement : l'article désigné ; sans article désigné, celui de la fiche qui porte
  // la même date et les mêmes mots (sinon la fiche entière, plutôt qu'un article à côté)
  const sans = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const vides = new Set('insurrection debarquement bataille attaque envahit russie discours liban vietnam phnom revolution creation fondation conference accord accords declaration independance proclamation proclame president lance signe debut nouvelle nouveau grande armee gouvernement guerre premiere premier seconde second monde mondial mondiale etats traite crise politique puissance annees entre contre apres avant depuis leurs cette francais francaise'.split(' '));
  const motsDe = (s) => [...new Set(sans(s).split(/[^a-z0-9]+/).filter((m) => m.length > 4 && !vides.has(m)))];
  const articles = new Map();
  const lire = (f) => articles.get(f.file) || articles.set(f.file, f.html.split('<div class="entry" id="').slice(1).map((b) => {
    const id = b.slice(0, b.indexOf('"')), corps = b.slice(0, b.search(/<div class="divider">|<\/section>/) >>> 0 || undefined);
    const puces = [...corps.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => decode(m[1].replace(/<span class="(?:date|term|chiffre)">([\s\S]*?)<\/span>/g, (_, v) => `⟦${text(v)}⟧`).replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()).filter((x) => x.length > 12 && x.length < 420);
    return { id, titre: f.entries[id]?.titre, puces, tout: sans(`${f.entries[id]?.titre || ''} ${text(corps)}`) };
  }).filter((a) => a.titre && a.puces.length)).get(f.file);
  for (const e of G.events) {
    const f = ordered.find((q) => q.file.startsWith(e.c + '-')), id = e.f[1].split('#')[1];
    let art = id && lire(f).find((a) => a.id === id);
    if (!id) {
      const titre = motsDe(e.t), tout = motsDe(`${e.t} ${e.x}`);
      let top = 0;
      for (const a of lire(f)) {
        const an = a.tout.includes(String(e.y)), dans = titre.filter((m) => a.tout.includes(m)).length, note = (an ? 3 : 0) + 2 * dans + tout.filter((m) => a.tout.includes(m)).length;
        const nom = titre.filter((m) => sans(a.titre).includes(m)).length; // un mot de l'événement doit être dans le titre de l'article
        if (((nom && (an || dans >= 2)) || (an && dans >= 2 && dans >= titre.length * 0.6)) && note > top) { top = note; art = a; }
      }
    }
    if (art) e.f = [art.titre, `cours/${f.file}#${art.id}`];
  }
  // ce qui s'est passé : le récit affiché en grand (globe-recits.txt)
  {
    const recits = new Map(fs.readFileSync(path.join(ROOT, 'globe-recits.txt'), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => { const [y, t, r] = l.split('|'); return [`${y} ${t}`, r]; }));
    for (const e of G.events) { e.rc = recits.get(`${e.y} ${e.t}`); recits.delete(`${e.y} ${e.t}`); }
    const muets = G.events.filter((e) => !e.rc);
    if (muets.length) console.warn(`⚠ ${muets.length} événement(s) du globe sans récit (globe-recits.txt) : ${muets.slice(0, 5).map((e) => `${e.y} ${e.t}`).join(' ; ')}`);
    if (recits.size) console.warn(`⚠ globe-recits.txt : récit(s) sans événement : ${[...recits.keys()].slice(0, 5).join(' ; ')}`);
  }
  const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const quand = (e) => e.y + Math.max(0, mois.findIndex((m) => e.d.includes(m))) / 12;
  G.events.sort((a, b) => quand(a) - quand(b));
  // les liens désignent les événements par leur place : à fixer après le tri
  { const place = new Map(G.events.map((e, i) => [e, i])); for (const e of G.events) if (e.l) e.l[1] = e.l[1].map(([o, x]) => [place.get(o), x]); }
  G.chapitres = ordered.filter((f) => G.events.some((e) => f.file.startsWith(e.c + '-'))).map((f) => [f.file.split('-').slice(0, 3).join('-'), f.court]);
  // règle : toute date placée dans les jeux (placer.json) doit aussi être sur le globe
  {
    const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'placer.json'), 'utf8')), annees = new Set(G.events.map((e) => e.y));
    const absents = [...P.frise, ...P.points].filter((q) => Number.isFinite(+q.y) && !annees.has(+q.y));
    if (absents.length) console.warn(`⚠ date(s) de placer.json absente(s) du globe : ${absents.map((q) => `${q.y} ${q.t}`).join(' ; ')}`);
  }
  fs.copyFileSync(path.join(ASSETS, 'globe', 'terre.jpg'), path.join(OUT, 'assets', 'terre.jpg'));
  // cartes posées sur le globe : la cuvette de Diên Biên Phu et les fonds du monde en relief
  for (const f of ['dbp.png', 'relief-monde.webp', 'relief-monde-4k.webp']) fs.copyFileSync(path.join(ASSETS, 'globe', f), path.join(OUT, 'assets', f));
  // la géographie détaillée et les frontières, chargées par la page quand on en a besoin
  for (const f of fs.readdirSync(carte)) if (/^globe-(detail|front-\d+)\.json$/.test(f)) fs.copyFileSync(path.join(carte, f), path.join(OUT, f));
  fs.writeFileSync(path.join(OUT, 'globe.html'), tpl('globe.html', { TITRE: esc(site.titre), DATA: JSON.stringify(G).replace(/</g, '\\u003c'), SCRIPT: asset('globe/relief.js') + asset('globe/globe.js') }));
}

// Outils de révision : page de choix
fs.writeFileSync(path.join(OUT, 'reviser.html'), tpl('reviser.html', { TITRE: esc(site.titre) }));

// Frises : événements datés de placer.json + périodes et dates tirées des titres des cartes « (1936-1939) », « (1925) »
{
  const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'placer.json'), 'utf8'));
  const fileOf = (c) => (ordered.find((f) => f.file.startsWith(c)) || {}).file;
  const items = [], seen = new Set();
  for (const x of P.frise) {
    const f = fileOf(x.c); if (!f) continue;
    let a = '';
    if (x.a && x.a !== '-') a = x.a.includes('#') ? x.a.split('#')[1] : x.a;
    const ff = x.a && x.a.includes('#') ? fileOf(x.a.split('#')[0]) : f;
    items.push({ f, t: x.t, y: x.y, m: x.m || 0, d: x.d || 0, a, ...(a && ff && ff !== f ? { af: ff } : {}) });
    if (a) seen.add(f + '#' + a);
  }
  const Y = '(1[5-9]\\d\\d|20[0-4]\\d)';
  for (const f of ordered) for (const [a, e] of Object.entries(f.entries)) {
    const m = e.titre.match(/^(.*?)\s*\((.*)\)\s*$/); if (!m) continue;
    const name = m[1].trim(), inside = m[2];
    const per = inside.match(new RegExp(Y + '\\s*[-–‑]\\s*' + Y));
    const lifespan = per && inside.indexOf(',') >= 0 && inside.indexOf(',') < inside.indexOf(per[0]) && +per[2] - +per[1] > 45;   // « Ratzel, 1844-1904 » = dates de vie
    if (per && !lifespan && +per[2] > +per[1] && +per[2] - +per[1] <= 60) { items.push({ f: f.file, t: name, y: +per[1], y2: +per[2], a }); continue; }
    const one = inside.match(new RegExp('\\b' + Y + '\\b'));
    // pas de doublon avec un événement de Placer de la même fiche, la même année et un mot commun
    const words = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z]+/).filter((w) => w.length >= 5));
    const dup = one && items.some((x) => x.f === f.file && x.y === +one[1] && !x.y2 && [...words(name)].some((w) => words(x.t).has(w)));
    if (one && !dup && !seen.has(f.file + '#' + a) && !new RegExp(Y + '.*' + Y).test(inside)) items.push({ f: f.file, t: name, y: +one[1], a });
  }
  // niveau d'importance : 1 = l'essentiel du chapitre, 2 = repère important (Placer), 3 = complément tiré des cartes
  for (const x of items) {
    const f = ordered.find((g) => g.file === x.f);
    x.lv = x.a && f.essIds.has(x.a) ? 1 : P.frise.some((p) => p.t === x.t) ? 2 : 3;
  }
  // frises thématiques : chaque événement et chaque phase est relié à l'article du cours le plus proche (mots rares en commun,
  // même chapitre, même année), et prend la couleur de sa catégorie (notion, acteur, lieu, chiffre)
  const themes = JSON.parse(fs.readFileSync(path.join(ROOT, 'frises-themes.json'), 'utf8'));
  {
    const STOPW = new Set('dans pour avec entre vers apres avant sous leur leurs plus sont comme mais dont cette tout tous toute depuis contre selon etre fait faire bien encore autre autres deux trois debut fin premiere premier seconde second grande grand grandes grands nouvelle nouveau'.split(' '));
    const wds = (t) => [...new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOPW.has(w)))];
    const arts = ordered.flatMap((f) => Object.entries(f.entries).map(([a, e]) => {
      const lx = f.lex.find((l) => l.ancre === a);
      return { f: f.file, ch: +f.ch, a, w: wds(e.titre), ys: (e.titre.match(/\b(1[5-9]\d\d|20[0-4]\d)\b/g) || []).map(Number), cat: lx ? lx.cat : '' };
    }));
    const df = {}; for (const x of arts) for (const w of x.w) df[w] = (df[w] || 0) + 1;
    const idf = (w) => Math.log(1 + arts.length / (df[w] || 0.5));
    // mots trop courants pour suffire seuls (« Indépendance de la Libye » ≠ « Indépendance ≠ décolonisation »)
    const WEAK = new Set('doctrine mondiale mondial occupation americaine americains marche rome pologne allemagne alger japon independance creation guerre guerres crise conference accords accord traite traites plan bataille capitulation invasion chute mouvement union ordre conseil revolution massacres entree retour fin mort politique systeme apogee montee etat etats nations proclamation reconnaissent defaite victoire premier premiere debut annonce ouverture lance publie choisit tournant domine reconquete'.split(' '));
    const near = (x, y, y2) => !x.ys.length || !y || (x.ys.length >= 2 ? y2 >= Math.min(...x.ys) - 1 && y <= Math.max(...x.ys) + 1 : x.ys.some((v) => v >= y - 1 && v <= (y2 || y) + 1));
    const best = (t, y, ch, y2) => {
      const w = wds(t); if (!w.length) return null;
      const wt = (v) => idf(v) * (WEAK.has(v) ? 0.3 : 1);
      const tot = w.reduce((n, x) => n + wt(x), 0);
      let top = null, ts = 0;
      for (const x of arts) {
        const com = w.filter((v) => x.w.includes(v)); if (!com.some((v) => !WEAK.has(v))) continue;
        if (!near(x, y, y2)) continue;                         // pas la même époque : ce n'est pas le bon article
        if (x.ch !== +ch && !(x.ys.length && y)) continue;     // autre chapitre : seulement si les dates concordent
        let sc = com.reduce((n, v) => n + wt(v), 0) / tot;
        if (x.ch === +ch) sc += 0.1;
        if (y && x.ys.includes(y)) sc += 0.2;
        if (sc > ts) { ts = sc; top = x; }
      }
      return ts >= 0.55 ? top : null;
    };
    // code couleur rigoureux, comme dans le cours : la case est verte si un acteur en est le sujet (« Keynes publie… »),
    // violet-rose si c'est un lieu (« Pearl Harbor »), jaune si c'est un chiffre, bleue sinon (une notion, un événement)
    const nrm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const spans = (cls) => ordered.flatMap((f) => [...f.html.matchAll(new RegExp(`<span class="${cls}">([\\s\\S]*?)<\\/span>`, 'g'))].map((m) => nrm(text(m[1]))));
    const PERS = new Set(), PLACES = new Set();
    for (const n of spans('person').concat(ordered.flatMap((f) => f.lex.filter((l) => l.cat === 'auteur').map((l) => nrm(l.terme.replace(/\(.*$/, '')))))) {
      const w = n.split(' ').filter(Boolean); if (!w.length) continue;
      PERS.add(w.join(' '));
      if (w.length > 1) { const L = w[w.length - 1]; if (L.length >= 4) PERS.add(L); if (w.length > 2) PERS.add(w.slice(-2).join(' ')); }
    }
    for (const n of spans('place')) if (n.length >= 3) PLACES.add(n);
    const ACT = /^(mort|assassinat|discours|election|demission|arrivee|execution|suicide|exil) de (.+)$/;
    const kindOf = (t) => {
      if (/\d[\d\s\u00a0\u202f,.]*\s*(millions?|milliards?|%|morts|victimes|km|tonnes)/i.test(t)) return 'chiffre';
      const n = nrm(t), w = n.split(' ');
      for (let k = 3; k >= 1; k--) if (w.length >= k && PERS.has(w.slice(0, k).join(' '))) return 'auteur';
      const m = n.match(ACT); if (m && [1, 2, 3].some((k) => PERS.has(m[2].split(' ').slice(0, k).join(' ')))) return 'auteur';
      const head = nrm(t.split(':')[0]);
      if (PLACES.has(n) || PLACES.has(head)) return 'echelle';
      return 'notion';
    };
    // pas d'article : lien vers le lexique, sur le mot le plus rare de la case que le cours emploie
    const kw = (t) => wds(t).filter((w) => df[w] && !WEAK.has(w)).sort((a, b) => df[a] - df[b])[0];
    let nl = 0, nt = 0;
    // article choisi à la main dans frises-themes.json (art = "C5#truman") : prioritaire sur le rapprochement automatique ;
    // x = court article propre à l'événement, affiché avec l'article du cours quand on touche la case
    const pick = (x) => {
      const A = x.art; delete x.art;
      if (!A) return null;
      const [c, id] = A.split('#'), f = ordered.find((g) => g.file.includes('-' + c + '-'));
      if (!f || !f.entries[id]) { console.warn(`⚠ frises-themes.json : article ${A} introuvable (${x.t})`); return null; }
      return { f: f.file, a: id };
    };
    for (const th of themes) {
      for (const e of th.events) { nt++; const m = pick(e) || best(e.t, e.y, th.ch); if (m) { nl++; e.u = m.f + '#' + m.a; } else if (kw(e.t)) e.q = kw(e.t);
        if (!e.k) e.k = kindOf(e.t); if (process.env.DBG) console.log('E', e.t, '=>', m ? ordered.find((f) => f.file === m.f).entries[m.a].titre + ' [' + m.cat + ']' : '-'); }
      for (const ph of th.phases) { nt++; const m = pick(ph) || best(ph.t, ph.a[0], th.ch, ph.b[0]); if (m) { nl++; ph.u = m.f + '#' + m.a; } else if (kw(ph.t)) ph.q = kw(ph.t); if (process.env.DBG) console.log('P', ph.t, '=>', m ? ordered.find((f) => f.file === m.f).entries[m.a].titre : '-'); }
    }
    console.log(`✓ frises thématiques : ${nl}/${nt} cases reliées à un article du cours`);
  }
  // dates.json : toutes les dates répertoriées (frises thématiques + frises du cours), sans doublon, dans l'ordre chronologique — partie « Dates » du lexique
  {
    const out = [], seen = new Set(), nrm = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const add = (o) => {
      const ks = [o.y + '|' + (o.y2 || '') + '|' + nrm(o.t)];
      if (o.h) ks.push(o.y + '|' + (o.m || '') + '|' + (o.y2 || '') + '|' + o.h);
      if (ks.some((k) => seen.has(k))) return; ks.forEach((k) => seen.add(k)); out.push(o);
    };
    const ch = (file) => { const f = ordered.find((g) => g.file === file); return f ? `Ch. ${f.ch} · ${f.court}` : ''; };
    for (const th of themes) {
      for (const e of th.events) add({ y: e.y, m: e.m || 0, d: e.d || 0, t: e.t, x: e.x || '', h: e.u || '', s: th.t });
      for (const p of th.phases) add({ y: p.a[0], m: p.a[1] || 0, y2: p.b[0], t: p.t, x: p.x || '', h: p.u || '', s: th.t });
    }
    for (const x of items) add({ y: x.y, m: x.m || 0, d: x.d || 0, ...(x.y2 ? { y2: x.y2 } : {}), t: x.t, x: '', h: x.a ? (x.af || x.f) + '#' + x.a : '', s: ch(x.f) });
    const nRep = out.length;
    // + toutes les dates écrites dans les articles (chaque <span class="date"> des puces) : la phrase du cours, reliée
    // à son article (k = 1 : « dans les articles », par opposition aux repères des frises)
    const MO = { janv: 1, janvier: 1, fev: 2, fevr: 2, fevrier: 2, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, juillet: 7, aout: 8, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, dec: 12, decembre: 12 };
    // « 12-13 août 1961 », « avril-juin 1945 », « 25 juin 1948–12 mai 1949 », « 1948-49 », « 1975, 1979 », « années 1970-80 »…
    const datesOf = (raw) => {
      const a = text(raw).replace(/[–—]/g, '-').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      if (/11-septembre/.test(a)) return [{ y: 2001, m: 9, d: 11 }];
      let m = a.match(/annees (\d{2}|\d{4})(?:-(\d{2}))?/);
      if (m) { const y = m[1].length === 2 ? 1900 + +m[1] : +m[1]; return [{ y, y2: m[2] ? Math.floor(y / 100) * 100 + +m[2] + 9 : y + 9 }]; }
      if (/siecle/.test(a)) return [];
      const tk = a.match(/\d+|[a-z]+|-|\/|,/g) || [], P = [], link = [];
      let cur = {}, skipNum = false, skipMo = false;
      for (let i = 0; i < tk.length; i++) {
        const t = tk[i], prev = tk[i - 1] || '', nx = tk[i + 1] || '';
        if (/^\d+$/.test(t)) {
          const n = +t;
          if (t.length === 4 && n >= 1500 && n <= 2049) { cur.y = n; P.push(cur); cur = {}; }
          else if (t.length === 2 && prev === '-' && /^\d{4}$/.test(tk[i - 2] || '')) { P.push({ y: Math.floor(+tk[i - 2] / 100) * 100 + n }); link[P.length - 2] = true; }
          else if (skipNum) skipNum = false;
          else if (n >= 1 && n <= 31 && cur.d == null && cur.m == null && cur.y == null) cur.d = n;
        } else if (t in MO) { if (skipMo) skipMo = false; else if (cur.m == null) cur.m = MO[t]; }
        else if (t === '-' || t === 'et') {
          if (/^\d{1,2}$/.test(prev) && /^\d{1,2}$/.test(nx) && cur.d != null) skipNum = true;   // 12-13 août : on garde le 12
          else if (prev in MO && nx in MO) skipMo = true;                                         // avril-juin : on garde avril
          else if (t === '-' && !(/^\d{4}$/.test(prev) && /^\d{2}$/.test(nx))) {                    // début - fin
            if (cur.d != null || cur.m != null) { P.push(cur); cur = {}; }
            if (P.length) link[P.length - 1] = true;
          }
        }
      }
      if (cur.d != null || cur.m != null) P.push(cur);
      for (let i = 0; i < P.length; i++) if (!P[i].y) { const n = P.slice(i + 1).find((p) => p.y) || P.slice(0, i).reverse().find((p) => p.y); if (n) P[i].y = n.y; }
      const res = [];
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if (link[i] && P[i + 1]) { const q = P[++i]; if (p.y && q.y && q.y > p.y && q.y - p.y <= 100) res.push({ ...p, y2: q.y }); else if (p.y) res.push(p); continue; }
        res.push(p);
      }
      return res;   // points sans année (« 23 juillet ») : année prise dans la puce ou le titre de l'article
    };
    let nArt = 0;
    for (const f of ordered) {
      for (const b of f.html.split('<div class="entry" id="').slice(1)) {
        const id = b.slice(0, b.indexOf('"')), e = f.entries[id]; if (!e) continue;
        const body = b.slice(0, b.search(/<div class="divider">|<\/section>/) >>> 0 || undefined);
        const ty = (e.titre.match(/\b(1[5-9]\d\d|20[0-4]\d)\b/) || [])[1];
        const titre = e.titre.replace(/\s*\([^)]*\)\s*$/, '').trim();
        for (const li of body.matchAll(/<li>([\s\S]*?)<\/li>/g)) {
          const sent = text(li[1]); if (sent.length < 8) continue;
          let lastY = 0;
          const spans = [...li[1].matchAll(/<span class="date">([\s\S]*?)<\/span>/g)];
          spans.forEach((sp, si) => {
            for (const p of datesOf(sp[1])) {
              if (!p.y) {   // « 28 juin » : année de la puce (avant ou après), sinon du titre de l'article
                const after = spans.slice(si + 1).flatMap((x) => datesOf(x[1])).find((x) => x.y);
                p.y = lastY || (after && after.y) || +ty || 0;
                if (!p.y) continue;
              }
              lastY = p.y2 || p.y;
              const o = { y: p.y, m: p.m || 0, d: p.m ? p.d || 0 : 0, ...(p.y2 ? { y2: p.y2 } : {}), t: sent, h: f.file + '#' + id, s: `${ch(f.file)} · ${titre}`, k: 1 };
              const key = 'A|' + o.y + '|' + o.m + '|' + o.d + '|' + (o.y2 || '') + '|' + o.h + '|' + nrm(sent);
              if (seen.has(key)) continue; seen.add(key); out.push(o); nArt++;
            }
          });
        }
      }
    }
    const v = (o) => o.y + (o.m ? (o.m - 1) / 12 + ((o.d || 15) - 1) / 365 : 0.5);
    out.sort((a, b) => v(a) - v(b) || (a.k || 0) - (b.k || 0) || (a.y2 || a.y) - (b.y2 || b.y));
    for (const o of out) { for (const k of ['m', 'd', 'x', 'h', 'k']) if (!o[k]) delete o[k]; }
    fs.writeFileSync(path.join(OUT, 'dates.json'), JSON.stringify(out));
    console.log(`✓ dates.json : ${out.length} dates répertoriées (${nRep} repères des frises + ${nArt} dates écrites dans les articles)`);
  }
  fs.writeFileSync(path.join(OUT, 'frises.html'), tpl('frises.html', {
    TITRE: esc(site.titre),
    DATA: JSON.stringify({ fiches: ordered.map((f) => ({ file: f.file, t: f.court, n: f.ch })), items, themes }).replace(/</g, '\\u003c'),
  }));
}

// Khôlles et annales : banque de sujets d'entraînement (kholles.json) + articles du cours pour les « éléments attendus »
{
  const K = JSON.parse(fs.readFileSync(path.join(ROOT, 'kholles.json'), 'utf8'));
  const fileOf = (c) => (ordered.find((f) => f.file.startsWith(c)) || {}).file;
  fs.writeFileSync(path.join(OUT, 'kholles.html'), tpl('kholles.html', {
    TITRE: esc(site.titre),
    DATA: JSON.stringify({
      fiches: ordered.map((f) => ({ file: f.file, t: f.court, n: f.ch })),
      sujets: K.sujets.map((s) => ({ f: fileOf(s.c), cs: [s.c, ...(s.cs || [])].map(fileOf).filter(Boolean), t: s.t, w: s.w || '', src: s.src || '' })).filter((s) => s.f),
      entries: ordered.flatMap((f) => Object.entries(f.entries).map(([a, e]) => ({ f: f.file, a, t: e.titre, p: e.point }))),
    }).replace(/</g, '\\u003c'),
  }));
}

// Méthode de la dissertation : étapes, phrases types et exercices (methode.json)
fs.writeFileSync(path.join(OUT, 'methode.html'), tpl('methode.html', {
  TITRE: esc(site.titre),
  DATA: JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'methode.json'), 'utf8'))).replace(/</g, '\\u003c'),
}));

// Progression : pour chaque article des fiches, lu / travaillé / maîtrisé (calculé dans le navigateur à partir des outils)
{
  const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'placer.json'), 'utf8'));
  const fileOf = (c) => (ordered.find((f) => f.file.startsWith(c)) || {}).file;
  const placerLinks = [];
  for (const [list, pre] of [[P.frise, 'f:'], [P.points, 'p:'], [P.organisations, 'o:']]) for (const x of list) {
    if (!x.a || x.a === '-') continue;
    const [c, id] = x.a.includes('#') ? x.a.split('#') : [x.c, x.a];
    const f = fileOf(c); if (f) placerLinks.push({ k: pre + x.t, f, a: id });
  }
  fs.writeFileSync(path.join(OUT, 'progression.html'), tpl('progression.html', {
    TITRE: esc(site.titre),
    DATA: JSON.stringify({
      fiches: ordered.map((f) => ({ file: f.file, t: f.court, n: f.ch, m: f.mod, entries: Object.entries(f.entries).map(([a, e]) => ({ a, t: e.titre })) })),
      cards: ordered.flatMap((f) => f.ess.filter((g) => FLASH.includes(g.k)).flatMap((g) => g.items.map((it, i) => ({ id: `${f.file}#${g.k}#${i}`, f: f.file, a: it.id })))),
      placer: placerLinks,
    }).replace(/</g, '\\u003c'),
  }));
}

// Exercices : page blanche (une carte du cours = un sujet) et défi du jour (QCM tirés des flashcards)
// Pour chaque carte : son titre, sa partie, tout son texte et ses éléments repérés dans la fiche (dates, acteurs, lieux, chiffres, notions).
const sujets = [];
// Barème de la page blanche, tiré de l'article : une idée attendue par puce. Chaque idée se reconnaît à des groupes de mots-clés
// (ses dates, acteurs, lieux, chiffres et notions repérés en couleur ; à défaut, ses mots les plus rares), comme les questions de cours.
const BM = (() => {
  const nz = (s) => String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const STOP = new Set('alors aussi autre autres avant avec avoir bien cette celle celui ceux chez comme dans depuis donc elle elles entre fait faire leur leurs mais meme moins notamment nous pour plus quand quel quelle quels quelles sans selon sont sous tout tous toute toutes tres vers etre premier premiere premiers deux trois apres pendant contre ainsi encore lors dont fois tant peut part ensuite grace face sein lieu cela celles parce puis avait etait sera seront entre leurs autour moment plusieurs chaque certains certaines devient deviennent veut veulent doit doivent toujours jamais souvent surtout seulement egalement beaucoup vraiment desormais aujourd longtemps partout presque plutot tandis lorsque comment pourquoi quelque quelques chacun autant assez bientot ailleurs cependant pourtant neanmoins certes notamment'.split(' '));
  const NUMW = { 2: 'deux', 3: 'trois', 4: 'quatre', 5: 'cinq', 6: 'six', 7: 'sept', 8: 'huit', 9: 'neuf', 10: 'dix', 12: 'douze', 15: 'quinze', 20: 'vingt' };
  const YR = /\b(1[5-9]\d\d|20\d\d)\b/g;
  const SPAN = /<span class="(date|person|place|chiffre|term)">([\s\S]*?)<\/span>/g;
  const LOOSE = new Set('unis ouest centre centrale orientale occidentale nations unies arabe arabes populaire democratique federale socialiste'.split(' '));
  const pre = (w) => (w.length <= 6 ? w : w.slice(0, Math.max(6, w.length - 3)));
  // fréquence des mots dans toutes les puces du cours : les mots trop courants ne prouvent rien
  const DF = new Map();
  for (const f of ordered) for (const m of f.html.matchAll(/<li>([\s\S]*?)<\/li>/g)) for (const w of new Set(nz(text(m[1])).split(' '))) DF.set(w, (DF.get(w) || 0) + 1);
  const words = (s, title) => [...new Set(nz(s).split(' '))].filter((w) => w.length >= 5 && !STOP.has(w) && !/^\d/.test(w) && !title.has(w));
  function group(kind, raw) {
    const n = nz(text(raw));
    if (!n) return null;
    if (kind === 'date') { const ys = n.match(YR); return ys ? [...new Set(ys)] : [n]; }
    const v = [n];
    if (kind === 'chiffre') {
      const m = n.match(/^(\d+)(?: (.*))?$/);
      if (m && NUMW[m[1]]) v.push((NUMW[m[1]] + ' ' + (m[2] || '')).trim());
      const num = n.match(/\d+(?: \d+)*/);
      if (num) v.push(num[0]);
      return [...new Set(v)];
    }
    const ws = n.split(' ');
    // le nom de famille suffit : « Hubert Védrine » → « vedrine »
    const last = ws[ws.length - 1];
    if (kind !== 'term' && ws.length > 1 && last.length >= 5 && (DF.get(last) || 0) < 25 && !LOOSE.has(last)) v.push(last);
    if (kind === 'term' && ws.length > 1) { const l = ws.filter((w) => w.length >= 7 && !STOP.has(w) && (DF.get(w) || 0) < 25).sort((a, b) => b.length - a.length)[0]; if (l) v.push(pre(l)); }
    return [...new Set(v)];
  }
  // une puce → un point du barème { t : le texte, k : les groupes de variantes }
  function point(li, title) {
    const t = text(li), k = [], seen = new Set();
    for (const m of li.matchAll(SPAN)) { const g = group(m[1], m[2]); if (g && !seen.has(g[0])) { seen.add(g[0]); k.push(g); } }
    if (k.length < 2) {
      // les mots qui portent l'idée : noms propres et mots entre guillemets d'abord, puis les mots longs et rares
      const plain = text(li.replace(SPAN, ' ')), key = new Set(), quo = new Set();
      for (const m of plain.matchAll(/«([^»]*)»/g)) nz(m[1]).split(' ').forEach((w) => quo.add(w));
      for (const m of plain.matchAll(/(?<=\S[\s'’]+)([A-ZÉÈÀÂ][\p{L}-]+)/gu)) nz(m[1]).split(' ').forEach((w) => key.add(w));
      quo.forEach((w) => key.add(w));
      const rank = (w) => (key.has(w) && !quo.has(w) ? 0 : quo.has(w) ? 1 : w.length >= 7 ? 2 : 3);
      const rest = words(plain, title).filter((w) => ![...seen].some((s) => s.includes(w)));
      const rare = rest.filter((w) => (DF.get(w) || 0) < 25 || key.has(w)).sort((a, b) => rank(a) - rank(b) || (DF.get(a) || 0) - (DF.get(b) || 0) || b.length - a.length);
      const got = [];
      for (const w of rare.length ? rare : rest) { if (got.length >= 3 - k.length) break; if (!got.some((x) => x.slice(0, 4) === w.slice(0, 4))) got.push(w); }
      for (const w of got) k.push(pre(w) === w ? [w] : [pre(w), w]);   // le mot entier aussi : il porte les synonymes (polonaise = Pologne)
    }
    return k.length ? { t, k } : null;
  }
  // l'en-tête « (Auteur, 1944) » : attendu seulement en question courte, où le titre est donné sans sa parenthèse
  function head(h) {
    const sp = [...h.matchAll(SPAN)].slice(1).filter((m) => m[1] !== 'term');
    if (!sp.length) return null;
    const k = sp.map((m) => group(m[1], m[2])).filter(Boolean);
    return k.length ? { t: 'Le repère : ' + sp.map((m) => text(m[2])).join(', '), k } : null;
  }
  // « bien vu en plus » : les années et les noms propres de l'explication de l'article (contexte, fonctionnement)
  function bonus(E, taken) {
    if (!E) return [];
    const src = [E.contexte, E.fonctionnement, E.long && E.long.contexte, E.long && E.long.fonctionnement].filter(Boolean).join(' ');
    const out = [], seen = new Set(taken);
    for (const y of src.match(YR) || []) if (!seen.has(y)) { seen.add(y); out.push([y, [y]]); }
    for (const m of src.matchAll(/(?<=[^.!?«:]\s)([A-ZÉÈÀÂ][\p{Ll}-]{3,}(?:[ -](?:(?:de|du|des|la|le) )*[A-ZÉÈ][\p{Ll}-]{2,})*)/gu)) {
      const n = nz(m[1]);
      if (n.length < 5 || COMMON.has(n) || (!n.includes(' ') && (DF.get(n) || 0) >= 12) || seen.has(n) || [...seen].some((s) => s.length > 3 && (n.includes(s) || s.includes(n)))) continue;
      seen.add(n); out.push([m[1], [n]]);
    }
    return out.slice(0, 6);
  }
  const COMMON = new Set('etats etat moyen crise origines guerre premiere seconde grande grand nord ouest europe europeens occident occidentaux allies nations empire empires republique monde histoire'.split(' '));
  const years = (s) => [...new Set((String(s).match(YR) || []).map(Number))];
  return { nz, point, head, bonus, years };
})();
const EXPL = Object.fromEntries(ordered.map((f) => { try { return [f.file, JSON.parse(fs.readFileSync(path.join(ROOT, 'explications', f.file.replace(/\.html$/, '.json')), 'utf8'))]; } catch { return [f.file, {}]; } }));
const explTxt = (E) => (E ? [E.contexte, E.fonctionnement, E.long && E.long.contexte, E.long && E.long.fonctionnement].filter(Boolean).join(' ') : '');
const BODY = {};   // texte de chaque article, par fiche (années de référence des questions de cours)
for (const f of ordered) {
  for (const block of f.html.split('<div class="entry" id="').slice(1)) {
    const id = block.slice(0, block.indexOf('"'));
    const body = block.slice(0, block.search(/<div class="divider">|<\/section>|<div class="entry"/) >>> 0 || undefined);
    BODY[f.file + '#' + id] = text(body.replace(/^[^>]*>/, ''));
    const grab = (cls) => [...new Set([...body.matchAll(new RegExp(`<span class="${cls}">([\\s\\S]*?)<\\/span>`, 'g'))].map((m) => text(m[1])).filter((t) => t.length > 1))];
    const en = f.entries[id];
    if (!en) continue;
    const k = { date: grab('date'), person: grab('person'), place: grab('place'), chiffre: grab('chiffre'), term: grab('term').slice(1) };
    const nb = Object.values(k).reduce((n, v) => n + v.length, 0);
    if (nb < 3) continue;   // trop peu d'éléments pour être un bon sujet
    const lx = f.lex.find((l) => l.ancre === id);
    const title = new Set(BM.nz(en.titre).split(' ')), ul = body.indexOf('<ul');
    const bm = [...body.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => BM.point(m[1], title)).filter(Boolean).slice(0, 8);
    if (!bm.length) continue;
    const hp = BM.head(ul > 0 ? body.slice(0, ul) : ''), E = EXPL[f.file][id];
    const taken = [...bm, ...(hp ? [hp] : [])].flatMap((p) => p.k.flat()).concat([...title]);
    const s = { f: f.file, a: id, t: en.titre, loc: lx ? lx.loc : '', k, bm };
    if (hp) s.hp = hp;
    const x = BM.bonus(E, taken); if (x.length) s.x = x;
    s.y = BM.years(BODY[f.file + '#' + id] + ' ' + explTxt(E));
    sujets.push(s);
  }
}
// Questions de cours (questions-de-cours.txt) : questions de synthèse + barème, pour l'exercice du même nom et les contrôles de la séance
const qdc = (() => {
  let src = '';
  try { src = fs.readFileSync(path.join(ROOT, 'questions-de-cours.txt'), 'utf8'); } catch { console.warn('⚠ questions-de-cours.txt absent'); return []; }
  const out = [], ids = new Set(); let f = null, q = null;
  const slugQ = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  src.split('\n').forEach((raw, ln) => {
    const l = raw.trim(); let m;
    if (!l || l.startsWith('#')) return;
    // « == 6 » = chapitre 6 du thème 1 (module 1) ; « == M1-T3-C1 » = n'importe quelle fiche (cours d'éco, thème 2…)
    if ((m = l.match(/^==\s*(M\d+-T\d+-C\d+|\d+)\b/))) { f = /^M/.test(m[1]) ? ordered.find((x) => x.file.startsWith(m[1] + '-')) || null : ordered.find((x) => x.mod === 1 && x.th === 1 && x.ch === +m[1]) || null; if (!f) console.warn(`⚠ questions-de-cours.txt l.${ln + 1} : chapitre ${m[1]} introuvable`); q = null; return; }
    if (!f) return;
    if (l.startsWith('? ')) { q = { id: '', f: f.file, n: f.ch, q: l.slice(2).trim(), refs: [], a: [] }; out.push(q); return; }
    if (!q) return;
    if (l.startsWith('@ ')) {
      q.refs = l.slice(2).split(/\s+/).filter((id) => { if (f.entries[id]) return true; console.warn(`⚠ questions-de-cours.txt l.${ln + 1} : article « ${id} » introuvable dans le chapitre ${f.ch}`); return false; }).map((id) => [id, text(f.entries[id].titre)]);
      return;
    }
    if (l.startsWith('- ')) {
      const mm = l.slice(2).match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
      if (!mm) { console.warn(`⚠ questions-de-cours.txt l.${ln + 1} : élément attendu sans mots-clés entre crochets`); q.a.push({ t: l.slice(2).trim(), k: [] }); return; }
      q.a.push({ t: mm[1].trim(), k: mm[2].split(';').map((g) => g.split('|').map((w) => w.trim()).filter(Boolean)).filter((g) => g.length) });
    }
  });
  out.forEach((x) => {
    // années du sujet (question, barème, articles du cours et leurs explications) : une année loin de toutes est signalée « à vérifier »
    x.y = BM.years([x.q, ...x.a.map((a) => a.t), ...x.refs.map(([id]) => (BODY[x.f + '#' + id] || '') + ' ' + explTxt(EXPL[x.f][id]))].join(' '));
    let id = (x.f.startsWith('M1-T1-') ? x.n : x.f.slice(0, 8)) + ':' + slugQ(x.q).slice(0, 48); while (ids.has(id)) id += '-'; ids.add(id); x.id = id; if (!x.refs.length || x.a.length < 2) console.warn(`⚠ questions-de-cours.txt : question incomplète (${x.q})`); });
  return out.filter((x) => x.a.length >= 2);
})();
fs.writeFileSync(path.join(OUT, 'exercices.html'), tpl('exercices.html', {
  TITRE: esc(site.titre), REPRISE: asset('reprise.js'), SRS: asset('srs.js'),
  DATA: JSON.stringify({
    fiches: ordered.map((f) => ({ file: f.file, t: f.court, n: f.ch })),
    groups: Object.fromEntries(ESS_GROUPS.map((g) => [g.k, { t: g.label, c: g.c }])),
    // citations : réponse sans le commentaire qui la trahirait ; « p » = pièges écrits à la main (essentiel.json)
    cards: ordered.flatMap((f) => f.ess.filter((g) => FLASH.includes(g.k)).flatMap((g) => g.items.map((it, i) => ({ id: `${f.file}#${g.k}#${i}`, f: f.file, a: it.id, type: g.k, q: it.q, r: g.k === 'citations' ? it.r.replace(/(»)\s*(?:\(|[–-]).*$/, '$1').trim() : it.r, ...(it.p ? { p: it.p } : {}) })))),
    sujets,
    qdc,
    // plans des fiches (parties → cartes) : exercice « plan de dissertation »
    plans: ordered.filter((f) => f.plan.length >= 2).map((f) => ({ f: f.file, t: f.titre, parts: f.plan.map((p) => ({ t: p.t.replace(/^[IVX]+\.\s*/, ''), ids: p.subs.flatMap((x) => x.ids).filter((id) => f.entries[id]).map((id) => [id, f.entries[id].titre]) })).filter((p) => p.ids.length) })).filter((p) => p.parts.length >= 2),
    // vrais sujets (annales de concours, colles de la prépa) : plans transversaux sur plusieurs chapitres (dissertations.json)
    disserts: (() => {
      let D = { sujets: [] };
      try { D = JSON.parse(fs.readFileSync(path.join(ROOT, 'dissertations.json'), 'utf8')); } catch { console.warn('⚠ dissertations.json absent ou illisible'); }
      const byN = (n) => ordered.find((f) => f.ch === n);
      return D.sujets.map((x) => ({
        t: x.t, src: x.src, ch: x.ch, pb: x.pb || '',
        parts: x.parts.map((p) => ({ t: p.t, ids: p.ex.map((r) => {
          const [n, id] = r.split(':'), f = byN(+n);
          if (!f || !f.entries[id]) { console.warn(`⚠ dissertations.json : article ${r} introuvable (${x.t})`); return null; }
          return [f.file, id, f.entries[id].titre];
        }).filter(Boolean) })),
      }));
    })(),
    // dates à placer sur une frise (placer.json : frise + banques de dates par thème) : étape « Placer » de la séance
    frise: (() => {
      let P = { frise: [], themes: [] };
      try { P = JSON.parse(fs.readFileSync(path.join(ROOT, 'placer.json'), 'utf8')); } catch { return []; }
      const fOf = (c) => (ordered.find((f) => f.file.startsWith(c)) || {}).file, out = [], seen = new Set();
      const add = (c, t, y, m, d) => { const f = fOf(c), k = t.toLowerCase(); if (!f || !y || seen.has(k)) return; seen.add(k); out.push({ f, t, y, m: m || 0, d: d || 0 }); };
      P.frise.forEach((x) => add(x.c, x.t, x.y, x.m, x.d));
      (P.themes || []).forEach((th) => th.ev.forEach(([y, m, d, t]) => add(th.c, t, y, m, d)));
      return out;
    })(),
    // questions à choix multiples rédigées (quiz-questions.json) : étape « Quiz » de la séance
    quiz: (() => {
      let Q = {};
      try { Q = JSON.parse(fs.readFileSync(path.join(ROOT, 'quiz-questions.json'), 'utf8')); } catch { return []; }
      return ordered.flatMap((f) => (Q[f.file] || []).filter((x) => f.entries[x.a]).map((x, i) => ({ id: `${f.file}#${x.a}#${i}`, f: f.file, a: x.a, at: f.entries[x.a].titre, q: x.q, r: x.r, p: x.p })));
    })(),
    // chiffres clés : exercice « ordre de grandeur »
    chiffres: ordered.flatMap((f) => [...f.html.matchAll(/<div id="(chf-[^"]+)">([\s\S]*?)<\/div>\s*\n/g)].map((m) => {
      const t = text(m[2]), i = t.indexOf(' — '), link = m[2].match(/href="#([^"]+)"/);
      if (i < 0) return null;
      const nom = t.slice(0, i).trim(), num = nom.match(/^(\d+(?:[\u00a0\u202f ]\d{3})*(?:,\d+)?)\s*(.*)$/);
      if (!num) return null;
      const v = parseFloat(num[1].replace(/[\u00a0\u202f ]/g, '').replace(',', '.')), unit = num[2].trim();
      if (!/^(%|millions?|milliards?|Md ?[F$€]?|Md\$|Mt|hommes|morts|victimes|États|km²?|\$|avions\/jour)$/.test(unit)) return null;   // chiffres simples seulement (pas de dates ni d'évolutions)
      if (!(v > 0)) return null;
      return { f: f.file, a: link ? link[1] : '', v, unit, nom, txt: t.slice(i + 3).trim() };
    }).filter(Boolean)),
  }).replace(/</g, '\\u003c'),
}));

// Cartes mentales : recherche dans le lexique de toutes les fiches
fs.writeFileSync(path.join(OUT, 'carte-mentale.html'), tpl('carte-mentale.html', {
  TITRE: esc(site.titre),
  // cartes mentales interactives : une carte par chapitre, d'après le plan du cours (parties → sous-parties → articles)
  DATA: JSON.stringify({
    maps: ordered.filter((f) => f.plan.length).map((f) => ({
      file: f.file, t: f.court, n: f.ch,
      parts: f.plan.map((p) => ({ t: p.t, subs: p.subs.map((s) => ({
        t: s.t, arts: s.ids.filter((id) => f.entries[id]).map((id) => ({ a: id, t: f.entries[id].titre, d: f.entries[id].point, e: f.essIds.has(id) ? 1 : 0 })),
      })).filter((s) => s.arts.length) })).filter((p) => p.subs.length),
    })),
  }).replace(/</g, '\\u003c'),
}));

// Page de vérification (pour l'auteur du site)
const rows = fiches.map((f) => `<tr><td>${esc(f.file)}</td><td>Module ${f.mod} · Thème ${f.th} · n°${f.ch}</td><td>${esc(f.titre)}</td><td>${f.nbCartes}</td><td>${f.lex.length}</td></tr>`).join('');
const bad = ignores.map((i) => `<li><b>${esc(i.file)}</b> — ${esc(i.raison)}</li>`).join('');
fs.writeFileSync(path.join(OUT, 'verification.html'), tpl('verification.html', {
  TITRE: esc(site.titre), ROWS: rows || '<tr><td colspan="5">Aucune fiche trouvée.</td></tr>',
  IGNORES: bad ? `<div class="alert"><h2>⚠ Fichiers ignorés</h2><ul>${bad}</ul><p>Renomme-les selon le modèle pour qu'ils apparaissent sur le site.</p></div>` : '<p class="ok">✓ Tous les fichiers du dossier « cours » sont bien reconnus.</p>',
  DATE: new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }),
}));

// PDF de chaque fiche, avec la mise en page d'impression.
// Le lexique et l'index du PDF indiquent le numéro de page de chaque entrée :
// 1er passage pour repérer sur quelle page tombe chaque carte, 2e passage pour écrire « p. N ».
let HAS_PDFTOTEXT = true;
try { execFileSync('pdftotext', ['-v'], { stdio: 'ignore' }); } catch { HAS_PDFTOTEXT = false; console.warn('⚠ pdftotext absent : PDF sans numéros de page dans le lexique.'); }

// cibles = toutes les ancres vers lesquelles pointent le lexique et l'index
const collectTargets = () => {
  const ids = new Set();
  document.querySelectorAll('.lexitem a[href^="#"], .idxgrid > div > a[href^="#"]').forEach((a) => ids.add(a.getAttribute('href').slice(1)));
  return [...ids].filter((id) => document.getElementById(id));
};
const placeMarkers = (ids) => {
  ids.forEach((id, k) => {
    const el = document.getElementById(id);
    const m = document.createElement('span');
    m.textContent = ` QQ${k}QQ `;
    m.style.cssText = 'font-size:6px;color:#fff;letter-spacing:0;';
    el.insertBefore(m, el.firstChild);
  });
};
const writePages = (pages) => {
  const st = document.createElement('style');
  st.textContent = '.hgg-pg{font-weight:500;color:#B8B1A3;font-size:7pt;white-space:nowrap}' +
    '.lexitem .hgg-pg::before{content:" · "}.idxgrid .hgg-pg{font-size:7.5pt;margin-left:4px}';
  document.head.appendChild(st);
  document.querySelectorAll('.lexitem').forEach((li) => {
    const a = li.querySelector('a[href^="#"]');
    const p = a && pages[a.getAttribute('href').slice(1)];
    if (!p) return;
    const s = document.createElement('span');
    s.className = 'hgg-pg';
    s.textContent = 'p. ' + p;
    (li.querySelector('.loc') || a).after(s);
  });
  document.querySelectorAll('.idxgrid > div').forEach((d) => {
    const a = d.querySelector(':scope > a[href^="#"]');
    const p = a && pages[a.getAttribute('href').slice(1)];
    if (!p) return;
    const s = document.createElement('span');
    s.className = 'hgg-pg';
    s.textContent = 'p. ' + p;
    d.appendChild(s);
  });
};

if (HAS_PDF) {
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage();
  const tmp = path.join(OUT, '.tmp.pdf');
  for (const f of fiches) {
    const url = pathToFileURL(path.join(OUT, 'telechargements', f.file)).href;
    const out = path.join(OUT, 'telechargements', pdfName(f.file));
    const load = async () => { await page.goto(url, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); };
    let pages = null;
    if (HAS_PDFTOTEXT) {
      await load();
      const ids = await page.evaluate(collectTargets);
      await page.evaluate(placeMarkers, ids);
      await page.pdf({ path: tmp, preferCSSPageSize: true, printBackground: true });
      const txt = execFileSync('pdftotext', [tmp, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      pages = {};
      txt.split('\f').forEach((pg, n) => { for (const m of pg.matchAll(/QQ(\d+)QQ/g)) pages[ids[+m[1]]] = n + 1; });
      fs.rmSync(tmp, { force: true });
      const found = Object.keys(pages).length;
      if (found < ids.length) console.warn(`⚠ ${f.file} : ${ids.length - found} entrée(s) sans numéro de page`);
    }
    await load();
    if (pages) await page.evaluate(writePages, pages);
    await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  }
  await browser.close();
  console.log(`✓ ${fiches.length} PDF généré(s)` + (HAS_PDFTOTEXT ? ', avec numéros de page dans le lexique et l\'index' : ''));
}

// Appli installable + hors ligne : manifeste et service worker (liste des pages à garder sous la main)
fs.writeFileSync(path.join(OUT, 'manifest.webmanifest'), JSON.stringify({
  name: site.titre || "L'HGG en un peu plus de 2 min", short_name: "L'HGG", lang: 'fr', id: './index.html', start_url: './index.html', scope: './', display: 'standalone', display_override: ['standalone', 'minimal-ui'],
  // Chrome (ordinateur) : un lien vers le site, par exemple l'envoi de My Prépa, s'ouvre dans l'appli installée, dans sa fenêtre déjà ouverte
  launch_handler: { client_mode: ['navigate-existing', 'auto'] },
  background_color: '#F7F5F0', theme_color: '#1C1C1A', description: 'Fiches, flashcards et exercices pour réviser l\'HGG en prépa.',
  icons: [{ src: 'assets/icone-192.png?v=' + ICON_V, sizes: '192x192', type: 'image/png' }, { src: 'assets/icone-512.png?v=' + ICON_V, sizes: '512x512', type: 'image/png' }, { src: 'assets/icone-512.png?v=' + ICON_V, sizes: '512x512', type: 'image/png', purpose: 'maskable' }, { src: 'assets/icone.svg', sizes: 'any', type: 'image/svg+xml' }],
}, null, 2));
{
  // tous les fichiers du site, chacun avec l'empreinte de son contenu (le service worker ne retélécharge que ceux qui changent)
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const files = walk(OUT).map((f) => path.relative(OUT, f).split(path.sep).join('/')).filter((f) => f !== 'sw.js' && !f.startsWith('.')).sort()
    .map((f) => {
      let b = fs.readFileSync(path.join(OUT, f));
      // un PDF porte sa date de fabrication : on l'ignore, sinon il serait retéléchargé à chaque publication
      if (f.endsWith('.pdf')) b = Buffer.from(b.toString('latin1').replace(/\/(CreationDate|ModDate) \([^)]*\)|\/ID \[[^\]]*\]/g, ''), 'latin1');
      return [f, createHash('sha1').update(b).digest('hex').slice(0, 10)];
    });
  // ordre de téléchargement : les pages d'abord, puis données et styles, les drapeaux et les PDF en dernier
  const rank = (f) => f === 'index.html' ? 0 : f.endsWith('.html') ? 1 : /\.(json|css|js|webmanifest)$/.test(f) ? 2 : f.startsWith('assets/drapeaux/') ? 4 : f.endsWith('.pdf') ? 5 : 3;
  files.sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
  files.unshift(['./', files.find((x) => x[0] === 'index.html')[1]]);
  const htmls = files.filter(([f]) => f.endsWith('.html')).map(([f]) => fs.readFileSync(path.join(OUT, f), 'utf8'));
  const fonts = [...new Set(htmls.flatMap((t) => t.match(/https:\/\/fonts\.googleapis\.com\/css2\?[^"']+/g) || []).map((u) => u.replace(/&amp;/g, '&')))];
  const ext = [...new Set((asset('sync.js').match(/https:\/\/www\.gstatic\.com\/firebasejs\/[^'"]+/g) || []))];
  const V = createHash('sha1').update(JSON.stringify([files, fonts, ext, asset('sw.js')])).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(OUT, 'sw.js'), asset('sw.js').replace('__V__', V).replace('__FILES__', JSON.stringify(files)).replace('__FONTS__', JSON.stringify(fonts)).replace('__EXT__', JSON.stringify(ext)));
  console.log(`✓ hors ligne : ${files.length} fichiers, ${(files.reduce((n, [f]) => n + (f === './' ? 0 : fs.statSync(path.join(OUT, f)).size), 0) / 1048576).toFixed(1)} Mo, ${fonts.length} polices`);
}

console.log(`✓ ${fiches.length} fiche(s), ${lexique.length} entrées de lexique → _site/`);
for (const i of ignores) console.warn(`⚠ Ignoré : ${i.file} — ${i.raison}`);
