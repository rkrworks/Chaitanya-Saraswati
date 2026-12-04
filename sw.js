const CACHE_NAME = "cs-r26-v3.0.0";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./404.html",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./css/styles.css",
  "./js/common.js",
  "./js/cloud-sync.js",
  "./js/auth.js",
  "./js/home.js",
  "./js/subject.js",
  "./js/study-tools.js",
  "./js/pages.js",
  "./data/courses.json",
  "./data/pyq/index.json",
  "./data/materials/index.json",
  "./data/search-index.json",
  "./pages/26MTC01.html",
  "./pages/26PYC01.html",
  "./pages/26CSC01.html",
  "./pages/26EGC01.html",
  "./pages/26ECC40.html",
  "./pages/26PYC02.html",
  "./pages/26EGC02.html",
  "./pages/26CSC02.html",
  "./pages/26MEC02.html",
  "./pages/26ECC41.html",
  "./pages/materials.html",
  "./pages/quick-glance.html",
  "./pages/pyq.html",
  "./pages/progress.html",
  "./pages/account.html",
  "./pages/about.html",
  "./pages/studio.html"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(CORE_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  if (url.hostname.endsWith(".supabase.co") || url.pathname.indexOf("/api/") === 0) {
    event.respondWith(fetch(event.request));
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(event.request).then(function (cached) {
        const fetched = fetch(event.request).then(function (resp) {
          if (resp && resp.status === 200) {
            cache.put(event.request, resp.clone());
          }
          return resp;
        }).catch(function () {
          return cached;
        });
        return cached || fetched;
      });
    })
  );
});
