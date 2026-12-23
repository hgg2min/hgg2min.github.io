// Synchronisation des révisions entre appareils (Firebase : connexion Google + base Firestore).
// Sans connexion, le site marche comme avant (tout reste dans le navigateur).
// Une fois connecté, ces données suivent le compte : cibles « par cœur », progression des flashcards, thème.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged, reauthenticateWithPopup } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, onSnapshot, collection, query, orderBy, limit, getDocs, where, getCountFromServer, serverTimestamp, Timestamp, deleteDoc, addDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyDcPqIF0AqW6hpU2rilFO07gIjVgmuUmYc',
  authDomain: 'hgg-cb0c6.firebaseapp.com',
  projectId: 'hgg-cb0c6',
  storageBucket: 'hgg-cb0c6.firebasestorage.app',
  messagingSenderId: '856312000156',
  appId: '1:856312000156:web:86ca815718afa802c40759',
});
const auth = getAuth(app);
const db = getFirestore(app);

const KEYS = ['hgg-pts', 'hgg-qdc', 'hgg-srs', 'hgg-pc-perso', 'hgg-pc-off', 'hgg-ess-perso', 'hgg-ess-off', 'hgg-theme', 'hgg-maps', 'hgg-defi', 'hgg-placer', 'hgg-placer-srs', 'hgg-pseudo', 'hgg-pb', 'hgg-srs-log', 'hgg-read', 'hgg-frises', 'hgg-kholles', 'hgg-annales', 'hgg-frises-ex', 'hgg-ambiance', 'hgg-texte', 'hgg-erreurs', 'hgg-last', 'hgg-plan', 'hgg-plan-done', 'hgg-sprint', 'hgg-ordres', 'hgg-rappel', 'hgg-seances', 'hgg-xp', 'hgg-quiz', 'hgg-echeances', 'hgg-methode', 'hgg-grilles', 'hgg-err-del'];
const MOD = 'hgg-mod';   // date de dernière modification locale de chaque donnée
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  raw: Storage.prototype.setItem,
};
const mods = () => { try { return JSON.parse(ls.get(MOD)) || {}; } catch (e) { return {}; } };

// Toute écriture locale d'une de nos données est datée puis envoyée (après 1,5 s de calme)
let user = null, timer = 0, applying = false;
Storage.prototype.setItem = function (k, v) {
  ls.raw.call(this, k, v);
  // (la date de modification est posée par nav.js, chargé avant ce module, même hors ligne)
  if (this === localStorage && KEYS.includes(k) && !applying) {
    if (user) { clearTimeout(timer); timer = setTimeout(upload, 1500); }
  }
};

function setLocal(k, v) {
  applying = true; window.__hggApplying = true;
  try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {}
  applying = false; window.__hggApplying = false;
}
// retour du réseau : on renvoie tout de suite ce qui a été fait hors ligne
window.addEventListener('online', () => setTimeout(async () => {
  if (!user || !ref) return;
  try { const snap = await getDoc(ref); apply(snap.exists() ? snap.data() : null); await upload(); } catch (e) {}
}, 800));

// Fusion : progression carte par carte (la révision la plus récente gagne), le reste en bloc (la version la plus récente gagne)
function mergeSrs(a, b) {
  const A = JSON.parse(a || '{}'), B = JSON.parse(b || '{}'), out = { ...A };
  for (const [id, v] of Object.entries(B)) {
    if (id === '_new') { if (!A._new || (v.day === A._new.day ? v.count > A._new.count : v.day > A._new.day)) out._new = v; continue; }
    if (!A[id] || (v.t || 0) > (A[id].t || 0)) out[id] = v;
  }
  return JSON.stringify(out);
}

// Registre des points : une ligne par appareil, on garde de chaque appareil sa version la plus récente (rien ne se perd)
function mergePts(a, b) {
  let A = {}, B = {};
  try { A = JSON.parse(a || '{}') || {}; } catch (e) {}
  try { B = JSON.parse(b || '{}') || {}; } catch (e) {}
  const out = { dev: { ...(A.dev || {}) } };
  for (const [id, v] of Object.entries(B.dev || {})) if (v && (!out.dev[id] || (v.t || 0) > (out.dev[id].t || 0))) out.dev[id] = v;
  return JSON.stringify(out);
}

// Carnet « Mes erreurs » : erreur par erreur (la version la plus récemment modifiée gagne), en tenant compte
// des erreurs retirées (« Je savais ») sur l'autre appareil, notées dans hgg-err-del avec leur date
function mergeErr(la, ra, ld, rd) {
  const P = (x) => { try { return JSON.parse(x || '{}') || {}; } catch (e) { return {}; } };
  const A = P(la), B = P(ra), D = { ...P(ld) }, old = Date.now() - 90 * 864e5;
  for (const [id, t] of Object.entries(P(rd))) if (!D[id] || t > D[id]) D[id] = t;
  for (const id of Object.keys(D)) if (D[id] < old) delete D[id];
  const at = (v) => (v && (v.m || v.t)) || 0, out = {};
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const v = at(B[id]) > at(A[id]) ? B[id] : A[id] || B[id];
    if (v && !(D[id] >= at(v))) out[id] = v;
  }
  return [JSON.stringify(out), JSON.stringify(D)];
}

