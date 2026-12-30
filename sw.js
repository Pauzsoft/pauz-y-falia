// Primero internet; si no hay señal, usa la última copia guardada.
const CACHE = "caja-v2";
const BASE = [
  "./",
  "index.html",
  "logic.js?v=6",
  "app.css?v=6",
  "app.js?v=6",
  "config.js",
  "manifest.json",
  "foto.jpg",
  "yape.jpg",
];
const SDK = ["app", "auth", "firestore"].map(
  (n) => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}-compat.js`,
);
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.allSettled([...BASE, ...SDK].map((u) => c.add(u)))),
  );
  self.skipWaiting();
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    (u.origin !== location.origin && u.hostname !== "www.gstatic.com")
  )
    return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok || r.type === "opaque") {
          const copia = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copia));
        }
        return r;
      })
      .catch(() => caches.match(e.request)),
  );
});
