// Service worker : permet l'installation et un démarrage rapide.
// Réseau d'abord (toujours la dernière version), cache en secours.
const CACHE = 'gratitude-v47';
const SHELL = ['./', 'index.html', 'style.css', 'theme-core.js', 'app.js', 'config.js', 'manifest.webmanifest', 'hand.png', 'isara-icone.png', 'icon-192.png', 'icon-512.png', 'decor/spring.png', 'decor/winter.png', 'decor/summer.png', 'decor/autumn.png', 'decor/noel.png', 'decor/valentin.png', 'decor/meres.png', 'decor/peres.png', 'decor/anniv.png'];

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
