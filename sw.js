const scope = self.registration.scope;
const cachePrefix = `me-first:${scope}:`;
const cacheName = `${cachePrefix}69`;
const entry = new URL('./', scope).href;
const assets = ['', 'index.html', 'sync.js?v=69', 'app.js?v=69', 'manifest.json?v=53', 'icon-check-v12-192.png', 'icon-check-v12-512.png']
  .map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(scope)) return;

  if (request.mode === 'navigate' && assets.slice(0, 2).includes(url.origin + url.pathname)) {
    event.respondWith(fetch(request, {cache: 'no-store'}).then(async response => { if (!response.ok) throw new Error('network'); const cache = await caches.open(cacheName); await cache.put(entry, response.clone()); return response; }).catch(async () => (await caches.open(cacheName)).match(entry)));
  } else if (assets.includes(url.href)) {
    event.respondWith(fetch(request, {cache: 'no-store'}).then(async response => { if (!response.ok) throw new Error('network'); const cache = await caches.open(cacheName); await cache.put(request, response.clone()); return response; }).catch(async () => (await caches.open(cacheName)).match(request)));
  }
});
