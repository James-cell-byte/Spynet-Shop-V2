const CACHE_NAME = "spynet-shop-v1";

const APP_FILES = [
    "./",
    "./index.html",
    "./database.js",
    "./manifest.json"
];

self.addEventListener("install", function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function(cache) {
                return cache.addAll(APP_FILES);
            })
            .then(function() {
                return self.skipWaiting();
            })
    );
});

self.addEventListener("activate", function(event) {
    event.waitUntil(
        caches.keys().then(function(names) {
            return Promise.all(
                names
                    .filter(function(name) {
                        return name.startsWith("spynet-shop-") &&
                               name !== CACHE_NAME;
                    })
                    .map(function(name) {
                        return caches.delete(name);
                    })
            );
        }).then(function() {
            return self.clients.claim();
        })
    );
});

self.addEventListener("fetch", function(event) {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    if (url.origin !== self.location.origin) return;

    event.respondWith(
        fetch(event.request).then(function(response) {
            if (response && response.ok) {
                const copy = response.clone();

                caches.open(CACHE_NAME).then(function(cache) {
                    cache.put(event.request, copy);
                });
            }

            return response;
        }).catch(function() {
            return caches.match(event.request).then(function(cached) {
                if (cached) return cached;

                if (event.request.mode === "navigate") {
                    return caches.match("./index.html");
                }

                return new Response("You are offline and this file is not cached.", {
                    status: 503,
                    headers: {
                        "Content-Type": "text/plain"
                    }
                });
            });
        })
    );
});
