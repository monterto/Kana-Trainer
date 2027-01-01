// Bump this on every deploy that changes app files, so old caches get replaced.
const CACHE_NAME = 'kana-trainer-v1.101';

const APP_SHELL = [
  './',
  './index.html',
  './css/base.css',
  './css/home.css',
  './css/study.css',
  './css/stickers.css',
  './css/settings.css',
  './js/data.js',
  './js/progress.js',
  './js/study.js',
  './js/interface.js',
  './js/stickers.js',
  './js/app.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './fonts/MPLUS1p-Full-Regular.woff2',
  './fonts/MPLUS1p-Full-Medium.woff2',
  './fonts/Caveat-Medium.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // `cache: 'reload'` = always download fresh copies. GitHub Pages lets
      // phones reuse files for 10 minutes, so without it a new version could
      // be stored with the OLD files and stay stuck on them.
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('kana-trainer-v') && k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Cache-first, falling back to network, falling back to whatever's cached
// if the network fails (i.e. fully offline). Nothing here ever needs the
// network for this app, since it has no external dependencies.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          // Only cache good same-origin responses — caching a 404/500 would
          // keep serving the error even after the server recovers.
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => (event.request.mode === 'navigate'
          ? caches.match('./index.html')
          : Response.error()));
    })
  );
});

// The info sheet asks which version is running.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'version' && event.ports[0]) {
    event.ports[0].postMessage({ version: CACHE_NAME });
  }
});
