const CACHE = 'tbdw-assets-v2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (!/\/assets\/.+\.(png|jpe?g|webp|gif|svg)$/i.test(url.pathname)) return;

  const cacheKey = new Request(url.origin + url.pathname);
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(cacheKey);
      if (hit) return hit;
      try {
        const res = await fetch(e.request);
        if (res.ok) c.put(cacheKey, res.clone()).catch(() => {});
        return res;
      } catch (_) {
        return (await c.match(e.request, { ignoreSearch: true })) || Response.error();
      }
    })
  );
});
