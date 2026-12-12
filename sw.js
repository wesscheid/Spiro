/* SpiralMuse service worker — app-shell offline support.
 * Strategy: cache-first for the same-origin app shell, runtime-cache for CDN
 * libraries (p5, CCapture, fonts), network-only for Firestore (community
 * themes are never cached). Bump CACHE below on every release that changes
 * the ?v= cache-buster so deploys invalidate cleanly. */

const CACHE = 'spiralmuse-v2';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './logo_ws.png',
  './favicon.ico',
  './spiralmuse_cropped.png',
  './style.css?v=2.4',
  './themes.js?v=2.4',
  './CurveFactory.js?v=2.4',
  './ParameterManager.js?v=2.4',
  './spiro.js?v=2.4',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Firestore: always network, never cached (community themes stay live).
  if (url.hostname.includes('firestore.googleapis.com')) return;

  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((hit) => {
      if (hit) return hit;
      return fetch(event.request).then((res) => {
        // Cache same-origin hits and opaque cross-origin (CDN) responses.
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
