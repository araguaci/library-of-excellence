const CACHE_NAME = 'library-excellence-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/src/main.js',
  '/src/styles/theme.css',
  '/manifest.webmanifest',
  '/assets/library_excellence_hero.png',
  '/assets/cat_wisdom.png',
  '/assets/cat_success.png',
  '/assets/cat_leadership.png',
  '/assets/cat_intellectual.png',
  '/assets/cat_mindset.png',
  '/assets/cat_creativity.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
