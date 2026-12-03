const CACHE_NAME = "mma-math-2026-12-02-r10";
const STATIC_ASSETS = [
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./next-card.html",
  "./fighters.html",
  "./tools.html",
  "./track-record.html",
  "./archive.html",
  "./methodology.html",
  "./vip.html",
  ...STATIC_ASSETS
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isLiveOdds = /\/live-odds\.json$/i.test(url.pathname);
  const isStatic = !isLiveOdds && /\.(png|jpg|jpeg|webp|svg|ico|json)$/i.test(url.pathname);
  if (isStatic) {
    // Cache-first for versioned static assets
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first for HTML & dynamic pages so odds stay fresh, with controlled offline fallback
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (isLiveOdds) {
            return new Response("{}", { status: 503, headers: { "Content-Type": "application/json" } });
          }
          return caches.match("./index.html") || new Response(
            "<!DOCTYPE html><html><body style='background:#100D19;color:#F5F3F8;font-family:sans-serif;padding:2rem;text-align:center'><h2>Offline</h2><p>Reconnect to view the latest Engine v5.1 odds and predictions.</p></body></html>",
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        })
      )
  );
});
