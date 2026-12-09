/* Service worker for offline use. Generated into dist/sw.js by build/offline.ts,
 * which fills in the version and the list of files below at build time. */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = `brewcompsched-${VERSION}`;
const scopeUrl = (path) => new URL(path, self.registration.scope).href;
const INDEX = scopeUrl('./');

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // cache: 'reload' bypasses the HTTP cache, so index.html and the assets it names
      // always come from the same deployment.
      const urls = [INDEX, ...FILES.map(scopeUrl)];
      await cache.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('brewcompsched-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })()
  );
});

// The page asks the waiting worker to take over when the user accepts an update.
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // The app uses hash URLs, so every page is index.html.
    event.respondWith(
      (async () => (await caches.match(INDEX, { cacheName: CACHE })) ?? fetch(request))()
    );
    return;
  }

  event.respondWith(
    (async () => (await caches.match(request, { cacheName: CACHE, ignoreSearch: true })) ?? fetch(request))()
  );
});
