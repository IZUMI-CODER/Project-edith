// Pieces of the settings and setup screens.
import { html, cx, useFocusOnMount, useState } from "../core/ui.js";
import { Refused } from "../core/api.js";
import { encode } from "../vendor/uqr.js";

export function Page({ w, title, back = "#/menu", children }) {
  const ref = useFocusOnMount();
  return html`<main class="office">
    ${back !== null && html`<a class="back" href=${back}>${w.t("back")}</a>`}
    <h1 tabindex="-1" ref=${ref} dir="auto">${title}</h1>
    ${children}
  </main>`;
}

// Runs one request at a time and turns whatever goes wrong into a sentence.
export function useAction(w, desk) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function run(work) {
    if (busy) return undefined;
    setBusy(true);
    setError(null);
    try {
      return await work();
    } catch (e) {
      if (e instanceof Refused && e.reason === "signed_out") desk.signedOut(true);
      else setError(explain(w, e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, setError };
}

export function explain(w, e) {
  if (!(e instanceof Refused)) return w.t("unreached");
  if (e.reason === "too_many_tries") return w.t("too_many_tries", { minutes: w.t("minutes", { n: Math.max(1, Math.ceil((e.details.wait || 60) / 60)) }) });
  return w.t(e.reason);
}

export function Trouble({ text }) {
  return html`<div role="alert">${text && html`<p class="trouble">${text}</p>`}</div>`;
}

export function Field({ id, label, hint, type = "text", w, ...rest }) {
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  return html`<div class="field">
    <label for=${id}>${label}</label>
    ${hint && html`<p class="hint" id=${`${id}-hint`}>${hint}</p>`}
    <div class="with-button">
      <input id=${id} name=${id} type=${secret && shown ? "text" : type} dir=${secret ? "ltr" : "auto"} aria-describedby=${hint ? `${id}-hint` : null} ...${rest} />
      ${secret && html`<button type="button" class="aside" aria-pressed=${shown} onClick=${() => setShown(!shown)}>${w.t(shown ? "hide" : "show")}</button>`}
    </div>
  </div>`;
}

// A form that hands over its values, trimmed except for passwords.
export function Form({ onSubmit, children }) {
  return html`<form novalidate onSubmit=${(e) => {
    e.preventDefault();
    onSubmit(Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, /password/.test(k) ? v : String(v).trim()])));
  }}>${children}</form>`;
}

export function Button({ kind = "", busy, children, ...rest }) {
  return html`<button type="button" class=${cx("btn", kind)} disabled=${busy} ...${rest}>${children}</button>`;
}

// Something that can't be undone asks once more, in place.
export function Sure({ w, label, text, confirm, onYes, busy }) {
  const [open, setOpen] = useState(false);
  if (!open) return html`<${Button} kind="line danger-text" onClick=${() => setOpen(true)}>${label}<//>`;
  return html`<div class="sure-box">
    <p>${text}</p>
    <div class="row-buttons">
      <${Button} kind="danger" busy=${busy} onClick=${onYes}>${confirm || label}<//>
      <${Button} kind="line" onClick=${() => setOpen(false)}>${w.t("cancel")}<//>
    </div>
  </div>`;
}

export function CopyButton({ w, text, label }) {
  const [done, setDone] = useState(false);
  return html`<${Button} kind="line" onClick=${async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2500); } catch { /* the text is on screen to copy by hand */ }
  }}>${w.t(done ? "copied" : label || "copy")}<//>`;
}

export function ShareButton({ w, link, title, label = "share" }) {
  if (!navigator.share) return html`<${CopyButton} w=${w} text=${link} />`;
  return html`<${Button} kind="line" onClick=${() => navigator.share({ url: link, title }).catch(() => {})}>${w.t(label)}<//>`;
}

export function Link({ w, link, until, title }) {
  return html`<div class="ticket">
    <p class="link" dir="ltr">${link}</p>
    <p class="hint">${w.t("link_until", { time: w.when(until) })}</p>
    <div class="row-buttons"><${CopyButton} w=${w} text=${link} />${navigator.share && html`<${ShareButton} w=${w} link=${link} title=${title} />`}</div>
  </div>`;
}

export function QR({ text, label }) {
  const { data, size } = encode(text, { ecc: "M", border: 0 });
  const path = data.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
  // Always black on white with a margin, whatever the interface, or cameras can't read it.
  return html`<svg class="qr" role="img" aria-label=${label} viewBox=${`-3 -3 ${size + 6} ${size + 6}`} shape-rendering="crispEdges">
    <rect x="-3" y="-3" width=${size + 6} height=${size + 6} fill="#fff" /><path d=${path} fill="#000" /></svg>`;
}

export function Choice({ name, legend, options, value, onPick, className }) {
  return html`<fieldset class=${cx("choice", className)}><legend>${legend}</legend>
    ${options.map((o) => html`<label class=${cx("option", o.className)} data-accent=${o.accent}>
      <input type="radio" name=${name} value=${o.value} checked=${value === o.value} onChange=${() => onPick(o.value)} />
      <span class="option-text">${o.label}${o.about && html`<small>${o.about}</small>`}</span></label>`)}
  </fieldset>`;
}
