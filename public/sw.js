// Offline-first PWA Service Worker for Plumbob Lineage.
// At build time, vite.config.ts injects the exact dist/ asset list (HTML, JS, CSS,
// .save parser Web Worker, and bundled fonts) + content hash so the entire app
// works 100% offline immediately after first load.

const CACHE_NAME = "__CACHE_NAME__";
const PRECACHE_URLS_RAW = "__PRECACHE_URLS__";
const PRECACHE_URLS = Array.isArray(PRECACHE_URLS_RAW)
  ? PRECACHE_URLS_RAW
  : ["/", "/index.html", "/favicon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("plumbob-lineage-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/cdn-cgi/")) return;

  // Navigation requests: network-first, cache each route shell individually without
  // overwriting /index.html, and fall back to cached route or app shell when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const routeCopy = response.clone();
            const isRoot = url.pathname === "/" || url.pathname === "/index.html";
            const rootCopy = isRoot ? response.clone() : null;
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, routeCopy);
              if (rootCopy) cache.put("/index.html", rootCopy);
            });
          }
          return response;
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match("/index.html") || caches.match("/") || Response.error()),
        ),
    );
    return;
  }

  // Static assets (JS, CSS, Web Worker, fonts, icons): cache-first with background refresh
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || Response.error());

      return cached || networkFetch;
    }),
  );
});
