'use strict';
const prefix = 'dark-void-shell:' + self.registration.scope + ':';
const cacheName = prefix + '4ac732a4584f3ec2';
const paths = [
  "account.js",
  "character-hub.css",
  "character-hub.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "index.html",
  "dice-throw.js",
  "manifest.webmanifest",
  "notebook.css",
  "notebook.js",
  "obs.html",
  "pack-trial.css",
  "pack-trial.js",
  "privacidade.html",
  "sala-config.js",
  "sala-overlay.html",
  "station.css",
  "station.js",
  "vendor/cannon.min.js",
  "void-art/BarlowCondensed-SemiBold.woff",
  "void-art/Cinzel-Regular.woff",
  "void-art/lia.png",
  "void-art/pack-trial/bolsa.webp",
  "void-art/pack-trial/luz.webp",
  "void-art/pack-trial/radio.webp",
  "void-art/pack-trial/socorro.webp",
  "void-art/retrato-silhueta.svg",
  "void-catalog.js",
  "void-data.js",
  "void-guide.css",
  "void-guide.js",
  "void-sheet.css",
  "void-sheet.js",
  "void.html"
];
const urls = new Set(paths.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })))
  ));
});
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.hash = '';
  url.search = '';
  if (url.href === self.registration.scope) url.pathname += 'index.html';
  if (!urls.has(url.href)) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(cacheName)).match(url.href);
    return cached || fetch(event.request);
  })());
});
