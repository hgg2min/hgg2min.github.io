// Synchronisation des révisions entre appareils (Firebase : connexion Google + base Firestore).
// Sans connexion, le site marche comme avant (tout reste dans le navigateur).
// Une fois connecté, ces données suivent le compte : cibles « par cœur », progression des flashcards, thème.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, onSnapshot, collection, query, orderBy, limit, getDocs, where, getCountFromServer, serverTimestamp, Timestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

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

const KEYS = ['hgg-srs', 'hgg-pc-perso', 'hgg-pc-off', 'hgg-ess-perso', 'hgg-ess-off', 'hgg-theme', 'hgg-maps', 'hgg-defi', 'hgg-placer', 'hgg-placer-srs', 'hgg-pseudo', 'hgg-pb', 'hgg-srs-log', 'hgg-read', 'hgg-frises', 'hgg-kholles', 'hgg-annales', 'hgg-frises-ex', 'hgg-ambiance', 'hgg-texte', 'hgg-erreurs', 'hgg-last', 'hgg-plan', 'hgg-plan-done', 'hgg-sprint', 'hgg-ordres', 'hgg-rappel'];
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
  let changed = false;
  for (const k of KEYS) {
    const lv = ls.get(k), rv = remote.data[k];
    if (rv == null || rv === lv) continue;
    let nv;
    if (k === 'hgg-srs') nv = mergeSrs(lv, rv);
    else nv = (rm[k] || 0) > (m[k] || 0) ? rv : lv;
    if (nv !== lv) { setLocal(k, nv); changed = true; }
  }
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
  async rename() { if (user) await setDoc(doc(db, 'classement', user.uid), { nom: pseudo(), at: Date.now() }, { merge: true }); },
  async top(kind) {
    const snap = await getDocs(query(collection(db, 'classement'), orderBy(kind + '.avg', 'desc'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
};
window.dispatchEvent(new Event('hgg-cloud'));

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
    who = { list: [...people.values()].sort((a, b) => (b.on - a.on) || (b.t - a.t)), anonOn, anonDay };
  } catch (e) { who = { err: e.code || e.message }; }
  showLive();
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
    : (who.list.length ? '<ul>' + who.list.map((p) => `<li class="${p.on ? 'on' : ''}"><i></i><span>${e(p.nom)}</span><small>${p.on ? 'en ligne' : 'vu à ' + hm(p.t)}</small></li>`).join('') + '</ul>' : '<p>Aucun compte connecté aujourd\'hui.</p>') +
      `<p class="anon">+ ${who.anonOn} visiteur${who.anonOn > 1 ? 's' : ''} sans compte en ligne · ${who.anonDay} aujourd'hui</p>`;
}

onAuthStateChanged(auth, async (u) => {
  user = u;
  admin = false; live = null; clearInterval(liveTimer);
  window.dispatchEvent(new Event('hgg-cloud'));
  if (unsub) { unsub(); unsub = null; }
  render();
  if (!u) return;
  ref = doc(db, 'users', u.uid);
  beat(true);   // la présence porte maintenant le nom du compte
  diag = 'vérification…'; render();
  getDoc(doc(db, 'admins', u.uid)).then((d) => {
    if (user !== u) return;
    if (!d.exists()) { diag = 'aucun document admins/' + u.uid + ' trouvé'; render(); return; }
    diag = 'administrateur reconnu';
    admin = true; render(); countLive();
    liveTimer = setInterval(() => { if (document.visibilityState === 'visible') { countLive(); if (whoOpen) loadWho(); } }, 30000);
  }).catch((e) => { diag = 'lecture refusée (' + (e.code || e.message) + ') : les règles ne sont pas publiées ?'; render(); });
  try {
    const snap = await getDoc(ref);
    apply(snap.exists() ? snap.data() : null);
    await upload();   // envoie la version fusionnée
    unsub = onSnapshot(ref, (s) => { if (!s.metadata.hasPendingWrites) apply(s.data()); });
  } catch (e) { setStatus('Échec de la synchronisation'); }
});

// ---------- interface : section « Compte » en tête du menu ☰ ----------
let box = null;
function setStatus(t) { const s = box && box.querySelector('.st'); if (s) s.textContent = t; }
function render() {
  if (!box) return;
  box.innerHTML = user
    ? `<p class="lab">Compte</p><div class="acc"><b>${(user.displayName || user.email || '').replace(/[<>&]/g, '')}</b><span class="st">Synchronisé</span>` +
      `<button type="button" class="out">Se déconnecter</button></div>` +
      (DIAG ? `<p class="diag">UID : <code>${user.uid}</code><br>Compteur : ${diag.replace(/[<>&]/g, '')}</p>` : '') +
      (admin ? '<div class="live" title="Navigateurs ayant le site ouvert dans les 2 dernières minutes (visible seulement par toi)"></div><div class="who" hidden></div>' : '') +
      '<p class="why">Quand tu es connecté, ton nom apparaît dans la liste des personnes en ligne, visible seulement par l\'administrateur du site.</p>'
    : '<p class="lab">Compte</p><button type="button" class="in">Se connecter avec Google</button>' +
      '<p class="why">Pour retrouver tes cibles « par cœur » et ta progression des flashcards sur tous tes appareils. Données de révision stockées dans Firebase (Google), supprimables sur demande.</p>';
  showLive();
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
    '.hgg-account .who li i{width:7px;height:7px;border-radius:50%;background:#B8B2A6;flex:none}.hgg-account .who li.on i{background:#1E9A5C}' +
    '.hgg-account .who li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.hgg-account .who small,.hgg-account .who .anon{color:#6B6456;font-size:12px}.hgg-account .who .anon{margin:6px 0 0}' +
    '.hgg-account .live i{width:8px;height:8px;border-radius:50%;background:#1E9A5C;box-shadow:0 0 0 3px rgba(30,154,92,.22);flex:none}' +
    '.hgg-account .live b{font-size:15px}.hgg-account .live span{color:#6B6456}' +
    '[data-theme=dark] .hgg-account .live span{color:#A8A297}' +
    '[data-theme=dark] .hgg-account .in{background:#EDEBE6;color:#141413;border-color:#EDEBE6}' +
    '[data-theme=dark] .hgg-account .why,[data-theme=dark] .hgg-account .out{color:#A8A297}';
  document.head.appendChild(st);
  box = document.createElement('div');
  box.className = 'sec hgg-account';
  db_.insertBefore(box, db_.firstChild);
  box.addEventListener('click', async (e) => {
    if (e.target.closest('.in')) {
      const provider = new GoogleAuthProvider();
      try { await signInWithPopup(auth, provider); }
      catch (err) {
        if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment') signInWithRedirect(auth, provider);
        else if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') alert('Connexion impossible : ' + err.code);
      }
    }
    if (e.target.closest('.out')) signOut(auth);
    if (e.target.closest('.whobtn')) { whoOpen = !whoOpen; showLive(); if (whoOpen) loadWho(); }
  });
  render();
}
mount();
