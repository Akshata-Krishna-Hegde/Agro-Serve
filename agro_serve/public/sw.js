// sw.js - service worker: lets the website behave like an installed app.
// Pages always come from the internet (they change with the farmer's input).
// CSS, JS and photos are saved on the phone, so the app opens faster.
const CACHE = "agro-serve-v1";
const CORE = ["/css/style.css", "/js/script.js", "/images/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;          // forms (POST) go straight to the server

  if (request.mode === "navigate") {             // opening a page
    event.respondWith(
      fetch(request).catch(() => new Response(
        "<h2 style='font-family:sans-serif;padding:2rem'>You are offline. Please reconnect to use AGRO SERVE.</h2>",
        { headers: { "Content-Type": "text/html" } }))
    );
    return;
  }

  // Files: show the saved copy straight away, and refresh it in the background
  event.respondWith(
    caches.match(request).then((saved) => {
      const fresh = fetch(request).then((response) => {
        if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((c) => c.put(request, copy)); }
        return response;
      }).catch(() => saved);
      return saved || fresh;
    })
  );
});
