const CACHE_NAME = 'turing-pro-v4-cache';
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(['./index.html', './js/app.js', './js/storage.js', './manifest.json']);
        })
    );
});
self.addEventListener('fetch', (event) => {
    event.respondWith(caches.match(event.request).then((response) => response || fetch(event.request)));
});