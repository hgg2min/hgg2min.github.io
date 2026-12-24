// Les camaïeux au choix (réglages ▸ Ambiance).
// Le site est dessiné en « Bleu nuit ». Après la construction, chaque bleu des feuilles de style devient une variable
// (--b-rrvvbb) qui garde le bleu d'origine par défaut ; les autres palettes redonnent une valeur à ces variables et posent
// une couleur qui contraste sur la seule chose à faire. Les sources n'ont rien à changer : écrire les bleus comme d'habitude.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const PALETTES = JSON.parse(fs.readFileSync(new URL('./teintes.json', import.meta.url), 'utf8')).palettes;

// couleurs qui ne changent jamais : drapeaux, logo Google, code couleur des notions, ciel de l'accueil (celui du film d'entrée)
const INTOUCHABLES = new Set(['0038b8', '002a8f', '1c5fa8', '024fa2', '010066', '3c3b6e', '0055a4', '012169', '0039a6', '000095', '5b92e5', '003399', '000080', '21468b', '003893', '4285f4']);

const rvb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (v) => v.map((x) => (+x).toString(16).padStart(2, '0')).join('');
function tsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2;
  let h = 0, s = 0;
  if (M !== m) {
    const d = M - m;
    s = l > 0.5 ? d / (2 - M - m) : d / (M + m);
    h = 60 * (M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4);
  }
  return [h, s, l];
}
function deTsl(h, s, l) {
  const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return '#' + hex([f(0), f(8), f(4)]).toUpperCase();
}
const estBleu = (h) => { const [t, s] = tsl(rvb(h)); return t >= 200 && t <= 245 && s >= 0.08; };
// la couleur d'une palette qui remplace un bleu : table fixe pour les principaux, sinon même clarté dans la teinte de la palette
const teinte = (p, h) => {
  if (p.fixe && p.fixe[h]) return p.fixe[h];
  const [, s, l] = tsl(rvb(h));
  return deTsl(p.hue, Math.min(1, s * p.sat), l);
};

