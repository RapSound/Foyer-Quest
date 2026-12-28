/* FOYER QUEST — Service Worker : Web Push, notifications locales de démonstration, cache hors-ligne léger. */

const CACHE = 'fq-cache-v1';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function broadcast(message) {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    clients.forEach((client) => client.postMessage(message));
  });
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'FOYER QUEST', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'FOYER QUEST';
  const options = {
    body: data.body || '',
    icon: data.icon || '/icons/icon-192.png',
    badge: data.badge || '/icons/badge-72.png',
    tag: data.tag || 'foyer-quest',
    vibrate: [80, 40, 80],
    data: { url: data.url || '/', demo: false },
  };
  event.waitUntil(
    self.registration
      .showNotification(title, options)
      .then(() => broadcast({ type: 'fq-push-received', title, body: options.body }))
      .catch(() => undefined),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.postMessage({ type: 'fq-push-click', url });
          if (client.url !== new URL(url, self.location.origin).href) client.navigate(url).catch(() => undefined);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    }),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'fq-demo-notification') {
    // Mode démonstration : notification LOCALE (aucun push reçu du serveur).
    const payload = data.payload || {};
    event.waitUntil(
      self.registration
        .showNotification(payload.title || 'FOYER QUEST', {
          body: payload.body || '',
          icon: '/icons/icon-192.png',
          badge: '/icons/badge-72.png',
          tag: payload.tag || 'fq-demo',
          data: { url: payload.url || '/', demo: true },
        })
        .then(() => broadcast({ type: 'fq-demo-received', title: payload.title }))
        .catch(() => undefined),
    );
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('/'))),
  );
});
