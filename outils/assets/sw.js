// Service worker du site : l'appli entière, consultable sans connexion.
// Rappel quotidien : là où le navigateur le permet (appli installée sur Android), une notification
// si le site n'a pas été ouvert de la journée après l'heure choisie.
const V = '__V__';
// Tout le site est téléchargé à l'installation (pages, fiches, données, drapeaux, PDF, polices) : l'appli
// marche ensuite entièrement hors ligne. À chaque mise à jour, seuls les fichiers modifiés sont retéléchargés
// (FILES = [adresse, empreinte du contenu]).
const FILES = __FILES__;
const FILMS = __FILMS__;   // films de l'entrée : pas téléchargés d'avance, chaque appareil garde celui qu'il a lu
const FONT_CSS = __FONTS__;
const EXT = __EXT__;   // bibliothèques chargées depuis un autre site (connexion), gardées pour le hors ligne
const CACHE = 'hgg-files', XC = 'hgg-ext', TC = 'hgg-tuiles', HASHES = '/__hgg-hashes';
// tuiles de relief du globe : gardées une fois vues (les 900 dernières), pour les revoir sans connexion
const TUILE_RE = /^https:\/\/s3\.amazonaws\.com\/elevation-tiles-prod\/terrarium\//;
let puts = 0;
async function trimTiles(c) { const ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - 900))) await c.delete(k); }
const abs = (u) => new URL(u, self.registration.scope).href;
// les pages sont rangées sans « ?… » ni « #… »
const key = (u) => { const x = new URL(u); return /\.html$|\/$/.test(x.pathname) ? x.origin + x.pathname : x.href; };

async function progress(done, total) {
  const ws = await self.clients.matchAll({ includeUncontrolled: true });
  ws.forEach((w) => w.postMessage({ hgg: 'offline', done, total, v: V }));
}
// Téléchargement par lots, l'essentiel d'abord (pages, données, polices), drapeaux et PDF ensuite.
// L'avancement est enregistré au fur et à mesure : si le navigateur arrête le service worker en route,
// la page le relance (message « hgg-fill ») et il reprend là où il en était.
let running = null;
function fillCache(onlyCore) {
  if (running) return running;
  running = doFill(onlyCore).finally(() => { running = null; });
  return running;
}
const CORE = (u) => u === './' || /\.(html|json|css|js|webmanifest)$/.test(u) || /^assets\/[^/]+$/.test(u);
async function doFill(onlyCore) {
  const c = await caches.open(CACHE);
  let old = {};
  try { const m = await c.match(HASHES); if (m) old = await m.json(); } catch (e) {}
  const now = { ...old };
  const list = onlyCore ? FILES.filter(([u]) => CORE(u)) : FILES;
  const q = list.filter(([u, h]) => old[u] !== h);
  let done = FILES.filter(([u, h]) => old[u] === h).length, n = 0;
  const save = () => c.put(HASHES, new Response(JSON.stringify(now)));
  const worker = async () => {
    for (let it; (it = q.shift());) {
      const [u, h] = it;
      try { const r = await fetch(abs(u), { cache: 'reload' }); if (r.ok) { await c.put(key(abs(u)), r); now[u] = h; done++; } } catch (e) {}
      if (++n % 8 === 0) { await save(); progress(done, FILES.length); }
    }
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
  await save();
  if (!onlyCore) {
    const keep = new Set(FILES.map(([u]) => u));
    for (const u of Object.keys(now)) if (!keep.has(u)) { delete now[u]; c.delete(key(abs(u))); }
    const films = new Set(FILMS.map(abs));
    for (const r of await c.keys()) if (/\/assets\/entree\/[^/]*\.mp4$/.test(r.url) && !films.has(r.url)) c.delete(r);   // les anciens films
    await save();
  }
  // polices et bibliothèque de connexion : la feuille des polices, puis chaque fichier de police qu'elle cite
  const x = await caches.open(XC);
  for (const css of FONT_CSS) {
    try {
      let r = await x.match(css);
      if (!r) { r = await fetch(css); if (r.ok) await x.put(css, r.clone()); }
      const txt = await r.text();
      for (const m of txt.matchAll(/url\((https:[^)]+)\)/g)) if (!(await x.match(m[1]))) { const f = await fetch(m[1]); if (f.ok) await x.put(m[1], f); }
    } catch (e) {}
  }
  for (const u of EXT) { try { if (!(await x.match(u))) { const r = await fetch(u); if (r.ok) await x.put(u, r); } } catch (e) {} }
  const complete = FILES.every(([u, h]) => now[u] === h);
  if (complete) await c.put('/__hgg-ready', new Response(JSON.stringify({ v: V, n: FILES.length, total: FILES.length, at: Date.now() })));
  else await c.delete('/__hgg-ready');
  progress(complete ? FILES.length : done, FILES.length);
  return complete;
}

