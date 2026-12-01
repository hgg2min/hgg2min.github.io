// Synchronisation des révisions entre appareils (Firebase : connexion Google + base Firestore).
// Sans connexion, le site marche comme avant (tout reste dans le navigateur).
// Une fois connecté, ces données suivent le compte : cibles « par cœur », progression des flashcards, thème.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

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

const KEYS = ['hgg-srs', 'hgg-pc-perso', 'hgg-pc-off', 'hgg-ess-perso', 'hgg-ess-off', 'hgg-theme', 'hgg-maps', 'hgg-defi'];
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
  if (this === localStorage && KEYS.includes(k) && !applying) {
    const m = mods(); m[k] = Date.now();
    ls.raw.call(localStorage, MOD, JSON.stringify(m));
    if (user) { clearTimeout(timer); timer = setTimeout(upload, 1500); }
  }
};

function setLocal(k, v) {
  applying = true;
  try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {}
  applying = false;
}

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

onAuthStateChanged(auth, async (u) => {
  user = u;
  if (unsub) { unsub(); unsub = null; }
  render();
  if (!u) return;
  ref = doc(db, 'users', u.uid);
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
      `<button type="button" class="out">Se déconnecter</button></div>`
    : '<p class="lab">Compte</p><button type="button" class="in">Se connecter avec Google</button>' +
      '<p class="why">Pour retrouver tes cibles « par cœur » et ta progression des flashcards sur tous tes appareils. Données de révision stockées dans Firebase (Google), supprimables sur demande.</p>';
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
  });
  render();
}
mount();
