// Unstyled pieces every interface uses, so messages, recording and trouble behave the same
// everywhere. Each interface's stylesheet gives them their looks.
import { html, useEffect, useRef, useState, useTick, cx } from "./ui.js";
import { readAlert } from "./status.js";
import { MAX_MESSAGE } from "./desk.js";

export function targetName(s, w, ids, key = "everyone") {
  const all = s.phones.filter((p) => p.paired);
  if (ids.length > 1 && ids.length === all.length) return w.t(key);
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
  return html`<a class="menu-link" href="#/menu">${w.t("menu")}</a>`;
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

export function Voice({ s, w, desk }) {
  const { voice } = s;
  const [playing, setPlaying] = useState(false);
  const player = useRef(null);
  useTick(voice.state === "recording", 500);
  useEffect(() => () => player.current?.pause(), []);

  const play = () => {
    if (playing) { player.current.pause(); setPlaying(false); return; }
    player.current = new Audio(voice.url);
    player.current.onended = () => setPlaying(false);
    player.current.play();
    setPlaying(true);
  };

  if (voice.state === "recording") {
    const n = Math.max(0, Math.floor((Date.now() - voice.since) / 1000));
    return html`<div class="voice recording">
      <button type="button" class="record" aria-pressed="true" onClick=${desk.stopRecording}>${w.t("stop_recording")}</button>
      <span class="voice-text">${w.t("recording", { n })}</span>
    </div>`;
  }
  if (voice.state === "ready") {
    return html`<div class="voice ready">
      <span class="voice-text">${w.t("voice_ready", { n: voice.seconds })}</span>
      <button type="button" class="voice-small" onClick=${play}>${playing ? w.t("stop") : w.t("play")}</button>
      <button type="button" class="voice-small" onClick=${desk.dropVoice}>${w.t("delete")}</button>
    </div>`;
  }
  const blocked = voice.state === "mic_blocked" || voice.state === "mic_missing";
  return html`<div class=${cx("voice", blocked && "blocked")}>
    ${voice.state !== "mic_missing" && html`<button type="button" class="record" aria-pressed="false" onClick=${desk.record}>${w.t("record")}</button>`}
    ${(blocked || voice.state === "asking") && html`<span class="voice-text" role="status">${w.t(voice.state === "asking" ? "asking_mic" : voice.state)}</span>`}
  </div>`;
}

// What to show when there is nobody to call.
export function NoPhones({ s, w }) {
  const owner = s.members.find((m) => m.owner);
  return html`<div class="no-phones">
    <p>${w.t("no_phones")}</p>
    ${s.me?.owner || !owner ? html`<a class="go" href="#/phones">${w.t("add_first")}</a>` : html`<p>${w.t("ask_owner", { name: owner.name })}</p>`}
  </div>`;
}

// The alert on screen with everything worked out, redrawn each second while it's going.
export function useAlert(s, desk) {
  const alert = s.alert && readAlert(s.alert, desk.now());
  useTick(!!alert && !alert.settled);
  return alert;
}

// Seconds until the emergency cover closes, or null when it's closed.
export function useCover(s) {
  useTick(!!s.armed, 250);
  return s.armed ? Math.max(1, Math.ceil((s.armed.until - Date.now()) / 1000)) : null;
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
