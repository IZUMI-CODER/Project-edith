// The previous site has no offline copy. This clears the newer site's one, so that going
// back really does go back on every device.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.map((k) => caches.delete(k)))).then(() => self.registration.unregister())
    .then(() => self.clients.matchAll({ type: "window" })).then((pages) => pages.forEach((p) => p.navigate(p.url))));
});