let ref = null, unsub = null;
async function upload() {
  if (!user) return;
  const data = {}, m = mods();
  for (const k of KEYS) data[k] = ls.get(k);
  setStatus('Synchronisation…');
  try {
    await setDoc(ref, { data, mod: m, at: Date.now() }, { merge: true });
    setStatus('Synchronisé');
  } catch (e) { setStatus('Échec de la synchronisation'); }
}

function apply(remote) {
  if (!remote || !remote.data) return false;
  const m = mods(), rm = remote.mod || {};
  let changed = false, mc = false, up = false;
  const take = (k, nv, lv, rv) => {
    if (nv !== rv) up = true;   // fusion : l'autre appareil n'a pas encore ce résultat, on le renvoie
    if (nv !== lv) { setLocal(k, nv); changed = true; }
    // on garde la date de la version adoptée : sinon l'envoi suivant ferait passer la donnée pour plus ancienne qu'elle n'est
    const t = Math.max(m[k] || 0, rm[k] || 0);
    if (t !== (m[k] || 0)) { m[k] = t; mc = true; }
  };
  for (const k of KEYS) {
    if (k === 'hgg-err-del') continue;   // fusionné avec le carnet d'erreurs
    const lv = ls.get(k), rv = remote.data[k];
    if (k === 'hgg-erreurs') {
      const ld = ls.get('hgg-err-del'), rdl = remote.data['hgg-err-del'];
      if ((rv == null || rv === lv) && (rdl == null || rdl === ld)) continue;
      const [ne, nd] = mergeErr(lv, rv, ld, rdl);
      take(k, ne, lv, rv); take('hgg-err-del', nd, ld, rdl);
      continue;
    }
    if (rv == null || rv === lv) continue;
    let nv;
    if (k === 'hgg-srs') nv = mergeSrs(lv, rv);
    else if (k === 'hgg-pts') nv = mergePts(lv, rv);
    else nv = (rm[k] || 0) > (m[k] || 0) ? rv : lv;
    if (nv === lv) continue;
    take(k, nv, lv, rv);
  }
  if (mc) { try { ls.raw.call(localStorage, MOD, JSON.stringify(m)); } catch (e) {} }
  if (up && user) { clearTimeout(timer); timer = setTimeout(upload, 1500); }
  if (changed) window.dispatchEvent(new Event('hgg-sync'));   // les pages se mettent à jour (thème, cibles, flashcards)
  return changed;
}

