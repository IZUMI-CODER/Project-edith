import { App } from "./core/app.js";
import { api } from "./core/api.js";
import { cache } from "./core/cache.js";
import { createDesk } from "./core/desk.js";
import { html, render } from "./core/ui.js";
import { firstLanguage } from "./core/words.js";

const desk = createDesk(api, { cache, lang: cache.readLook()?.lang || firstLanguage() });
if (cache.readLook()) desk.setPrefs(cache.readLook());

// The first version of this site kept one shared password, a name and the phone codes in
// the browser. Trade them for a proper sign-in. They're left in place for now, so going
// back to the old site would still work.
async function moveFromFirstVersion() {
  const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const password = read("edith.password");
  if (!password || read("edith.moved") || desk.get().boot !== "signed-out" || location.pathname !== "/") return;
  let phones = [];
  try { phones = JSON.parse(read("edith.phones")) || []; } catch { /* none saved */ }
  try {
    await desk.enter("/old-sign-in", { password, sender: read("edith.sender") || "", phones });
    try { localStorage.setItem("edith.moved", "1"); } catch { /* it will simply move again */ }
  } catch { /* the sign-in page is already on screen */ }
}

desk.start().then(moveFromFirstVersion);
render(html`<${App} desk=${desk} />`, document.getElementById("app"));

// A new version of the site takes over as soon as it has loaded, unless someone is in the
// middle of something. Otherwise people would keep seeing the old one until next time.
if ("serviceWorker" in navigator) {
  const busy = () => { const s = desk.get(); return !!(s.sending || s.alert || s.message || s.recovery || s.voice.state !== "idle" || document.activeElement?.matches?.("input")); };
  const had = !!navigator.serviceWorker.controller;
  let done = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !done && !busy()) { done = true; location.reload(); } });
  navigator.serviceWorker.register("/sw.js").then((kept) => {
    const swap = () => { if (kept.waiting && !busy()) kept.waiting.postMessage("take-over"); };
    swap();
    kept.addEventListener("updatefound", () => { const next = kept.installing; next?.addEventListener("statechange", () => { if (next.state === "installed") swap(); }); });
    setInterval(swap, 20_000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") kept.update().catch(() => {}); });
  }).catch(() => {});
}
