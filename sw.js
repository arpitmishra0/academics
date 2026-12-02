// Offline support for the app: its page and icons are cached on first visit.
const CACHE = "academics-site-v1";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
const mine = u => { const p = new URL(u).pathname, base = new URL(self.registration.scope).pathname;
  return p === base || CORE.some(c => c !== "./" && p === base + c.slice(2)); };
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !mine(e.request.url)) return;   // tools, documents, downloads: straight from the server
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then(h => h || caches.match("./index.html"))));
});
