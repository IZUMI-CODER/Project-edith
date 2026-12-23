// Unstyled pieces shared by the sending screen and the menu pages.
import { html, useEffect, useRef, useState, useTick, cx } from "./ui.js";
import { readAlert } from "./status.js";
import { MAX_MESSAGE } from "./desk.js";
import { Icon } from "./icons.js";
import { MAX_SECONDS } from "./voice.js";

export function targetName(s, w, ids, key = "everyone") {
  const all = s.phones.filter((p) => p.paired);
  if (ids.length > 2 && ids.length === all.length) return w.t(key);
  return w.names(ids.map((id) => s.phones.find((p) => p.id === id)?.name).filter(Boolean));
}

export function statusText(w, phone) {
  const { key, at } = phone.status;
  const timed = ["ringing", "answered", "says_ok", "says_coming", "received"].includes(key) && at;
  return timed ? `${w.t(key)} ${w.t("at", { time: w.time(at) })}` : w.t(key);
}

export function restingText(w, phone) {
  if (!phone.paired) return w.t("needs_pairing");
  if (phone.old) return w.t("maybe_reachable");
  if (phone.line === "off") return phone.seen ? w.t("unreachable_since", { time: w.when(phone.seen) }) : w.t("never_seen");
  if (phone.health && ["notifications", "battery"].some((k) => phone.health[k] === false)) return w.t("needs_settings");
  return w.t("reachable");
}

// The one place that says something is wrong, read out by screen readers as it appears.
export function Notice({ s, w, desk }) {
  const text = s.sending?.stuck ? w.t("still_trying")
    : s.problem ? w.t(s.problem)
    : !s.online ? w.t("offline") : null;
  return html`<div class="notice-space" role="alert">
    ${text && html`<p class="notice">${text}
      ${s.sending?.stuck && html` <button type="button" class="notice-action" onClick=${desk.giveUp}>${w.t("cancel")}</button>`}
    </p>`}
  </div>`;
}

export function OtherAlert({ s, w, desk }) {
  if (!s.others) return null;
  return html`<p class="other-alert">
    ${w.t("other_alert", { name: s.others.sender, time: w.time(s.others.at) })}
    <button type="button" onClick=${() => desk.watch(s.others)}>${w.t("see_it")}</button>
  </p>`;
}

export function MenuLink({ w }) {
  return html`<a class="menu-link" href="#/menu"><${Icon} name="menu" />${w.t("menu")}</a>`;
}

export function MessageBox({ s, w, desk }) {
  return html`<label class="message-box">
    <span class="sr-only">${w.t("message")}</span>
    <input type="text" dir=${s.message ? "auto" : w.dir} maxlength=${MAX_MESSAGE} enterkeyhint="done" autocomplete="off"
      placeholder=${w.t("message_hint")} value=${s.message}
      onInput=${(e) => desk.setMessage(e.currentTarget.value)}
      onKeyDown=${(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
  </label>`;
}

export function quickMessages(s, w) {
  return s.prefs.quick || w.t("quick_defaults");
}

export function Quick({ s, w, desk, limit = 8 }) {
  const all = quickMessages(s, w).slice(0, limit);
  if (!all.length) return null;
  return html`<div class="quick" role="group" aria-label=${w.t("quick")}>
    ${all.map((text) => html`<button type="button" dir="auto" aria-pressed=${s.message === text}
      onClick=${() => desk.setMessage(s.message === text ? "" : text)}>${text}</button>`)}
  </div>`;
}

const clock = (n) => `0:${String(n).padStart(2, "0")}`;

