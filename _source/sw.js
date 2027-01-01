// Lecture hors connexion : réseau d'abord pour les pages, copie locale d'abord pour le reste.
const V = 'reves-__VERSION__';
const BASE = ['./', 'index.html', 'encyclopedie.html', '404.html', 'outils/carnet.html', 'apropos/aide.html', ...__FICHIERS__];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('reves-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const garder = (r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((k) => k.put(e.request, c)); } return r; };
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(garder).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('404.html'))));
  else e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then(garder)));
});
