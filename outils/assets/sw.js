// Service worker du site : les pages déjà vues (et tout le cours, mis en cache à l'installation)
// restent lisibles sans connexion. Pages : réseau d'abord (pour avoir les mises à jour), cache si hors ligne.
// Feuilles de style, polices : cache d'abord, rafraîchi en arrière-plan.
// Rappel quotidien : là où le navigateur le permet (appli installée sur Android), une notification
// si le site n'a pas été ouvert de la journée après l'heure choisie.
const V = '__V__';
const CACHE = 'hgg-' + V;
const FILES = __FILES__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hgg-') && k !== CACHE && k !== 'hgg-meta').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// polices + bibliothèque de synchronisation (pour qu'elle se charge aussi hors ligne)
const FONTS = /^https:\/\/(fonts\.(googleapis|gstatic)\.com|www\.gstatic\.com\/firebasejs)\//;
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === location.origin;
  if (!same && !FONTS.test(r.url)) return;   // Firebase, etc. : on ne touche à rien
  if (r.mode === 'navigate' || (same && /\.html$|\/$/.test(u.pathname))) {
    e.respondWith(fetch(r).then((res) => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(u.origin + u.pathname, cp)); }
      return res;
    }).catch(() => caches.match(u.origin + u.pathname).then((m) => m || caches.match(new URL('index.html', self.registration.scope).href))));
    return;
  }
  e.respondWith(caches.match(r).then((m) => {
    const net = fetch(r).then((res) => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return res; }).catch(() => m);
    return m || net;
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