// ---------- classement de l'exercice « Placer » (collection publique « classement », un document par compte) ----------
// Chaque série jouée seul ajoute : nombre de séries, somme des réussites (%), somme des écarts (années ou km).
const pseudo = () => {
  try { const p = JSON.parse(localStorage.getItem('hgg-pseudo')); if (p) return String(p).slice(0, 24); } catch (e) {}
  const n = ((user && user.displayName) || 'Anonyme').trim().split(/\s+/);
  return n[0] + (n[1] ? ' ' + n[1][0].toUpperCase() + '.' : '');
};
window.HGG_CLOUD = {
  ready: true,
  user: () => (user ? { uid: user.uid, nom: pseudo() } : null),
  async addPlacer(kind, pct, errSum, errN) {
    if (!user) return false;
    const ref_ = doc(db, 'classement', user.uid);
    const cur = (await getDoc(ref_)).data() || {};
    const k = cur[kind] || { n: 0, sum: 0, err: 0, q: 0 };
    k.n += 1; k.sum += pct; k.err += errSum; k.q += errN; k.avg = Math.round(k.sum / k.n * 10) / 10;
    await setDoc(ref_, { nom: pseudo(), [kind]: k, at: Date.now() }, { merge: true });
    return true;
  },
  // classement aux points : chacun publie son total (tous les exercices du site), ses points de la semaine et son grade
  async pushXp(force) {
    if (!user) return false;
    let xp = 0; try { xp = window.HGG_RANK ? window.HGG_RANK.score() : Math.round((JSON.parse(localStorage.getItem('hgg-xp')) || {}).xp || 0); } catch (e) {}
    const P = window.HGG_PTS, w = P ? Math.round(P.week()) : 0, wk = P ? P.weekId() : '';
    const k = 'hgg-xp-sent', last = localStorage.getItem(k), sig = user.uid + ':' + xp + ':' + w + ':' + wk;
    if (last === sig && !force) return true;
    const g = window.HGG_RANK ? window.HGG_RANK.now().k : 0;
    await setDoc(doc(db, 'classement', user.uid), { nom: pseudo(), xp, g, w, wk, at: Date.now() }, { merge: true });
    try { localStorage.setItem(k, sig); } catch (e) {}
    return true;
  },
  async topXp() {
    const snap = await getDocs(query(collection(db, 'classement'), orderBy('xp', 'desc'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, nom: d.data().nom, xp: d.data().xp || 0, g: d.data().g || 0, w: d.data().w || 0, wk: d.data().wk || '' }));
  },
  // « Signaler une erreur » : un document par signalement, lisible seulement par l'administrateur
  async report(r) {
    if (!user) throw new Error('login');
    await addDoc(collection(db, 'signalements'), {
      page: String(r.page || '').slice(0, 200), ref: String(r.ref || '').slice(0, 120), titre: String(r.titre || '').slice(0, 200),
      texte: String(r.texte || '').slice(0, 1000), uid: user.uid, nom: String(user.displayName || pseudo()).slice(0, 60), at: serverTimestamp(),
    });
    return true;
  },
  async rename() { if (user) await setDoc(doc(db, 'classement', user.uid), { nom: pseudo(), at: Date.now() }, { merge: true }); },
  async top(kind) {
    const snap = await getDocs(query(collection(db, 'classement'), orderBy(kind + '.avg', 'desc'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
};
// connexion Google (écran d'accès et menu ☰) : fenêtre, ou redirection si les fenêtres sont bloquées (iPhone, appli installée)
window.HGG_CLOUD.login = async () => {
  const provider = new GoogleAuthProvider();
  try { await signInWithPopup(auth, provider); }
  catch (err) {
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(auth, provider);
    if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') {
      if (window.HGG_GATE && !user) window.HGG_GATE.close(err.code === 'auth/network-request-failed' ? 'Pas de connexion internet : réessaie dans un instant.' : 'Connexion impossible (' + err.code + ').');
      else alert('Connexion impossible : ' + err.code);
    }
  }
};
// Google Agenda (lecture seule) : jeton d'accès demandé à la volée, jamais enregistré (il expire au bout d'une heure).
// Sert au tableau de bord à repérer les DS et colles de géopolitique comme prochaine échéance.
window.HGG_CLOUD.calendarToken = async () => {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/calendar.readonly');
  const res = auth.currentUser ? await reauthenticateWithPopup(auth.currentUser, provider) : await signInWithPopup(auth, provider);
  const cred = GoogleAuthProvider.credentialFromResult(res);
  return cred && cred.accessToken;
};
window.dispatchEvent(new Event('hgg-cloud'));

// ---------- lieu approximatif d'un compte (pays et région), pour que l'administrateur sache d'où viennent les comptes ----------
// Estimé par le service public ipwho.is d'après la connexion de l'appareil (il ne reçoit rien d'autre). L'adresse IP
// n'est ni gardée ni enregistrée. Le résultat est retenu 12 h sur l'appareil (clé sans « hgg- » : non synchronisée).
async function lieu() {
  try {
    const c = JSON.parse(localStorage.getItem('lieu') || 'null');
    if (c && Date.now() - c.at < 12 * 3600e3) return c;
    const stop = new AbortController(); setTimeout(() => stop.abort(), 6000);
    const x = await (await fetch('https://ipwho.is/?lang=fr', { signal: stop.signal, referrerPolicy: 'no-referrer' })).json();
    if (!x || x.success === false || !x.country_code) return null;
    const L = { pays: String(x.country_code).slice(0, 2), region: String(x.region || '').slice(0, 60), at: Date.now() };
    localStorage.setItem('lieu', JSON.stringify(L));
    return L;
  } catch (e) { return null; }
}
// fiche du compte (nom, dernière visite, lieu) pour la liste de l'administrateur
async function ficheCompte(u) {
  const ref_ = doc(db, 'comptes', u.uid), base = { nom: String(u.displayName || pseudo()).slice(0, 60), vu: serverTimestamp() };
  const L = await lieu();
  if (user !== u) return;
  // tant que les nouvelles règles Firestore ne sont pas publiées, le lieu est refusé : on enregistre alors sans lui
  if (L) await setDoc(ref_, { ...base, pays: L.pays, region: L.region }).catch(() => setDoc(ref_, base));
  else await setDoc(ref_, base, { merge: true });
}
function ouEst(x) {
  if (!x || !x.pays) return '';
  let pays = x.pays;
  try { pays = new Intl.DisplayNames(['fr'], { type: 'region' }).of(x.pays); } catch (e) {}
  return (x.region ? x.region + ', ' : '') + pays;
}

// ---------- présence : chaque navigateur ouvert sur le site signale « je suis là » toutes les minutes ----------
// Document anonyme presence/<identifiant aléatoire> = { at: heure du serveur }. Aucune donnée personnelle.
// Seuls les comptes administrateurs (document admins/<uid> créé à la main dans la console Firebase) peuvent compter.
const PID = (() => {
  try {
    let id = localStorage.getItem('hgg-presence-id');
    if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); ls.raw.call(localStorage, 'hgg-presence-id', id); }
    return id;
  } catch (e) { return null; }
})();
let lastBeat = 0;
// Connecté : on ajoute son nom (visible seulement par l'administrateur, c'est indiqué dans la section Compte).
function beat(force) {
  if (!PID || document.visibilityState !== 'visible' || (!force && Date.now() - lastBeat < 50000)) return;
  lastBeat = Date.now();
  const ref_ = doc(db, 'presence', PID);
  const who = user ? { uid: user.uid, nom: String(user.displayName || pseudo()).slice(0, 40) } : {};
  setDoc(ref_, { at: serverTimestamp(), ...who }).catch(() => { if (user) setDoc(ref_, { at: serverTimestamp() }).catch(() => {}); });
}
beat();
setInterval(beat, 60000);
document.addEventListener('visibilitychange', beat);

let admin = false, live = null, liveTimer = 0, diag = '';
// diagnostic du compteur : ajouter #admin à l'adresse d'une page affiche l'UID et l'état de la vérification
const DIAG = /admin/.test(location.hash + location.search);
async function countLive() {
  if (!admin) return;
  const since = (ms) => getCountFromServer(query(collection(db, 'presence'), where('at', '>', Timestamp.fromMillis(ms))));
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  try {
    const [a, b] = await Promise.all([since(Date.now() - 150000), since(midnight.getTime())]);
    live = { now: a.data().count, today: b.data().count };
  } catch (e) { live = { err: true }; }
  showLive();
}
// liste des personnes : en ligne maintenant, puis venues aujourd'hui
let who = null, whoOpen = false;
async function loadWho() {
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
  try {
    const snap = await getDocs(query(collection(db, 'presence'), where('at', '>', Timestamp.fromMillis(midnight.getTime())), orderBy('at', 'desc'), limit(500)));
    const now = Date.now(), people = new Map(); let anonOn = 0, anonDay = 0;
    snap.docs.forEach((d) => {
      const x = d.data(), t = x.at ? x.at.toMillis() : 0, on = now - t < 150000;
      if (!x.uid) { anonDay++; if (on) anonOn++; return; }
      const p = people.get(x.uid);
      if (!p || p.t < t) people.set(x.uid, { nom: x.nom || 'Sans nom', t, on: on || (p && p.on) });
      else if (on) p.on = true;
    });
    try { (await getDocs(query(collection(db, 'comptes'), orderBy('vu', 'desc'), limit(500)))).forEach((d) => { const p = people.get(d.id); if (p) p.ou = ouEst(d.data()); }); } catch (e) {}
    who = { list: [...people.values()].sort((a, b) => (b.on - a.on) || (b.t - a.t)), anonOn, anonDay };
  } catch (e) { who = { err: e.code || e.message }; }
  showLive();
}
// ---------- administrateur : tous les comptes, avec « Exclure » / « Réintégrer » ----------
let accOpen = false, accs = null;
async function loadAccounts() {
  try {
    const [cs, bs] = await Promise.all([getDocs(query(collection(db, 'comptes'), orderBy('vu', 'desc'), limit(500))), getDocs(collection(db, 'bannis'))]);
    const banned = new Map(bs.docs.map((d) => [d.id, d.data()]));
    const list = cs.docs.map((d) => ({ id: d.id, ou: ouEst(d.data()), nom: d.data().nom || 'Sans nom', vu: d.data().vu ? d.data().vu.toMillis() : 0, ban: banned.has(d.id) }));
    for (const [id, x] of banned) if (!list.some((p) => p.id === id)) list.push({ id, nom: x.nom || 'Sans nom', vu: 0, ban: true });
    accs = { list };
  } catch (e) { accs = { err: e.code || e.message }; }
  showAccounts();
}
function showAccounts() {
  const el = box && box.querySelector('.accl'); if (!el) return;
  el.hidden = !accOpen; if (!accOpen) return;
  const e = (x) => String(x).replace(/[<>&"]/g, '');
  const when = (t) => !t ? '' : new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (!accs) { el.innerHTML = 'Chargement…'; return; }
  if (accs.err) { el.innerHTML = 'Liste impossible (' + e(accs.err) + ') : publie les nouvelles règles Firestore (fichier firestore.rules).'; return; }
  const n = accs.list.filter((p) => !p.ban).length, nb = accs.list.length - n;
  el.innerHTML = `<p class="anon">${n} compte${n > 1 ? 's' : ''} actif${n > 1 ? 's' : ''}${nb ? ` · ${nb} exclu${nb > 1 ? 's' : ''}` : ''}</p><ul>` + accs.list.sort((a, b) => (a.ban - b.ban) || (b.vu - a.vu)).map((p) =>
    `<li class="${p.ban ? 'ban' : ''}"><span>${e(p.nom)}${p.ban ? '' : `<i class="ou">${p.ou ? e(p.ou) : 'lieu pas encore connu'}</i>`}</span><small>${p.ban ? 'exclu' : when(p.vu)}</small>${p.id === (user && user.uid) ? '<small>toi</small>' : `<button type="button" data-ban="${e(p.id)}" data-nom="${e(p.nom)}" data-on="${p.ban ? 1 : 0}">${p.ban ? 'Réintégrer' : 'Exclure'}</button>`}</li>`).join('') + '</ul>';
}
async function toggleBan(id, nom, isBanned) {
  if (!admin || !user || id === user.uid) return;
  if (!isBanned && !confirm(`Exclure « ${nom} » ? Cette personne sera déconnectée et ne pourra plus accéder au site.`)) return;
  try {
    if (isBanned) await deleteDoc(doc(db, 'bannis', id));
    else await setDoc(doc(db, 'bannis', id), { nom: String(nom).slice(0, 60), at: serverTimestamp() });
  } catch (e) { alert('Action impossible (' + (e.code || e.message) + ') : les nouvelles règles Firestore sont-elles publiées ?'); }
  loadAccounts();
}
// ---------- administrateur : signalements d'erreurs, avec « Traité » (supprime le signalement) ----------
let sigOpen = false, sigs = null;
async function loadSigs() {
  try {
    const snap = await getDocs(query(collection(db, 'signalements'), orderBy('at', 'desc'), limit(200)));
    sigs = { list: snap.docs.map((d) => ({ id: d.id, ...d.data(), t: d.data().at ? d.data().at.toMillis() : 0 })) };
  } catch (e) { sigs = { err: e.code || e.message }; }
  render();
}
function showSigs() {
  const el = box && box.querySelector('.sigl'); if (!el) return;
  el.hidden = !sigOpen; if (!sigOpen) return;
  const e = (x) => String(x == null ? '' : x).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const when = (t) => !t ? '' : new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (!sigs) { el.innerHTML = 'Chargement…'; return; }
  if (sigs.err) { el.innerHTML = 'Liste impossible (' + e(sigs.err) + ') : publie les nouvelles règles Firestore (fichier firestore.rules).'; return; }
  if (!sigs.list.length) { el.innerHTML = '<p class="anon">Aucun signalement en attente.</p>'; return; }
  el.innerHTML = '<ul>' + sigs.list.map((s) => {
    const href = s.page && s.page[0] === '/' && !s.page.startsWith('//') ? s.page + (s.ref ? '#' + encodeURIComponent(s.ref) : '') : '';
    return `<li><a href="${e(href)}">${e(s.titre || s.page)}</a><p>${e(s.texte)}</p><small>${e(s.nom)} · ${when(s.t)}</small><button type="button" data-sig="${e(s.id)}">Traité</button></li>`;
  }).join('') + '</ul>';
}
async function doneSig(id) {
  try { await deleteDoc(doc(db, 'signalements', id)); } catch (e) { alert('Action impossible (' + (e.code || e.message) + ') : les nouvelles règles Firestore sont-elles publiées ?'); }
  loadSigs();
}
function showLive() {
  const el = box && box.querySelector('.live');
  if (!el) return;
  el.innerHTML = !live ? 'Comptage…' : live.err ? 'Comptage impossible (règles Firestore ?)'
    : `<button type="button" class="whobtn" aria-expanded="${whoOpen}"><i></i><b>${live.now}</b> en ligne maintenant <span>· ${live.today} aujourd'hui</span><em>${whoOpen ? '▴' : '▾'}</em></button>`;
  const w = box.querySelector('.who');
  if (!w) return;
  w.hidden = !whoOpen;
  if (!whoOpen) return;
  const hm = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const e = (x) => String(x).replace(/[<>&"]/g, '');
  w.innerHTML = !who ? 'Chargement…' : who.err ? 'Liste impossible (' + e(who.err) + ') : republie les règles Firestore.'
    : (who.list.length ? '<ul>' + who.list.map((p) => `<li class="${p.on ? 'on' : ''}"><i></i><span>${e(p.nom)}${p.ou ? `<i class="ou">${e(p.ou)}</i>` : ''}</span><small>${p.on ? 'en ligne' : 'vu à ' + hm(p.t)}</small></li>`).join('') + '</ul>' : '<p>Aucun compte connecté aujourd\'hui.</p>') +
      `<p class="anon">+ ${who.anonOn} visiteur${who.anonOn > 1 ? 's' : ''} sans compte en ligne · ${who.anonDay} aujourd'hui</p>`;
}

// Nouveautés en cours d'essai, visibles seulement par le compte administrateur. Le repère reste sur l'appareil
// (clé sans « hgg- » : elle n'est pas synchronisée) pour fonctionner aussi hors ligne.
function apercu(oui) {
  try {
    if ((localStorage.getItem('apercu') === '1') === oui) return;
    if (oui) localStorage.setItem('apercu', '1'); else localStorage.removeItem('apercu');
    window.dispatchEvent(new Event('apercu'));
  } catch (e) {}
}

let unBan = null, kicked = false;
onAuthStateChanged(auth, async (u) => {
  user = u;
  admin = false; live = null; clearInterval(liveTimer);
  if (!u) apercu(false);
  window.dispatchEvent(new Event('hgg-cloud'));
  if (unsub) { unsub(); unsub = null; }
  if (unBan) { unBan(); unBan = null; }
  render();
  // pas connecté : écran de connexion (le site est réservé aux comptes)
  if (!u) { if (window.HGG_GATE) window.HGG_GATE.close(kicked ? 'banni' : undefined); return; }
  setTimeout(() => { window.HGG_CLOUD.pushXp().catch(() => {}); }, 5000);
  // compte exclu par l'administrateur ? (si les règles ne sont pas encore publiées, la lecture échoue : on laisse entrer)
  const banRef = doc(db, 'bannis', u.uid);
  try { if ((await getDoc(banRef)).exists()) { kicked = true; await signOut(auth); return; } } catch (e) {}
  kicked = false;
  if (window.HGG_GATE) window.HGG_GATE.open();
  // exclusion pendant qu'on est sur le site : on sort tout de suite
  try { unBan = onSnapshot(banRef, (d) => { if (d.exists() && user === u) { kicked = true; signOut(auth); } }, () => {}); } catch (e) {}
  ficheCompte(u).catch(() => {});
  ref = doc(db, 'users', u.uid);
  beat(true);   // la présence porte maintenant le nom du compte
  diag = 'vérification…'; render();
  getDoc(doc(db, 'admins', u.uid)).then((d) => {
    if (user !== u) return;
    if (!d.exists()) { diag = 'aucun document admins/' + u.uid + ' trouvé'; apercu(false); render(); return; }
    diag = 'administrateur reconnu';
    admin = true; apercu(true); render(); countLive(); loadSigs();
    liveTimer = setInterval(() => { if (document.visibilityState === 'visible') { countLive(); if (whoOpen) loadWho(); } }, 30000);
  }).catch((e) => { diag = 'lecture refusée (' + (e.code || e.message) + ') : les règles ne sont pas publiées ?'; render(); });
  try {
    const snap = await getDoc(ref);
    apply(snap.exists() ? snap.data() : null);
    await upload();   // envoie la version fusionnée
    unsub = onSnapshot(ref, (s) => { if (!s.metadata.hasPendingWrites) apply(s.data()); });
    window.HGG_SYNCED = true; window.dispatchEvent(new Event('hgg-synced'));   // première synchronisation faite (import « Mes copies »)
  } catch (e) { setStatus('Échec de la synchronisation'); }
});

// ---------- interface : section « Compte » en tête du menu ☰ ----------
let box = null;
function setStatus(t) { const s = box && box.querySelector('.st'); if (s) s.textContent = t; }
function render() {
  if (!box) return;
  box.innerHTML = user
    ? `<p class="lab">Compte</p><div class="acc"><b>${(user.displayName || user.email || '').replace(/[<>&]/g, '')}</b><span class="st">Synchronisé</span>` +
      `<button type="button" class="out" data-net="Se déconnecter demande une connexion internet.">Se déconnecter</button></div>` +
      (DIAG ? `<p class="diag">UID : <code>${user.uid}</code><br>Compteur : ${diag.replace(/[<>&]/g, '')}</p>` : '') +
      (admin ? '<div class="live" title="Navigateurs ayant le site ouvert dans les 2 dernières minutes (visible seulement par toi)"></div><div class="who" hidden></div>' +
        `<button type="button" class="accbtn" data-net="La gestion des comptes demande une connexion internet." aria-expanded="${accOpen}">👥 Comptes et exclusions <em>${accOpen ? '▴' : '▾'}</em></button><div class="accl"${accOpen ? '' : ' hidden'}></div>` +
        `<button type="button" class="accbtn sigbtn" data-net="Les signalements demandent une connexion internet." aria-expanded="${sigOpen}">⚑ Signalements${sigs && sigs.list ? ' (' + sigs.list.length + ')' : ''} <em>${sigOpen ? '▴' : '▾'}</em></button><div class="sigl"${sigOpen ? '' : ' hidden'}></div>` : '') +
      '<details class="why"><summary style="cursor:pointer;text-decoration:underline">Confidentialité</summary>Quand tu es connecté, ton nom apparaît dans la liste des personnes en ligne, avec ton pays et ta région (estimés d\'après ta connexion, l\'adresse IP n\'est pas gardée). Seul l\'administrateur du site les voit.</details>'
    : '<p class="lab">Compte</p><button type="button" class="in" data-net="La connexion au compte demande internet.">Se connecter avec Google</button>' +
      '<p class="why">Pour retrouver tes cibles « par cœur » et ta progression des flashcards sur tous tes appareils. Données de révision stockées dans Firebase (Google), supprimables sur demande.</p>';
  showLive(); showAccounts(); showSigs();
}
function mount() {
  const db_ = document.querySelector('.hgg-drawer .db');
  if (!db_) { setTimeout(mount, 100); return; }
  const st = document.createElement('style');
  st.textContent =
    '.hgg-account .in{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;font:600 14px Inter,system-ui,sans-serif;padding:10px;border-radius:9px;border:1.5px solid #1C1C1A;background:#1C1C1A;color:#fff;cursor:pointer}' +
    '.hgg-account .in:hover{opacity:.9}' +
    '.hgg-account .why{margin:8px 2px 4px;font-size:12px;line-height:1.45;color:#6B6456}' +
    '.hgg-account .acc{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:4px 4px 6px}' +
    '.hgg-account .acc b{font-size:14px}' +
    '.hgg-account .st{font-size:12.5px;color:#1E7A4C}' +
    '.hgg-account .out{margin-left:auto;border:0;background:none;color:#6B6456;font-size:12.5px;text-decoration:underline;cursor:pointer}' +
    '.hgg-account .diag{margin:4px;font-size:12px;line-height:1.5;word-break:break-all;color:#6B6456}.hgg-account .diag code{user-select:all;font-size:11.5px}' +
    '.hgg-account .live{margin:4px 4px 6px;border-radius:9px;background:rgba(30,122,76,.09);font-size:13.5px}' +
    '.hgg-account .whobtn{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;gap:7px;padding:8px 10px;cursor:pointer;border-radius:9px}' +
    '.hgg-account .whobtn:hover{background:rgba(30,122,76,.08)}.hgg-account .whobtn em{margin-left:auto;font-style:normal;opacity:.6}' +
    '.hgg-account .who{margin:0 4px 8px;padding:4px 10px 8px;border-left:2px solid rgba(30,122,76,.35);font-size:13px}' +
    '.hgg-account .who ul{list-style:none;margin:0;padding:0;max-height:260px;overflow:auto}' +
    '.hgg-account .who li{display:flex;align-items:center;gap:8px;padding:4px 0}' +
    '.hgg-account .accl .ou,.hgg-account .who .ou{display:block;width:auto;height:auto;border-radius:0;background:none!important;font-style:normal;font-size:11.5px;color:#6B6456;overflow:hidden;text-overflow:ellipsis}' +
    '[data-theme=dark] .hgg-account .accl .ou,[data-theme=dark] .hgg-account .who .ou{color:#A8A297}' +
    '.hgg-account .who li>i{width:7px;height:7px;border-radius:50%;background:#B8B2A6;flex:none}.hgg-account .who li.on i{background:#1E9A5C}' +
    '.hgg-account .who li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.hgg-account .who small,.hgg-account .who .anon{color:#6B6456;font-size:12px}.hgg-account .who .anon{margin:6px 0 0}' +
    '.hgg-account .live i{width:8px;height:8px;border-radius:50%;background:#1E9A5C;box-shadow:0 0 0 3px rgba(30,154,92,.22);flex:none}' +
    '.hgg-account .accbtn{all:unset;box-sizing:border-box;width:calc(100% - 8px);margin:0 4px 6px;display:flex;align-items:center;gap:7px;padding:8px 10px;cursor:pointer;border-radius:9px;background:rgba(179,55,44,.08);font-size:13.5px;font-weight:600}' +
    '.hgg-account .accbtn em{margin-left:auto;font-style:normal;opacity:.6}' +
    '.hgg-account .accl{margin:0 4px 8px;padding:4px 10px 8px;border-left:2px solid rgba(179,55,44,.35);font-size:13px}' +
    '.hgg-account .accl ul{list-style:none;margin:0;padding:0;max-height:320px;overflow:auto}' +
    '.hgg-account .accl li{display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid rgba(0,0,0,.06)}' +
    '.hgg-account .accl li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.hgg-account .accl li.ban span{text-decoration:line-through;opacity:.6}' +
    '.hgg-account .accl small{color:#6B6456;font-size:11.5px;white-space:nowrap}' +
    '.hgg-account .accl button{flex:none;border:1.5px solid #B3372C;background:none;color:#B3372C;border-radius:999px;padding:3px 10px;font:600 12px Inter,system-ui,sans-serif;cursor:pointer}' +
    '.hgg-account .accl li.ban button{border-color:#1E7A4C;color:#1E7A4C}' +
    '[data-theme=dark] .hgg-account .accl small{color:#A8A297}[data-theme=dark] .hgg-account .accl li.ban button{border-color:#5CC58F;color:#5CC58F}[data-theme=dark] .hgg-account .accl button{border-color:#F0857A;color:#F0857A}' +
    '.hgg-account .sigbtn{background:rgba(0,0,0,.045)}' +
    '.hgg-account .sigl{margin:0 4px 8px;padding:4px 10px 8px;border-left:2px solid rgba(0,0,0,.18);font-size:13px}' +
    '.hgg-account .sigl ul{list-style:none;margin:0;padding:0;max-height:360px;overflow:auto}' +
    '.hgg-account .sigl li{position:relative;padding:7px 64px 7px 0;border-bottom:1px solid rgba(0,0,0,.06)}' +
    '.hgg-account .sigl li a{display:block;font-weight:600;color:inherit;text-decoration:none}.hgg-account .sigl li a:hover{text-decoration:underline}' +
    '.hgg-account .sigl li p{margin:2px 0;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.hgg-account .sigl small,.hgg-account .sigl .anon{color:#6B6456;font-size:11.5px}' +
    '.hgg-account .sigl button{position:absolute;top:7px;right:0;border:1.5px solid #1E7A4C;background:none;color:#1E7A4C;border-radius:999px;padding:3px 10px;font:600 12px Inter,system-ui,sans-serif;cursor:pointer}' +
    '[data-theme=dark] .hgg-account .sigl small,[data-theme=dark] .hgg-account .sigl .anon{color:#A8A297}[data-theme=dark] .hgg-account .sigl button{border-color:#5CC58F;color:#5CC58F}' +
    '[data-theme=dark] .hgg-account .sigbtn{background:rgba(255,255,255,.06)}' +
    '.hgg-account .live b{font-size:15px}.hgg-account .live span{color:#6B6456}' +
    '[data-theme=dark] .hgg-account .live span{color:#A8A297}' +
    '[data-theme=dark] .hgg-account .in{background:#EDEBE6;color:#141413;border-color:#EDEBE6}' +
    '[data-theme=dark] .hgg-account .why,[data-theme=dark] .hgg-account .out{color:#A8A297}';
  document.head.appendChild(st);
  box = document.createElement('div');
  box.className = 'sec hgg-account';
  db_.insertBefore(box, db_.firstChild);
  box.addEventListener('click', async (e) => {
    if (e.target.closest('.in')) window.HGG_CLOUD.login();
    if (e.target.closest('.sigbtn')) { sigOpen = !sigOpen; render(); if (sigOpen) loadSigs(); return; }
    const sg = e.target.closest('[data-sig]'); if (sg) { sg.disabled = true; doneSig(sg.dataset.sig); return; }
    if (e.target.closest('.accbtn')) { accOpen = !accOpen; render(); if (accOpen) loadAccounts(); }
    const bb = e.target.closest('[data-ban]'); if (bb) toggleBan(bb.dataset.ban, bb.dataset.nom, bb.dataset.on === '1');
    if (e.target.closest('.out')) signOut(auth);
    if (e.target.closest('.whobtn')) { whoOpen = !whoOpen; showLive(); if (whoOpen) loadWho(); }
  });
  render();
}
mount();

// ---- Correction des questions de cours par l'IA (Gemini, par Firebase AI Logic) ----
// Il faut, dans la console Firebase du projet : « AI Logic » activé avec l'API Gemini Developer (gratuite),
// et « App Check » branché sur une clé reCAPTCHA Enterprise (Firebase l'exige pour l'IA) : cette clé va ci-dessous.
// Tant qu'elle est vide, le site corrige seul, d'après le barème.
const RECAPTCHA = '';
const AI_MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
let appCheck = null;
async function appCheckToken() {
  if (!appCheck) {
    const m = await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js');
    appCheck = { m, ac: m.initializeAppCheck(app, { provider: new m.ReCaptchaEnterpriseProvider(RECAPTCHA), isTokenAutoRefreshEnabled: true }) };
  }
  return (await appCheck.m.getToken(appCheck.ac, false)).token;
}
window.HGG_AI = RECAPTCHA ? {
  // body : requête generateContent de l'API Gemini ; renvoie le texte de la réponse
  async generate(body) {
    const token = await appCheckToken();
    let pref = null;
    try { pref = localStorage.getItem('hgg-ai-model'); } catch (e) {}
    let last = null;
    for (const model of [...new Set([pref, ...AI_MODELS].filter(Boolean))]) {
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 45000);
      let r;
      try {
        r = await fetch(`https://firebasevertexai.googleapis.com/v1beta/projects/${app.options.projectId}/models/${model}:generateContent`, {
          method: 'POST', signal: ctl.signal, body: JSON.stringify(body),
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': app.options.apiKey, 'X-Firebase-AppCheck': token },
        });
      } finally { clearTimeout(to); }
      if (r.ok) {
        try { localStorage.setItem('hgg-ai-model', model); } catch (e) {}
        const j = await r.json();
        return ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((x) => x.text || '').join('');
      }
      const t = await r.text().catch(() => '');
      last = new Error(`IA ${r.status} ${t.slice(0, 300)}`); last.status = r.status;
      // modèle retiré ou quota du jour atteint : on essaie le suivant
      if (r.status === 404 || r.status === 429 || (r.status === 400 && /model|not found|not supported/i.test(t))) continue;
      break;
    }
    throw last || new Error('IA indisponible');
  },
} : null;