const COULEUR = /#([0-9a-fA-F]{6})(?![0-9a-fA-F])|rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)/g;
// dans du code, on ne touche qu'à ce qui suit une propriété CSS (« color:…#0f1b33 »), jamais à une donnée ('#0f1b33')
const PROPRIETE = /(?:color|background(?:-color|-image)?|border(?:-[a-z]+)*|fill|stroke|box-shadow|text-shadow|outline(?:-color)?|--[a-z0-9-]+)\s*:[^;{}"'`\n]*$/i;

function remplacer(texte, partout, vus, garder) {
  return texte.replace(COULEUR, (m, h6, r, v, b, a, pos, tout) => {
    const h = h6 ? h6.toLowerCase() : hex([r, v, b]);
    if (h.length !== 6 || garder.has(h) || !estBleu(h)) return m;
    if (!partout && !PROPRIETE.test(tout.slice(Math.max(0, pos - 220), pos))) return m;
    vus.add(h);
    const x = `var(--b-${h},#${h})`;
    return a === undefined || +a >= 1 ? x : `color-mix(in srgb,${x} ${+(a * 100).toFixed(1)}%,transparent)`;
  });
}
const page = (html, vus, garder) => html.split(/(<style[^>]*>[\s\S]*?<\/style>)/).map((bloc) => remplacer(bloc, bloc.startsWith('<style'), vus, garder)).join('');

// les règles d'une palette : ses fonds, ses bleus redéfinis, et la couleur qui contraste sur la chose à faire
function regles(p, bleus) {
  const S = `:root[data-amb=${p.k}]`, jour = `${S}[data-theme=light]`, nuit = `${S}[data-theme=dark]`;
  const ink = teinte(p, '0f1b33'), v = (h) => teinte(p, h);
  const cta = p.cta, sur = p.surCta, ctaN = p.ctaNuit || cta, surN = p.surCtaNuit || sur;
  const contraste = (s, c, o) => `${s} .hgg-nav a.here{box-shadow:inset 0 -2px 0 ${c}!important}
${s} .gq .gbtn,${s} .hero .hgo,${s}[data-page] .btn.primary{background:${c}!important;border-color:${c}!important;color:${o}!important}
${s} .hero .barre i,${s} #hgg-prog .fill span{background:${c}!important}
${s} .hero .hj b{color:${c}!important}
${s} .hero .hr .done i{background:${c}!important;border-color:${c}!important}
${s} .hero .hr i svg{stroke:${o}!important}
${s} :is(.lhead h1,.sec,.st-t,#stats .sect,#main .sect,.plan .ph h2,.rank .rh h2,.chart h3,.tdb .tt b,.hgg-crumb b){color:color-mix(in srgb,${c} 82%,var(--ink))!important}
${s} :is(.it .ic,.ec .ic){color:${c}!important}
${s} :is(.gf,.gs,.ec,.tdb){border-top:3px solid ${c}!important}
${s} :is(.gf,.gs) .gbtn{border-color:${c}!important;background:color-mix(in srgb,${c} 12%,transparent)!important}
${s} .tdb{background:color-mix(in srgb,${c} 11%,var(--bg))!important}
${s} :is(.tdb .av-avion,.tdb .av-trace){color:${c}}
${s}[data-page=progression] .chart{border-top:2px solid color-mix(in srgb,${c} 55%,transparent)!important}
${s}[data-page=progression] .tile{border-left:3px solid ${c}!important}
${s} :is(.gdate .quand b,.tile b,.rk-now b){color:color-mix(in srgb,${c} 82%,var(--ink))!important}
${s} .paliers rect.ici{fill:${c}!important}
${s} .paliers rect.ok{fill:color-mix(in srgb,${c} 55%,transparent)!important}
${s} .rank .gbar i{background:${c}!important}`;
  let css = `${S}{--hgg-top:${ink};--bg:light-dark(${p.fond},${v('0a0f1c')});--bg2:light-dark(${v('f4f7fb')},${v('161f33')});--card:light-dark(${p.fond},${v('111829')});--line:light-dark(${v('e6eaf1')},${v('232d45')});${bleus.map((h) => `--b-${h}:${v(h)}`).join(';')}}
${nuit}{--hgg-top:${v('070b14')}}
${contraste(S, cta, sur)}
${contraste(nuit, ctaN, surN)}`;
  if (p.clair) {
    const q = `${S} .gq`, h = `${S} .hero`;
    css += `\n${q} .gk,${q} small,${h} .hk,${h} .hs,${h} .hj span{color:${p.clair}!important;opacity:1!important}`;
  }
  if (p.grad) {
    // l'or en texte vire au marron : les titres et les chiffres restent à l'encre, l'or est sur les traits et les icônes
    css += `\n${S} :is(.lhead h1,.sec,.st-t,#stats .sect,#main .sect,.plan .ph h2,.rank .rh h2,.chart h3,.tdb .tt b,.hgg-crumb b,.gdate .quand b,.tile b,.rk-now b){color:var(--ink)!important}`;
    // l'or : un métal calme, et un reflet qui suit la souris (--mx, --my posés par theme.js)
    const b = `${S} .gq .gbtn,${S} .hero .hgo,${S}[data-page] .btn.primary`;
    const lum = 'radial-gradient(130px circle at var(--mx,-300px) var(--my,-300px),rgba(255,251,230,.95),rgba(255,240,180,.35) 45%,rgba(255,240,180,0) 72%)';
    css += `\n${b}{background:${lum},${p.grad}!important;border-color:transparent!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.45)}
${S} .hero .hj b{background:radial-gradient(150px circle at var(--mx,-300px) var(--my,-300px),#FFF6CF,rgba(255,246,207,0) 70%),${p.grad}!important;-webkit-background-clip:text!important;background-clip:text!important;color:transparent!important}
${S} .hero .hj b span{color:inherit}`;
  }
  if (p.bloc) {
    // grand bloc clair au lieu du bloc sombre, en mode jour seulement
    const [r, g, b] = rvb(ink.slice(1)), a = (x) => `rgba(${r},${g},${b},${x})`;
    const h = `${jour}[data-page=progression] .hero`, q = `${jour}[data-page=reviser] .gq`;
    css += `\n${q},${h}{background:${p.bloc}!important;color:${ink}!important;border-color:${p.bloc}!important}
${h} h2,${h} .hr li a{color:${ink}!important}
${h} .hr{border-top-color:${a(0.18)}!important}${h} .hr i{border-color:${a(0.5)}}
${h} .barre{background:${a(0.14)}!important}${h} .compte{color:${a(0.62)}!important}`;
  }
  return css;
}

/**
 * Passe sur le site construit : écrit assets/teintes.css et relie chaque page à cette feuille.
 * @param {string} dossier le dossier « _site »
 * @returns {number} nombre de bleus devenus réglables
 */
export function teinter(dossier) {
  const vus = new Set();
  const garder = new Set(INTOUCHABLES);
  // le ciel de l'accueil reste celui du film d'entrée, quelle que soit la palette
  const parcours = fs.readFileSync(new URL('./assets/parcours.css', import.meta.url), 'utf8');
  for (const bloc of parcours.matchAll(/[^{}]*\{[^{}]*\}/g)) if (bloc[0].split('{')[0].includes('.vue')) for (const m of bloc[0].matchAll(/#([0-9a-fA-F]{6})/g)) garder.add(m[1].toLowerCase());

  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const pages = walk(dossier).filter((f) => f.endsWith('.html') && !path.relative(dossier, f).startsWith('telechargements'));
  const sorties = pages.map((f) => [f, page(fs.readFileSync(f, 'utf8'), vus, garder)]);
  const site = path.join(dossier, 'assets', 'site.css');
  fs.writeFileSync(site, remplacer(fs.readFileSync(site, 'utf8'), true, vus, garder));

  const bleus = [...vus].sort();
  const css = PALETTES.map((p) => regles(p, bleus)).join('\n') + '\n';
  fs.writeFileSync(path.join(dossier, 'assets', 'teintes.css'), css);
  const v = createHash('sha1').update(css).digest('hex').slice(0, 8);
  for (const [f, html] of sorties) {
    if (!html.includes('</head>')) { fs.writeFileSync(f, html); continue; }
    const base = '../'.repeat(path.relative(dossier, f).split(path.sep).length - 1);
    fs.writeFileSync(f, html.replace('</head>', `<link rel="stylesheet" href="${base}assets/teintes.css?v=${v}">\n</head>`));
  }
  return bleus.length;
}

// ce dont le menu des réglages a besoin pour montrer les pastilles
export const PASTILLES = PALETTES.map((p) => ({ k: p.k, t: p.t, or: !!p.grad, sw: [teinte(p, '0f1b33'), teinte(p, 'f4f7fb'), p.cta] }));
