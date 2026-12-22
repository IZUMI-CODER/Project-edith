// Decides what's on screen: sending, or one of the other pages.
import { Face, LAYOUTS } from "./face.js";
import { html, useEffect, useState, useStore } from "./ui.js";
import { speak } from "./words.js";

const officeCode = () => import("../office/office.js");

function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const go = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  return route;
}

export function App({ desk }) {
  const s = useStore(desk);
  const w = speak(s.prefs.lang);
  const route = useRoute();
  const [office, setOffice] = useState(null);
  const [entry, setEntry] = useState({ "/join": "Join", "/pair": "Pair" }[location.pathname] || null);
  // The sending screen comes first; the rest follows once it's up.
  useEffect(() => { officeCode().then(setOffice).catch(() => {}); }, []);

  const Layout = LAYOUTS[s.prefs.face];
  const home = s.boot === "ready" && !route.length && !s.recovery && !entry;
  let body = null;
  if (home) body = html`<${Layout} key=${s.prefs.face} s=${s} w=${w} desk=${desk} />`;
  else if (s.boot === "unreachable" && !entry) body = html`<main class="front"><h1>Edith Alert</h1><p class="trouble" role="alert">${w.t("unreachable")}</p></main>`;
  else if (office && entry) {
    const Entry = office[entry];
    body = html`<${Entry} w=${w} desk=${desk} onDone=${() => { history.replaceState(null, "", "/"); window.dispatchEvent(new Event("hashchange")); setEntry(null); }} />`;
  } else if (office && s.recovery && s.family) body = html`<${office.KeepThis} s=${s} w=${w} desk=${desk} />`;
  else if (office && s.boot === "signed-out") body = html`<${office.Front} key=${route[0]} s=${s} w=${w} desk=${desk} route=${route} />`;
  else if (office && s.boot === "ready") body = html`<${office.Office} s=${s} w=${w} desk=${desk} route=${route} />`;

  return html`<${Face} prefs=${s.prefs} w=${w} office=${!home}>${body}<//>`;
}
