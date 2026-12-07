// Service worker du site : l'appli entière, consultable sans connexion.
// Rappel quotidien : là où le navigateur le permet (appli installée sur Android), une notification
// si le site n'a pas été ouvert de la journée après l'heure choisie.
const V = '__V__';
// Tout le site est téléchargé à l'installation (pages, fiches, données, drapeaux, PDF, polices) : l'appli
// marche ensuite entièrement hors ligne. À chaque mise à jour, seuls les fichiers modifiés sont retéléchargés
// (FILES = [adresse, empreinte du contenu]).
const FILES = __FILES__;
const FONT_CSS = __FONTS__;
const EXT = __EXT__;   // bibliothèques chargées depuis un autre site (connexion), gardées pour le hors ligne
const CACHE = 'hgg-files', XC = 'hgg-ext', HASHES = '/__hgg-hashes';
const abs = (u) => new URL(u, self.registration.scope).href;
// les pages sont rangées sans « ?… » ni « #… »
const key = (u) => { const x = new URL(u); return /\.html$|\/$/.test(x.pathname) ? x.origin + x.pathname : x.href; };

async function progress(done, total) {
  const ws = await self.clients.matchAll({ includeUncontrolled: true });
  ws.forEach((w) => w.postMessage({ hgg: 'offline', done, total, v: V }));
}
async function fillCache() {
  const c = await caches.open(CACHE);
  let old = {};
  try { const m = await c.match(HASHES); if (m) old = await m.json(); } catch (e) {}
  const todo = FILES.filter(([u, h]) => old[u] !== h);
  const now = { ...old };
  let done = FILES.length - todo.length;
  // 6 téléchargements à la fois
  const q = todo.slice();
  const worker = async () => {
    for (let it; (it = q.shift());) {
      const [u, h] = it;
      try { const r = await fetch(abs(u), { cache: 'reload' }); if (r.ok) { await c.put(key(abs(u)), r); now[u] = h; } } catch (e) {}
      done++; if (done % 20 === 0) progress(done, FILES.length);
    }
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
  // fichiers qui n'existent plus
  const keep = new Set(FILES.map(([u]) => u));
  for (const u of Object.keys(now)) if (!keep.has(u)) { delete now[u]; c.delete(key(abs(u))); }
  await c.put(HASHES, new Response(JSON.stringify(now)));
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
  await c.put('/__hgg-ready', new Response(JSON.stringify({ v: V, n: Object.keys(now).length, total: FILES.length, at: Date.now() })));
  progress(FILES.length, FILES.length);
}

self.addEventListener('install', (e) => {
  // l'appli reste utilisable pendant le téléchargement : on ne bloque pas plus de 25 s, la suite continue en fond
  e.waitUntil(Promise.race([fillCache(), new Promise((r) => setTimeout(r, 25000))]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hgg-') && ![CACHE, XC, 'hgg-meta'].includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()).then(fillCache));
});
self.addEventListener('message', (e) => { if (e.data === 'hgg-fill') e.waitUntil(fillCache()); });

const EXT_RE = /^https:\/\/(fonts\.(googleapis|gstatic)\.com|www\.gstatic\.com\/firebasejs)\//;
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === location.origin;
  if (!same) {
    if (!EXT_RE.test(r.url)) return;   // Firebase, Wikipédia, Google… : réseau seulement
    e.respondWith(caches.open(XC).then((x) => x.match(r).then((m) => {
      const net = fetch(r).then((res) => { if (res.ok || res.type === 'opaque') x.put(r, res.clone()); return res; });
      return m ? (net.catch(() => {}), m) : net;
    })));
    return;
  }
  // pages : réseau d'abord (pour les mises à jour), la copie gardée si hors ligne
  if (r.mode === 'navigate' || /\.html$|\/$/.test(u.pathname)) {
    e.respondWith(fetch(r).then((res) => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(key(r.url), cp)); }
      return res;
    }).catch(() => caches.match(key(r.url)).then((m) => m || caches.match(abs('index.html')))));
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
