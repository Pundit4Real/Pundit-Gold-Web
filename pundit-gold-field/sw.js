const release = 'pundit-fresh-4';
const url = path => new URL(path, self.registration.scope).href;
const shell = url('./index.html');
const files = new Set([shell, url('./field.css?v=3'), url('./field.js?v=4'), url('./screen.mjs?v=4'), url('./field.webmanifest')]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(release);
    await cache.addAll([...files].map(file => new Request(file, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('pundit-fresh-') && key !== release).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const navigation = request.mode === 'navigate' && request.url.startsWith(self.registration.scope);
  if (!navigation && !files.has(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(release);
    return await cache.match(navigation ? shell : request) || fetch(request);
  })());
});
