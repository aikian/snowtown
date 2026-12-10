// Lightweight PWA service worker so Android Chrome / Samsung Internet enables instant 1-tap App Install
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Always network-first so updates and Socket.IO never get stale!
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(fetch(event.request));
});
