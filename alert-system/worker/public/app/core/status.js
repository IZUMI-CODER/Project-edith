// What can honestly be said about one phone. "Ringing" and "received" appear only if the
// phone itself said so; everything else is described as what we did, not what happened.

export const WAIT_FOR_PHONE_MS = 15_000;
// A phone that has the alert starts ringing within a second or two. If it still hasn't said
// so after this long, something on it is in the way.
export const WAIT_FOR_RING_MS = 20_000;

// tone: waiting | good | busy | bad | unsure. Faces choose how each looks, but the words
// are always shown too, so nothing depends on color.
export function readPhone(phone, now) {
  const { sent, direct, push } = phone;
  const lost = direct !== null && push !== null && direct !== "sent" && push !== "sent";

  if (phone.reply === "ok") return { key: "says_ok", tone: "good", at: phone.replied, done: true };
  if (phone.reply === "coming") return { key: "says_coming", tone: "good", at: phone.replied, done: true };
  if (phone.dismissed) return { key: "answered", tone: "good", at: phone.dismissed, done: true };
  if (phone.problem === "no_answer") return { key: "nobody_answered", tone: "bad", at: phone.ringing || phone.received, retry: true, done: true };
  if (phone.ringing) return { key: "ringing", tone: "busy", at: phone.ringing };
  if (phone.problem === "busy") return { key: "busy", tone: "bad", at: phone.received, retry: true, done: true };
  if (phone.problem) return { key: "could_not_ring", tone: "bad", at: phone.received, retry: true, done: true };
  if (phone.received && now - phone.received > WAIT_FOR_RING_MS) return { key: "never_rang", tone: "bad", at: phone.received, retry: true };
  if (phone.received) return { key: "received", tone: "waiting", at: phone.received };
  if (lost) return { key: "not_sent", tone: "bad", at: sent, retry: true, done: true };
  if (!phone.confirms) return { key: "old_app", tone: "unsure", at: sent, retry: true, done: true };
  if (now - sent < WAIT_FOR_PHONE_MS) return { key: "sent", tone: "waiting", at: sent };
  return { key: "no_response", tone: "bad", at: sent, retry: true };
}

// One line for the whole alert, worst news first.
export function readAlert(alert, now) {
  const phones = alert.phones.map((p) => ({ ...p, status: readPhone(p, now) }));
  const count = (...keys) => phones.filter((p) => keys.includes(p.status.key)).length;
  return {
    phones,
    ringing: count("ringing"),
    answered: count("says_ok", "says_coming", "answered"),
    trouble: phones.filter((p) => p.status.retry && p.status.key !== "old_app"),
    settled: !!alert.stopped || phones.every((p) => p.status.done),
  };
}
