// Everything an interface can do, in one place. The four interfaces draw this state and
// call these functions; none of them sends, arms, retries or records by itself.
import { Refused } from "./api.js";
import { createStore } from "./store.js";
import { inOrder, readPrefs } from "./prefs.js";
import { readAlert } from "./status.js";
import { canRecord, MAX_SECONDS, startRecording } from "./voice.js";

// How long an emergency stays one press away before the cover closes again.
export const ARMED_MS = 8000;
// Two presses closer together than this count as one, so a double tap can't send an
// emergency, and can't stop or close an alert the moment it appears.
export const SETTLE_MS = 500;
const KEEP_TRYING_MS = 2 * 60_000;
const SHOW_AGAIN_MS = 10 * 60_000;
const MAX_MESSAGE = 200;

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

export function createDesk(api, { cache, lang }) {
  const store = createStore({
    boot: "loading", // loading, signed-out, ready
    expired: false, // was signed in on this device, and isn't any more
    online: navigator.onLine !== false,
    me: null, family: null, members: [], phones: [],
    prefs: readPrefs(null, lang),
    chosen: null, // phone ids, or null for everyone
    message: "",
    voice: { state: "idle" },
    armed: null, // { until, phones }
    sending: null, // { kind, phones, since, stuck }
    alert: null, // the one on screen
    others: null, // someone else's alert that is still going
    problem: null, // a word key to show, or null
    recovery: null, // { code, next, replaces }: shown once, only ever in memory
    justPaired: null, // the phone that has just used its code
    skew: 0,
  });
  const { get, set } = store;
  let saving = null;
  const now = () => Date.now() + get().skew;

  // ---- who's here ----

  function take(answer) {
    if (answer.now) set({ skew: answer.now - Date.now() });
    return answer;
  }

  function signedOut(expired, onPurpose = false) {
    cache.clear(onPurpose);
    stopListening();
    set({ boot: "signed-out", expired, me: null, family: null, members: [], phones: [], alert: null, others: null, sending: null, armed: null });
  }

  function showFamily(data) {
    // A change to the look that hasn't reached the server yet wins over what it sent.
    if (saving) data = { ...data, me: { ...data.me, prefs: get().prefs } };
    set((s) => ({
      boot: "ready", expired: false, me: data.me, family: data.family, members: data.members,
      phones: inOrder(data.phones, readPrefs(data.me.prefs, s.prefs.lang).order),
      prefs: readPrefs(data.me.prefs, s.prefs.lang),
      chosen: s.chosen && s.chosen.filter((id) => data.phones.some((p) => p.id === id && p.paired)),
    }));
  }

  async function refresh() {
    try {
      const data = take(await api.call("GET", "/me"));
      showFamily(data);
      cache.write({ me: data.me, family: data.family, members: data.members, phones: data.phones });
      for (const alert of [...(data.alerts || [])].reverse()) news(alert, true);
      startListening();
      set({ online: true });
    } catch (e) {
      if (e instanceof Refused && e.status === 401) return signedOut(!!get().me);
      if (!(e instanceof Refused)) set({ online: false });
      // Nothing cached and nothing from the server: say so, and keep trying.
      if (get().boot === "loading") set({ boot: "unreachable" });
    }
  }

  // Opens on what this device last saw, so an alert can be sent before the server has
  // even answered.
  function start() {
    const last = cache.read();
    if (last?.me) showFamily(last);
    window.addEventListener("online", () => { set({ online: true }); refresh(); });
    window.addEventListener("offline", () => set({ online: false }));
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refresh(); });
    setInterval(() => { if (["unreachable"].includes(get().boot) || !get().online) refresh(); }, 5000);
    return refresh();
  }

  // Signing in, joining and creating a family all end here.
  async function enter(path, input) {
    const answer = await api.call("POST", path, input, 20_000);
    await refresh();
    return answer;
  }

  // ---- live updates ----

  // A quick phone can confirm before the server has finished answering "send", so the news
  // arrives first and the answer is already old. Whichever was written later counts.
  const latest = new Map();
  function newest({ now: at, alert }) {
    const known = latest.get(alert.id);
    if (known && known.at >= at) return known.alert;
    latest.set(alert.id, { at, alert });
    return alert;
  }

  let hangUp = null;
  let live = false;
  const closed = new Set(cache.readDone()); // alerts this person is done looking at

  function startListening() {
    hangUp ??= api.listen((message) => {
      if (message.type === "alert") { take(message); latest.set(message.alert.id, { at: message.now, alert: message.alert }); news(message.alert); }
      if (message.type === "family") { if (message.paired) set({ justPaired: message.paired }); refresh(); }
      if (message.type === "signed-out") signedOut(true);
    }, (open) => { live = open; });
  }

  function stopListening() {
    hangUp?.();
    hangUp = null;
    live = false;
  }

  function news(alert, onArrival = false) {
    const s = get();
    if (s.alert?.id === alert.id) return set({ alert });
    if (closed.has(alert.id)) return undefined;
    const going = !alert.stopped && now() - alert.at < SHOW_AGAIN_MS && !readAlert(alert, now()).settled;
    if (alert.senderId === s.me?.id) {
      // Reopened the page in the middle of an alert: pick it up where it was.
      if (onArrival && going && !s.sending && !s.alert) set({ alert });
    } else {
      set({ others: going ? alert : s.others?.id === alert.id ? null : s.others });
    }
    return undefined;
  }

  // If live updates are blocked or down, ask instead.
  setInterval(async () => {
    const { alert } = get();
    if (live || !alert || readAlert(alert, now()).settled || document.visibilityState !== "visible") return;
    try {
      news(take(await api.call("GET", `/alerts/${alert.id}`)).alert);
    } catch {
      // the next round will try again
    }
  }, 2500);

  // ---- who to call ----

  const paired = () => get().phones.filter((p) => p.paired);
  const recipients = () => {
    const { chosen } = get();
    return chosen ? paired().filter((p) => chosen.includes(p.id)) : paired();
  };

  function choose(ids) {
    const all = paired();
    disarm();
    set({ chosen: ids === null || ids.length === all.length ? null : ids, problem: null });
  }

  function toggle(id) {
    const now_ = recipients().map((p) => p.id);
    choose(now_.includes(id) ? now_.filter((x) => x !== id) : [...now_, id]);
  }

  // ---- sending ----

  let cover = null;
  let opened = 0;
  const tooSoon = () => Date.now() - opened < SETTLE_MS;

  // First press on Emergency: lifts the cover. Nothing is sent.
  function arm(phones = recipients()) {
    if (get().sending) return;
    if (!phones.length) { set({ problem: "choose_someone" }); return; }
    clearTimeout(cover);
    set({ armed: { at: Date.now(), until: Date.now() + ARMED_MS, phones: phones.map((p) => p.id) }, problem: null });
    cover = setTimeout(disarm, ARMED_MS);
  }

  function disarm() {
    clearTimeout(cover);
    if (get().armed) set({ armed: null });
  }

  // Second press: sends.
  function fire() {
    const { armed } = get();
    if (!armed || Date.now() - armed.at < SETTLE_MS) return undefined;
    return send("emergency", armed.phones);
  }

  async function send(kind, ids = recipients().map((p) => p.id), words = get().message) {
    if (get().sending) return;
    if (!ids.length) { set({ problem: paired().length ? "choose_someone" : "no_phones" }); return; }
    disarm();
    const attempt = { kind, phones: ids, since: Date.now(), stuck: false };
    set({ sending: attempt, problem: null, alert: null });
    if (get().voice.state === "recording") await stopRecording();
    const { voice } = get();
    // Give the recording a moment to land first. Never hold the alert for it.
    if (voice.uploading) await Promise.race([voice.uploading, sleep(kind === "emergency" ? 1500 : 4000)]);
    const order = {
      id: crypto.randomUUID(), kind, phones: ids, message: words.trim().slice(0, MAX_MESSAGE),
      ...(voice.state === "ready" && kind !== "test" && { voice: voice.id }),
    };
    while (get().sending === attempt || get().sending?.since === attempt.since) {
      try {
        const alert = newest(take(await api.call("POST", "/alerts", order)));
        opened = Date.now();
        set({ sending: null, alert, message: "", problem: null, online: true });
        if (order.voice) dropVoice();
        return;
      } catch (e) {
        if (e instanceof Refused && e.status === 401) { set({ sending: null }); signedOut(true); return; }
        if (e instanceof Refused && e.status < 500) { set({ sending: null, problem: e.reason }); refresh(); return; }
        if (Date.now() - attempt.since > KEEP_TRYING_MS) { set({ sending: null, problem: "gave_up" }); return; }
        if (get().sending?.since !== attempt.since) return;
        set((s) => ({ sending: { ...s.sending, stuck: true } }));
        await sleep(1500);
      }
    }
  }

  function giveUp() {
    set({ sending: null });
  }

  async function act(path, input, whenLost) {
    const { alert } = get();
    if (!alert) return;
    try {
      set({ problem: null });
      const answer = take(await api.call("POST", `/alerts/${alert.id}/${path}`, input, 20_000));
      if (get().alert?.id === answer.alert.id) set({ alert: newest(answer) });
    } catch (e) {
      if (e instanceof Refused && e.status === 401) signedOut(true);
      else set({ problem: e instanceof Refused ? e.reason : whenLost });
    }
  }

  const retry = (ids) => act("retry", { phones: ids }, "retry_lost");
  const stop = () => (tooSoon() ? undefined : act("stop", {}, "stop_lost"));
  function close() {
    if (tooSoon()) return;
    if (get().alert) { closed.add(get().alert.id); cache.writeDone([...closed]); }
    set({ alert: null, problem: null });
  }
  const watch = (alert) => set({ alert, others: null });

  // ---- voice ----

  let recorder = null;
  let clockStop = null;

  async function record() {
    if (["asking", "recording"].includes(get().voice.state)) return;
    dropVoice();
    if (!canRecord()) { set({ voice: { state: "mic_missing" } }); return; }
    set({ voice: { state: "asking" } });
    try {
      recorder = await startRecording();
    } catch (e) {
      set({ voice: { state: e.message === "mic_missing" ? "mic_missing" : "mic_blocked" } });
      return;
    }
    set({ voice: { state: "recording", since: Date.now() } });
    clockStop = setTimeout(stopRecording, MAX_SECONDS * 1000);
  }

  async function stopRecording() {
    const { voice } = get();
    if (voice.state !== "recording") return;
    clearTimeout(clockStop);
    const seconds = Math.max(1, Math.round((Date.now() - voice.since) / 1000));
    const mine = recorder;
    recorder = null;
    const blob = await mine.stop();
    const id = crypto.randomUUID();
    // Upload right away, so it's usually there before Send is pressed.
    const uploading = upload(id, blob);
    set({ voice: { state: "ready", id, seconds, url: URL.createObjectURL(blob), uploading } });
  }

  async function upload(id, blob) {
    for (let n = 0; n < 6; n++) {
      try {
        await api.putVoice(id, blob);
        return;
      } catch (e) {
        if (e instanceof Refused && e.status < 500) return;
        await sleep(1500 * (n + 1));
      }
    }
  }

  function dropVoice() {
    clearTimeout(clockStop);
    recorder?.cancel();
    recorder = null;
    const { voice } = get();
    if (voice.url) URL.revokeObjectURL(voice.url);
    set({ voice: { state: "idle" } });
  }

  // ---- how it looks ----

  function setPrefs(change) {
    const prefs = readPrefs({ ...get().prefs, ...change }, get().prefs.lang);
    set((s) => ({ prefs, phones: inOrder(s.phones, prefs.order) }));
    cache.writeLook(prefs);
    if (!get().me) return;
    set((s) => ({ me: { ...s.me, prefs } }));
    clearTimeout(saving);
    saving = setTimeout(async () => {
      const mine = saving;
      await api.call("PUT", "/me/prefs", { prefs }).catch(() => {});
      if (saving === mine) saving = null;
    }, 500);
  }

  const setLook = (change) => {
    const { prefs } = get();
    setPrefs({ looks: { ...prefs.looks, [prefs.face]: { ...prefs.looks[prefs.face], ...change } } });
  };

  return {
    ...store, api, now, start, refresh, enter, signedOut, leave: () => signedOut(false, true),
    paired, recipients, choose, toggle,
    arm, disarm, fire, send, giveUp, retry, stop, close, watch,
    record, stopRecording, dropVoice,
    setMessage: (message) => set({ message: message.slice(0, MAX_MESSAGE), problem: null }),
    setPrefs, setLook,
    showRecovery: (code, next, replaces = false) => set({ recovery: code && { code, next, replaces } }),
    clearPaired: () => set({ justPaired: null }),
  };
}

export { MAX_MESSAGE };
