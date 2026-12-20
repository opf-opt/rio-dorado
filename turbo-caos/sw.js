// TURBO CAOS — funciona sin internet
const CACHE = 'turbocaos-1.0.0';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'js/main.js', 'js/physics.js', 'js/world.js', 'js/input.js', 'js/audio.js', 'js/loot.js',
  'lib/three.module.js', 'lib/three.core.js', 'lib/RoomEnvironment.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
