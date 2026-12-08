// Service Worker for Daily Petty Cash Manager
// Network-First with Cache Fallback and Automatic Cache Update for True Offline Support
const CACHE_NAME = 'petty-cash-v28-v3-modular-aging-charts-xlsx';
const STATIC_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './js/money-and-format.js',
  './js/i18n-translator.js',
  './js/erp-dialogs.js',
  './js/xlsx-exporter.js',
  './js/aging-alerts.js',
  './js/insights-charts.js',
  './js/print-engine.js',
  './app.js',
  './manifest.json',
  './assets/heliopolis-logo-transparent.png',
  './assets/heliopolis-white-logo.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      // Only delete older caches belonging strictly to this application
      return Promise.all(
        keys.filter((key) => key.startsWith('petty-cash-') && key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  let reqUrl;
  try {
    reqUrl = new URL(event.request.url);
  } catch (e) {
    return;
  }
  if (reqUrl.protocol !== 'http:' && reqUrl.protocol !== 'https:') return;

  const isSameOrigin = reqUrl.origin === self.location.origin;

  // Network-First Strategy with query-string-resilient offline fallback
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (isSameOrigin && networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone).catch(() => {});
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        // Match exact request first, then ignore cache-busting query string (?v=...)
        const exactMatch = await caches.match(event.request);
        if (exactMatch) return exactMatch;

        if (isSameOrigin) {
          const ignoreSearchMatch = await caches.match(event.request, { ignoreSearch: true });
          if (ignoreSearchMatch) return ignoreSearchMatch;
        }

        // For HTML document navigation, fallback safely to cached shell
        if (event.request.mode === 'navigate' || event.request.headers.get('accept')?.includes('text/html')) {
          const htmlFallback = (await caches.match('./index.html')) || (await caches.match('./'));
          if (htmlFallback) return htmlFallback;
        }

        return new Response('Offline — asset unavailable in local cache', {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      })
  );
});
