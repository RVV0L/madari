// Offline app shell for Madari. VERSION is stamped by tools/build-site.py on every build.
const VERSION = "20261213-220413";
const CACHE = "madari-" + VERSION;
const SHELL = ["./", "index.html", "fb.js", "/__/firebase/init.json", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png",
  ...["app", "auth", "firestore"].map(m => `https://www.gstatic.com/firebasejs/10.14.1/firebase-${m}.js`)];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("madari-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  const sdk = url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/");
  if (!own && !sdk) return; // Firestore/Auth traffic goes straight to the network
  if (own && url.pathname.startsWith("/study/")) {
    // study site (زنقة الكلاب): network first, kept under its own URL so it never replaces Madari's index.html
    const key = url.pathname.endsWith("/") ? url.origin + url.pathname + "index.html" : url.origin + url.pathname;
    e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return r; })
      .catch(() => caches.match(key)));
    return;
  }
  if (own && (req.mode === "navigate" || url.pathname.endsWith("/index.html"))) {
    // page: network first so updates show up, cache when offline
    e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put("index.html", c)); } return r; })
      .catch(() => caches.match("index.html")));
    return;
  }
  // everything else: cache first, fill the cache on the way
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; })));
});
