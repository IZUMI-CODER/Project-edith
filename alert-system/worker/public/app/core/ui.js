// The small UI library (Preact with htm templates, vendored so nothing loads from elsewhere)
// and the few hooks every screen shares.
import { html, render, useEffect, useRef, useState } from "../vendor/preact-htm.js";

export { html, render, useEffect, useRef, useState };

export function useStore(store) {
  const [, redraw] = useState(0);
  useEffect(() => store.subscribe(() => redraw((n) => n + 1)), [store]);
  return store.get();
}

// Redraws once a second, for "no answer yet" and countdowns.
export function useTick(running = true, ms = 1000) {
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => redraw((n) => n + 1), ms);
    return () => clearInterval(timer);
  }, [running, ms]);
}

export function cx(...names) {
  return names.filter(Boolean).join(" ");
}

// Moves the keyboard and screen reader to a new screen's heading.
export function useFocusOnMount() {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return ref;
}
