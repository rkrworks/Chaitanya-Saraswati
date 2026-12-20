const CACHE_NAME = "cs-r26-v3.8.0";
const OFFLINE_PACK_CACHE = "cs-offline-materials-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./404.html",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/vendor/pdfjs/pdf.min.mjs",
  "./assets/vendor/pdfjs/pdf.worker.min.mjs",
  "./css/styles.css",
  "./build/js/platform-bridge.js",
  "./build/js/feature-registry.js",
  "./build/js/common.js",
  "./build/js/cloud-sync.js",
  "./build/js/mobile-reader.js",
  "./build/js/auth.js",
  "./build/js/home.js",
  "./build/js/subject.js",
  "./build/js/study-tools.js",
  "./build/js/simulators.js",
  "./build/js/cram.js",
  "./build/js/downloads.js",
  "./build/js/egc-flashcards.js",
  "./build/js/pages.js",
  "./data/flashcards-26egc01.js",
  "./data/courses.json",
  "./data/pyq/index.json",
  "./data/materials/index.json",
  "./data/search-index.json",
  "./pages/cram.html",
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
  "./pages/downloads.html",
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
        keys.filter(function (k) { return k !== CACHE_NAME && k !== OFFLINE_PACK_CACHE; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  if (url.hostname.endsWith(".supabase.co") || url.hostname === "api.github.com" || url.pathname.indexOf("/api/") === 0) {
    event.respondWith(fetch(event.request));
    return;
  }

  if (url.origin !== self.location.origin) return;

  const isNetworkFirst = event.request.mode === "navigate" || /\.(json|html|js|css)$/i.test(url.pathname) || url.pathname === "/";
  if (isNetworkFirst) {
    event.respondWith(
      fetch(event.request).then(function (resp) {
        if (resp && resp.status === 200) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        }
        return resp;
      }).catch(function () {
        return caches.match(event.request);
      })
    );
    return;
  }

  const isPdf = /\.pdf$/i.test(url.pathname);
  event.respondWith(
    caches.match(event.request).then(function (anyCached) {
      return caches.open(CACHE_NAME).then(function (cache) {
        const fetched = fetch(event.request).then(function (resp) {
          const ct = (resp && resp.headers && resp.headers.get("content-type")) || "";
          const validPdf = !isPdf || ct.indexOf("text/html") === -1;
          if (resp && resp.status === 200 && validPdf) {
            cache.put(event.request, resp.clone());
          }
          return resp;
        }).catch(function () {
          return anyCached;
        });
        return anyCached || fetched;
      });
    })
  );
});
