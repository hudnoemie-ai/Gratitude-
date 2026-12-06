// Service worker : permet l'installation et un démarrage rapide.
// Réseau d'abord (toujours la dernière version), cache en secours.
const CACHE = 'gratitude-v40';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'manifest.webmanifest', 'hand.png', 'isara-icone.png', 'icon-192.png', 'icon-512.png', 'decor/winter-l.png', 'decor/winter-r.png', 'decor/winter-b.png', 'decor/spring-l.png', 'decor/spring-r.png', 'decor/spring-b.png', 'decor/summer-l.png', 'decor/summer-r.png', 'decor/summer-b.png', 'decor/autumn-l.png', 'decor/autumn-r.png', 'decor/autumn-b.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  const cdn = /(^|\.)(jsdelivr\.net|googleapis\.com|gstatic\.com)$/.test(url.hostname);
  if (req.method !== 'GET' || (url.origin !== self.location.origin && !cdn)) return;
  if (cdn) {
    // bibliothèques et polices : réseau d'abord, copie gardée pour le hors ligne
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req)));
    return;
  }
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
  );
});
