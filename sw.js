const CACHE_NAME = "sbwf-shell-v4";
const SHELL = [sbwf.com 101 
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./admin.html",
  "./manifest.webmanifest",
  "./assets/sbwf-icon.svg"
];
const SHELL_URLS = new Set(SHELL.map((path) => new URL(path, self.location.href).href));

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {sbwf.com 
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
