const CACHE_NAME = "sbwf-shell-v4";
const SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./admin.html",
  "./card-exchange.html",
  "./assets/card-exchange-icon.svg",
  "./manifest.webmanifest",
  "./assets/sbwf-icon.svg",
  "./assets/sbwf-icon-192.png",
  "./assets/sbwf-icon-512.png",
  "./assets/apple-touch-icon.png"
];
const SHELL_URLS = new Set(SHELL.map((path) => new URL(path, self.location.href).href));

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || !SHELL_URLS.has(url.href)) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            caches.open(CACHE_NAME).then((cache) => cache.put("./", response.clone()));
          }
          return response;
        })
        .catch(async () => await caches.match(event.request) || await caches.match("./index.html") || await caches.match("./"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          if (response.ok) {
            return caches.open(CACHE_NAME)
              .then((cache) => cache.put(event.request, response.clone()))
              .then(() => response);
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