// installation : seulement l'essentiel (les pages et leurs données), pour que l'appli s'ouvre vite hors ligne
self.addEventListener('install', (e) => { e.waitUntil(fillCache(true).catch(() => {}).then(() => self.skipWaiting())); });
// activation immédiate (aucune attente pour les pages) ; la suite du téléchargement est demandée par la page
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hgg-') && ![CACHE, XC, TC, 'hgg-meta'].includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data === 'hgg-fill') e.waitUntil(fillCache(false));
  else if (e.data === 'hgg-state') e.waitUntil(caches.open(CACHE).then((c) => c.match(HASHES)).then((m) => (m ? m.json() : {})).then((o) => progress(FILES.filter(([u, h]) => o[u] === h).length, FILES.length)));
});

const EXT_RE = /^https:\/\/(fonts\.(googleapis|gstatic)\.com|www\.gstatic\.com\/firebasejs)\//;
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === location.origin;
  if (!same) {
    if (TUILE_RE.test(r.url)) {
      e.respondWith(caches.open(TC).then((c) => c.match(r).then((m) => m || fetch(r).then((res) => {
        if (res.ok) { c.put(r, res.clone()); if (++puts % 60 === 0) trimTiles(c); }
        return res;
      }))));
      return;
    }
    if (!EXT_RE.test(r.url)) return;   // Firebase, Wikipédia, Google… : réseau seulement
    e.respondWith(caches.open(XC).then((x) => x.match(r).then((m) => {
      const net = fetch(r).then((res) => { if (res.ok || res.type === 'opaque') x.put(r, res.clone()); return res; });
      return m ? (net.catch(() => {}), m) : net;
    })));
    return;
  }
  // pages : réseau d'abord, en demandant toujours si une version plus récente existe ; la copie gardée si hors ligne
  if (r.mode === 'navigate' || /\.html$|\/$|\/teintes\.css$/.test(u.pathname)) {
    e.respondWith(fetch(r, { cache: 'no-cache' }).then((res) => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(key(r.url), cp)); }
      return res;
    }).catch(() => caches.match(key(r.url)).then((m) => m || caches.match(abs('index.html')))));
    return;
  }
  // fichiers dont le nom contient l'empreinte du contenu (entrée du site, globes) : la copie gardée est toujours la bonne
  if (/\/assets\/(entree|parcours|globe)\/[^/]*\.[0-9a-f]{8}\.\w+$/.test(u.pathname)) {
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return res; })));
    return;
  }
  // le reste : la copie gardée d'abord (instantané), rafraîchie en fond
  e.respondWith(caches.match(r, { ignoreSearch: true }).then((m) => {
    const net = fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return res; });
    if (m) { net.catch(() => {}); return m; }
    return net;
  }));
});

// --- rappel quotidien ---
async function meta() {
  try { const c = await caches.open('hgg-meta'); const m = await c.match('/__hgg-rappel'); return m ? await m.json() : null; } catch (e) { return null; }
}
async function maybeRemind() {
  const m = await meta();
  if (!m || !m.on) return;
  const now = new Date(), day = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
  const [h, mi] = (m.h || '18:00').split(':').map(Number);
  if (m.seen === day || m.told === day || now.getHours() * 60 + now.getMinutes() < h * 60 + mi) return;
  m.told = day;
  const c = await caches.open('hgg-meta'); await c.put('/__hgg-rappel', new Response(JSON.stringify(m)));
  await self.registration.showNotification("L'HGG en un peu plus de 2 min", {
    body: m.msg || "C'est l'heure de réviser : tes flashcards du jour t'attendent.",
    icon: 'assets/icone-192.png', badge: 'assets/icone-192.png', tag: 'hgg-rappel', data: { url: 'progression.html#plan' },
  });
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'hgg-rappel') e.waitUntil(maybeRemind()); });
self.addEventListener('message', (e) => { if (e.data === 'hgg-rappel-test') e.waitUntil(maybeRemind()); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || 'index.html', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((ws) => {
    for (const w of ws) if ('focus' in w) { w.navigate(url); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
