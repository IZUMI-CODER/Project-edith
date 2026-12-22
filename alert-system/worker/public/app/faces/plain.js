// Plain: one question at a time, in letters you can read across the room. The buttons are
// road signs: solid color, white lettering, an arrow if there's more to come.
import { html, cx, useEffect, useFocusOnMount, useState } from "../core/ui.js";
import { MenuLink, MessageBox, NoPhones, Notice, OtherAlert, Quick, Spoken, Voice, statusText, stoppedText, targetName, useAlert, useCover } from "../core/parts.js";

export default function Plain({ s, w, desk }) {
  const alert = useAlert(s, desk);
  useCover(s);
  const [step, setStep] = useState("who");
  const phones = desk.paired();
  const one = phones.length === 1;
  const chosen = desk.recipients().map((p) => p.id);
  const at = s.sending ? "sending" : alert ? "result" : s.armed ? "sure" : step;

  // With one phone there's nothing to choose.
  useEffect(() => { if (one && step === "who") setStep("what"); }, [one, step]);
  const again = () => { desk.close(); desk.choose(null); setStep(one ? "what" : "who"); };

  let screen;
  if (!phones.length) screen = html`<${Question} text=${w.t("no_phones")} /><${NoPhones} s=${s} w=${w} />`;
  else if (at === "who") {
    screen = html`<${Question} text=${w.t("who")} />
      <div class="signs">
        <${Sign} text=${w.t("everyone")} onClick=${() => { desk.choose(null); setStep("what"); }} />
        ${phones.map((p) => html`<${Sign} text=${p.name} onClick=${() => { desk.choose([p.id]); setStep("what"); }} />`)}
      </div>`;
  } else if (at === "what") {
    screen = html`<${Question} text=${targetName(s, w, chosen)} />
      <div class="signs fill">
        <${Sign} text=${w.t("come")} go onClick=${() => desk.send("call")} />
        <${Sign} text=${w.t("emergency")} red onClick=${() => desk.arm()} />
      </div>
      <div class="extras">
        ${s.message || s.voice.state === "ready" ? html`<p class="attached" dir="auto">${s.message || w.t("voice_ready", { n: s.voice.seconds })}</p>` : null}
        <button type="button" class="aside" onClick=${() => setStep("say")}>${w.t("message_hint")}</button>
        <button type="button" class="aside" onClick=${() => desk.send("test")}>${w.t("test")}</button>
        ${!one && html`<button type="button" class="aside" onClick=${() => setStep("who")}>${w.t("go_back")}</button>`}
      </div>`;
  } else if (at === "say") {
    screen = html`<${Question} text=${w.t("message")} />
      <${Voice} s=${s} w=${w} desk=${desk} />
      <${MessageBox} s=${s} w=${w} desk=${desk} />
      <${Quick} s=${s} w=${w} desk=${desk} limit=${4} />
      <div class="signs end"><${Sign} text=${w.t("done")} onClick=${async () => { await desk.stopRecording(); setStep("what"); }} /></div>`;
  } else if (at === "sure") {
    screen = html`<${Question} text=${w.t("sure", { name: targetName(s, w, s.armed.phones, "everyone_in") })} />
      <div class="signs"><button type="button" class="sign send" onClick=${desk.fire}><span>${w.t("send_now")}</span></button></div>
      <div class="signs end"><button type="button" class="sign white" onClick=${desk.disarm}><span>${w.t("go_back")}</span></button></div>`;
  } else if (at === "sending") {
    screen = html`<${Question} text=${w.t("sending")} />`;
  } else {
    screen = html`<${Result} s=${s} w=${w} desk=${desk} alert=${alert} again=${again} />`;
  }

  return html`<main class=${cx("plain", at === "sure" && "red-room", s.alert?.kind === "test" && at === "result" && "test-room")}
      onKeyDown=${(e) => { if (e.key === "Escape") desk.disarm(); }}>
    ${["who", "what", "result"].includes(at) && html`<${MenuLink} w=${w} />`}
    <${Notice} s=${s} w=${w} desk=${desk} />
    ${at === "who" && html`<${OtherAlert} s=${s} w=${w} desk=${desk} />`}
    <${Spoken} alert=${alert} s=${s} w=${w} />
    <div class="screen" key=${at}>${screen}</div>
  </main>`;
}

function Question({ text }) {
  const ref = useFocusOnMount();
  return html`<h1 class="question" tabindex="-1" dir="auto" ref=${ref}>${text}</h1>`;
}

function Sign({ text, onClick, red, go }) {
  return html`<button type="button" class=${cx("sign", red && "red", go && "go")} onClick=${onClick}>
    <span dir="auto">${text}</span>
    ${!go && !red && html`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 12.5h12V5l12 11-12 11v-7.500H4z" /></svg>`}
  </button>`;
}

function Result({ s, w, desk, alert, again }) {
  const single = alert.phones.length === 1 && alert.phones[0];
  const sentence = { ringing: "is_ringing", received: "is_received", sent: "is_sent" }[single?.status?.key];
  const title = s.alert.stopped ? stoppedText(s, w)
    : single ? (sentence ? w.t(sentence, { name: single.name }) : `${single.name}: ${statusText(w, single)}`)
    : w.t(`kind_${s.alert.kind}`);
  const retryable = alert.trouble.map((p) => p.id);
  return html`<${Question} text=${title} />
    ${s.alert.kind === "test" && html`<p class="test-note">${w.t("test_note")}</p>`}
    ${!single && html`<ul class="results">${alert.phones.map((p) => html`<li data-tone=${p.status.tone}>
      <strong dir="auto">${p.name}</strong><span>${statusText(w, p)}</span></li>`)}</ul>`}
    <div class="signs end">
      ${!s.alert.stopped && !!retryable.length && html`<button type="button" class="sign white" onClick=${() => desk.retry(retryable)}><span>${single ? w.t("retry") : w.t("retry_all")}</span></button>`}
      ${!s.alert.stopped && html`<button type="button" class="sign red" onClick=${desk.stop}><span>${w.t("stop_all")}</span></button>`}
      <button type="button" class="sign" onClick=${again}><span>${w.t("done")}</span></button>
    </div>`;
}
