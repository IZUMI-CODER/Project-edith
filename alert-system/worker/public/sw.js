// Keeps a complete copy of the site on the device, so it opens at once and without
// internet. The list and version are written by scripts/stamp.mjs. Sign-ins, alerts and
// voice messages never pass through here.
const VERSION = "c43cab397e2632d7";
const FILES = [
  "/app/base.css",
  "/app/core/api.js",
  "/app/core/app.js",
  "/app/core/cache.js",
  "/app/core/desk.js",
  "/app/core/face.js",
  "/app/core/parts.js",
  "/app/core/prefs.js",
  "/app/core/status.js",
  "/app/core/store.js",
  "/app/core/ui.js",
  "/app/core/voice.js",
  "/app/core/words.js",
  "/app/faces/household.css",
  "/app/faces/household.js",
  "/app/faces/night.css",
  "/app/faces/night.js",
  "/app/faces/panel.css",
  "/app/faces/panel.js",
  "/app/faces/plain.css",
  "/app/faces/plain.js",
  "/app/main.js",
  "/app/office/front.js",
  "/app/office/look.js",
  "/app/office/office.css",
  "/app/office/office.js",
  "/app/office/parts.js",
  "/app/office/phones.js",
  "/app/office/rest.js",
  "/app/office/words.js",
  "/app/privacy.css",
  "/app/vendor/preact-htm.js",
  "/app/vendor/uqr.js",
  "/fonts/alegreya-sans-latin-400.woff2",
  "/fonts/alegreya-sans-latin-700.woff2",
  "/fonts/b612-latin-400.woff2",
  "/fonts/b612-latin-700.woff2",
  "/fonts/b612-mono-latin-400.woff2",
  "/fonts/cairo-arabic-600.woff2",
  "/fonts/cairo-arabic-900.woff2",
  "/fonts/fonts.css",
  "/fonts/markazi-text-arabic-400.woff2",
  "/fonts/markazi-text-arabic-700.woff2",
  "/fonts/noto-kufi-arabic-arabic-400.woff2",
  "/fonts/noto-kufi-arabic-arabic-700.woff2",
  "/fonts/overpass-latin-600.woff2",
  "/fonts/overpass-latin-900.woff2",
  "/fonts/readex-pro-arabic-300.woff2",
  "/fonts/readex-pro-arabic-500.woff2",
  "/fonts/readex-pro-latin-300.woff2",
  "/fonts/readex-pro-latin-500.woff2",
  "/icons/icon-180.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon.svg",
  "/",
  "/manifest.webmanifest",
  "/privacy"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("message", (e) => { if (e.data === "take-over") self.skipWaiting(); });

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  const page = ["/join", "/pair"].includes(url.pathname) ? "/" : url.pathname;
  e.respondWith(caches.open(VERSION).then((c) => c.match(page)).then((kept) => kept || fetch(e.request)));
});
