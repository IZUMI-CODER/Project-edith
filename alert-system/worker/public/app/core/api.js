// Talking to the server. Every failure is one of two kinds: Refused (the server answered
// no, with a reason) or Unreachable (no internet, or no answer in time).

export class Refused extends Error {
  constructor(status, reason, details = {}) {
    super(reason);
    this.status = status;
    this.reason = reason;
    this.details = details;
  }
}

export class Unreachable extends Error {}

async function request(path, options, ms) {
  const quit = new AbortController();
  const timer = setTimeout(() => quit.abort(), ms);
  let response;
  try {
    response = await fetch(`/api/v1${path}`, { ...options, signal: quit.signal, credentials: "same-origin", cache: "no-store" });
    const body = await response.json();
    if (response.ok) return body;
    throw new Refused(response.status, body.error || "server_trouble", body);
  } catch (e) {
    if (e instanceof Refused) throw e;
    // A hotel or airport sign-in page answers with a web page instead of JSON.
    if (response && response.status >= 500) throw new Refused(response.status, "server_trouble");
    throw new Unreachable(String(e));
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  call(method, path, input, ms = 12_000) {
    return request(path, method === "GET" ? { method } : {
      method, headers: { "content-type": "application/json" }, body: JSON.stringify(input ?? {}),
    }, ms);
  },

  putVoice(id, blob) {
    return request(`/voice/${id}`, { method: "PUT", headers: { "content-type": blob.type }, body: blob }, 60_000);
  },

  // Live news from the family. Calls back with each message; returns a way to stop.
  listen(onNews, onState) {
    let socket;
    let stopped = false;
    let tries = 0;
    let timer;
    const open = () => {
      if (stopped) return;
      socket = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/v1/live`);
      socket.onopen = () => { tries = 0; onState(true); };
      socket.onmessage = (e) => onNews(JSON.parse(e.data));
      socket.onclose = (e) => {
        onState(false);
        if (e.code === 4001) onNews({ type: "signed-out" });
        if (!stopped) timer = setTimeout(open, Math.min(30_000, 1000 * 2 ** tries++));
      };
    };
    const wake = () => {
      if (document.visibilityState === "visible" && socket?.readyState > 1) { clearTimeout(timer); tries = 0; open(); }
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    open();
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      socket?.close();
    };
  },
};
