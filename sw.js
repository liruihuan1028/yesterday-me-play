const VERSION = "366fc40e-79769adff2";
const FILES = {"manifest.webmanifest":"sha256-MaCXms0baULsoAdpNX8oovIWRfVJBjvUYGNFW7ZQjOU=","icon-180.png":"sha256-srskukmo6DoJyTpOi3hn/LFgYeK0U5/wqTe+Hs20lS8=","icon-192.png":"sha256-8ktxmUzAniz/lGwcpK1G7XdfLyTEhcmXGPoRjNOjS3w=","icon-512.png":"sha256-H5y8YZJuV2nIko/UrnqmsEUynp8MvoAFdkb4JlFRaSI=","assets/index-cyRvSSMP.js":"sha256-ce02iEWpo0lAGKemsMUFWUrDJqwZhs8bzb1lXnZypTI=","assets/index-CUImpAS5.css":"sha256-SBfySrMtj/U3mBtdzYqndbGsP4dDHOaKxT9UuoM78cs=","index.html":"sha256-gLSWTc5W1fiFF4BmMD/LS8ZspqSvL+5dHOd6/k7Zozo="};
// The production build prepends VERSION and FILES (relative URLs and integrity values).
const scope = self.registration.scope;
const prefix = 'yesterday-me:' + scope + ':';
const cacheName = prefix + VERSION;
const entry = new URL('index.html', scope).href;
const urls = new Set(Object.keys(FILES).map((name) => new URL(name, scope).href));

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      // addAll is atomic. A partial rollout must not supersede a complete offline game.
      await cache.addAll(
        Object.entries(FILES).map(
          ([name, integrity]) =>
            new Request(new URL(name, scope), { integrity, cache: 'reload', redirect: 'error' }),
        ),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== cacheName)
          .map((key) => caches.delete(key)),
      );
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.ports[0]?.postMessage(VERSION);
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Only game navigations share the entry. Challenge and version parameters
  // remain in location.href. Never intercept version.json or unrelated sites.
  const path = url.origin + url.pathname;
  const game = request.mode === 'navigate' && (path === scope || path === entry);
  if (!game && !urls.has(url.href)) return;
  event.respondWith(
    (async () => {
      const cached = await caches.match(game ? entry : url.href, { cacheName });
      return cached || fetch(request);
    })(),
  );
});
