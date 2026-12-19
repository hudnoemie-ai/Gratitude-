// Service worker : permet l'installation et un démarrage rapide.
// Réseau d'abord (toujours la dernière version), cache en secours.
// L'appli d'essai (adresse en « -test/ ») a ses propres caches : chacune ne supprime que les siens.
const PREFIXE = /-test\//i.test(self.location.pathname) ? 'gratitude-test-v' : 'gratitude-v';
const CACHE = PREFIXE + '154';
const SHELL = ['./', 'index.html', 'style.css', 'theme-core.js', 'app.js', 'env.js', 'installe.js', 'manifest-test.webmanifest', 'icon-test-192.png', 'icon-test-512.png', 'config.js', 'manifest.webmanifest', 'hand.png', 'isara-icone.png', 'icon-192.png', 'icon-512.png', 'decor/spring.png', 'decor/winter.png', 'decor/summer.png', 'decor/autumn.png', 'decor/noel.png', 'decor/valentin.png', 'decor/meres.png', 'decor/peres.png', 'decor/anniv.png', 'visite/accueil.webp', 'visite/liste.webp', 'visite/inviter.webp', 'visite/reserver.webp', 'visite/choix.webp', 'visite/formulaire.webp', 'visite/partage.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIXE) && k !== CACHE).map((k) => caches.delete(k))))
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

// Notifications push : réservation, nouvelle idée, cagnotte, message.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil((async () => {
    const wins = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((w) => w.url.startsWith(self.registration.scope));
    const ios = /iPhone|iPad|iPod/.test(self.navigator.userAgent);
    // appli déjà ouverte : le bandeau suffit (sur iPhone, une notification doit toujours s'afficher)
    if (!d.force && !ios && wins.some((w) => w.visibilityState === 'visible')) return;
    await self.registration.showNotification(d.title || 'Gratitude', {
      body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || undefined, data: { url: d.url || '#/' }
    });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const u = new URL((e.notification.data && e.notification.data.url) || '#/', self.registration.scope);
  e.waitUntil((async () => {
    const wins = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((w) => w.url.startsWith(self.registration.scope));
    if (wins.length) {
      const w = wins[0];
      try { await w.focus(); } catch { /* ignoré */ }
      w.postMessage({ go: u.href });
      return;
    }
    u.searchParams.set('push', '1'); // l'appli sait ainsi qu'elle doit garder cette page
    await self.clients.openWindow(u.href);
  })());
});