// The microphone, always one tap away. While it's listening the bars follow the voice.
export function Voice({ s, w, desk, children }) {
  const { voice } = s;
  const [playing, setPlaying] = useState(false);
  const player = useRef(null);
  useTick(voice.state === "recording", 250);
  useEffect(() => () => player.current?.pause(), []);

  const play = () => {
    if (playing) { player.current.pause(); setPlaying(false); return; }
    player.current = new Audio(voice.url);
    player.current.onended = () => setPlaying(false);
    player.current.play();
    setPlaying(true);
  };

  if (voice.state === "recording") {
    const n = Math.min(MAX_SECONDS, Math.max(0, Math.floor((Date.now() - voice.since) / 1000)));
    return html`<div class="talk on">
      <button type="button" class="mic live" aria-label=${w.t("stop_recording")} onClick=${desk.stopRecording}><${Icon} name="stop" size="30" /></button>
      <${Wave} live=${desk.voicePeaks} />
      <span class="clock" role="timer">${clock(n)}</span>
    </div>`;
  }
  if (voice.state === "ready") {
    return html`<div class="talk on">
      <button type="button" class="mic small" aria-label=${playing ? w.t("stop") : w.t("play")} onClick=${play}><${Icon} name=${playing ? "stop" : "play"} size="26" /></button>
      <${Wave} peaks=${voice.peaks} />
      <span class="clock">${clock(voice.seconds)}</span>
      <button type="button" class="round" aria-label=${w.t("delete")} onClick=${desk.dropVoice}><${Icon} name="bin" /></button>
    </div>`;
  }
  const blocked = voice.state === "mic_blocked" || voice.state === "mic_missing";
  return html`<div class="talk">
    <button type="button" class=${cx("mic", voice.state === "asking" && "asking")} aria-label=${w.t("record")} onClick=${desk.record}><${Icon} name="mic" size="36" /></button>
    ${children}
  </div>
  ${(blocked || voice.state === "asking") && html`<p class="mic-note" role="status">${w.t(voice.state === "asking" ? "asking_mic" : voice.state)}</p>`}`;
}

const BARS = 34;
function Wave({ live, peaks = [] }) {
  const box = useRef(null);
  useEffect(() => {
    const bars = [...box.current.children];
    const show = (all) => bars.forEach((bar, i) => { bar.style.transform = `scaleY(${Math.max(0.06, all[i] || 0)})`; });
    if (!live) {
      // The whole recording, squeezed into the bars.
      show(bars.map((_, i) => { const from = Math.floor((i / BARS) * peaks.length); return Math.max(0, ...peaks.slice(from, Math.max(from + 1, Math.floor(((i + 1) / BARS) * peaks.length)))); }));
      return undefined;
    }
    let frame = 0;
    const draw = () => { const all = live(); show(bars.map((_, i) => all[all.length - BARS + i])); frame = requestAnimationFrame(draw); };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [live, peaks]);
  return html`<div class="wave" aria-hidden="true" ref=${box}>${Array.from({ length: BARS }, () => html`<i></i>`)}</div>`;
}

// What to show when there is nobody to call.
export function NoPhones({ w }) {
  return html`<div class="no-phones">
    <p>${w.t("no_phones")}</p>
    <a class="go" href="#/phones/new">${w.t("add_maid")}</a>
  </div>`;
}

// The alert on screen with everything worked out, redrawn each second while it's going.
export function useAlert(s, desk) {
  const alert = s.alert && readAlert(s.alert, desk.now());
  useTick(!!alert && !alert.settled);
  return alert;
}

export function stoppedText(s, w) {
  const { stopped, stoppedBy } = s.alert;
  return s.me && stoppedBy === s.me.name ? w.t("stopped_you", { time: w.time(stopped) }) : w.t("stopped_by", { name: stoppedBy, time: w.time(stopped) });
}

// Read out as it changes, so someone who can't see the screen follows along.
export function Spoken({ alert, s, w }) {
  const text = !alert ? "" : s.alert.stopped ? stoppedText(s, w)
    : [alert.answered && w.t("n_answered", { n: alert.answered }), alert.ringing && w.t("n_ringing", { n: alert.ringing }),
      alert.trouble.length && w.t("n_trouble", { n: alert.trouble.length })].filter(Boolean).join(". ") || w.t("waiting");
  return html`<p class="sr-only" role="status">${text}</p>`;
}
