const CACHE_NAME = 'rentmaster-v11';

// Pliki krytyczne - bez nich strona nie działa
const ASSETS_CRITICAL = [
    '/',
    '/style.css',
    '/opisy.js',
    '/cookies.js',
    '/manifest.json',
    '/image/logo/favicon-32x32.png',
    '/image/logo/apple-touch-icon.png',
    '/image/logo/web-app-manifest-192x192.png'
];

// Pliki opcjonalne - próbujemy cache'ować, ale błąd nie zatrzyma instalacji
const ASSETS_OPTIONAL = [
    '/data.js',
    '/oferty-majstergielda.js',
    '/zmiany-admina.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            // Najpierw cache'uj pliki krytyczne - jeśli to się nie uda, SW nie zainstaluje się
            await cache.addAll(ASSETS_CRITICAL);

            // Opcjonalne pliki cache'uj pojedynczo - błąd nie blokuje instalacji
            for (const asset of ASSETS_OPTIONAL) {
                try {
                    await cache.add(asset);
                } catch (err) {
                    console.warn('Nie udało się zcache\'ować (opcjonalne):', asset, err);
                }
            }
        })
        .then(() => self.skipWaiting()) // Nowy SW przejmuje kontrolę natychmiast
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
        .then(() => self.clients.claim()) // Przejmij kontrolę nad otwartymi kartami
    );
});

self.addEventListener('fetch', (event) => {
    // Pomijaj żądania inne niż GET
    if (event.request.method !== 'GET') return;

    // Pomijaj zewnętrzne zasoby (Google Analytics itp.), ale cache'uj FontAwesome, Unsplash i zasoby zewnętrzne projektu
    const url = new URL(event.request.url);
    const isCacheableCDN = url.origin === 'https://cdnjs.cloudflare.com' && url.pathname.includes('font-awesome');
    const isCacheableImages = url.origin === 'https://images.unsplash.com';
    const isCacheableZasoby = url.origin === 'https://ziggy83pl.github.io';
    
    if (url.origin !== self.location.origin && !isCacheableCDN && !isCacheableImages && !isCacheableZasoby) return;

    // Network First dla stron, skryptów i stylów - cache służy tylko offline
    if (url.origin === self.location.origin && !/\.(png|jpe?g|webp)$/i.test(url.pathname)) {
        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    if (response && response.status === 200) {
                        const responseToCache = response.clone();
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(event.request, responseToCache);
                        });
                    }
                    return response;
                })
                .catch(async () =>
                    (await caches.match(event.request))
                    || (event.request.mode === 'navigate' ? caches.match('/') : Response.error())
                )
        );
        return;
    }

    // Cache First dla pozostałych zasobów
    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }

            return fetch(event.request).then((networkResponse) => {
                if (
                    networkResponse &&
                    networkResponse.status === 200 &&
                    (networkResponse.type === 'basic' || networkResponse.type === 'cors')
                ) {
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseToCache);
                    });
                }
                return networkResponse;
            });
        })
    );
});
