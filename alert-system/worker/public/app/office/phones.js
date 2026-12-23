// Adding a phone, seeing how it's doing, and taking it away.
import { html, useEffect, useState } from "../core/ui.js";
import { Icon } from "../core/icons.js";
import { restingText } from "../core/parts.js";
import { Button, Field, Form, Page, QR, ShareButton, Sure, Trouble, useAction } from "./parts.js";

const NEEDED = ["notifications", "battery", "fullscreen", "dnd", "alarms"];
// These makers stop apps unless a second, hidden switch is on.
const STRICT = /^(zte|nubia|xiaomi|redmi|poco|oppo|vivo|realme|huawei|honor|oneplus|tecno|infinix)\b/i;

// Codes made on this page, by phone. They are only ever shown, never saved.
const codes = new Map();

export function Phones({ s, w, desk, route }) {
  const [id, what] = route;
  const phone = s.phones.find((p) => p.id === id);
  if (phone && what === "code") return html`<${Code} key=${id} s=${s} w=${w} desk=${desk} phone=${phone} />`;
  if (phone) return html`<${Phone} key=${id} s=${s} w=${w} desk=${desk} phone=${phone} />`;
  if (id === "new" || !s.phones.length) return html`<${Add} w=${w} desk=${desk} />`;
  return html`<${Page} w=${w} title=${w.t("phones")}>
    <ul class="rows">${s.phones.map((p) => html`<li><a class="row" href=${p.paired ? `#/phones/${p.id}` : `#/phones/${p.id}/code`}>
      <strong dir="auto">${p.name}</strong><span class=${p.line === "off" ? "bad" : ""}>${restingText(w, p)}</span></a></li>`)}</ul>
    <a class="btn" href="#/phones/new">${w.t("add_maid")}</a>
  <//>`;
}

function Add({ w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  return html`<${Page} w=${w} title=${w.t("add_maid")} back="#/">
    <${Form} onSubmit=${(input) => run(async () => {
      const made = await desk.api.call("POST", "/phones", { name: input.phone });
      codes.set(made.phone, made);
      await desk.refresh();
      location.hash = `#/phones/${made.phone}/code`;
    })}>
      <${Field} w=${w} id="phone" label=${w.t("phone_name")} hint=${w.t("phone_name_hint")} maxlength="40" autocomplete="off" />
      <p>${w.t("phone_iphone")}</p>
      <${Trouble} text=${error} />
      <${Button} type="submit" busy=${busy}>${w.t("get_code")}<//>
    <//>
  <//>`;
}

function Code({ s, w, desk, phone }) {
  const [made, setMade] = useState(codes.get(phone.id));
  const [before] = useState(phone.paired);
  const { busy, error, run } = useAction(w, desk);
  const fresh = made && made.expires > desk.now();

  useEffect(() => { desk.clearPaired(); }, []);
  // The news normally arrives by itself; ask now and then in case it can't.
  useEffect(() => { const timer = setInterval(() => desk.refresh(), 6000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    if ((phone.paired && !before) || s.justPaired === phone.id) { codes.delete(phone.id); location.replace(`#/phones/${phone.id}`); }
  }, [phone.paired, s.justPaired]);

  const renew = () => run(async () => { const next = await desk.api.call("POST", `/phones/${phone.id}/code`); codes.set(phone.id, next); setMade(next); });
  const link = made && `${location.origin}/pair#${made.code}`;
  return html`<${Page} w=${w} title=${w.t("set_up_phone", { name: phone.name })} back="#/">
    ${fresh ? html`
      <p>${w.t("code_type", { name: phone.name })}</p>
      <p class="code big letters" dir="ltr" aria-label=${made.code}>${[...made.code].map((c, i) => html`<b aria-hidden="true" key=${made.code + i} style=${{ animationDelay: `${i * 60}ms` }}>${c}</b>`)}</p>
      <p class="hint">${w.t("code_runs_out", { time: w.time(made.expires) })}</p>
      <p class="waiting" role="status">${w.t("waiting_phone", { name: phone.name })}</p>
      <section><h2>${w.t("no_app")}</h2><p>${w.t("no_app_text", { name: phone.name })}</p>
        <${QR} text=${link} label=${w.t("no_app_text", { name: phone.name })} />
        <div class="row-buttons"><${ShareButton} w=${w} link=${link} title="Edith Alert" label="send_link" /></div></section>`
    : html`${made && html`<p>${w.t("code_ran_out")}</p>`}<${Button} busy=${busy} onClick=${renew}>${w.t("new_code")}<//>`}
    <${Trouble} text=${error} />
  <//>`;
}

function Phone({ s, w, desk, phone }) {
  const { busy, error, run } = useAction(w, desk);
  const health = phone.health;
  const missing = health ? NEEDED.filter((k) => health[k] === false) : [];
  // Watch the switches being turned on.
  useEffect(() => { const timer = setInterval(() => desk.refresh(), 6000); return () => clearInterval(timer); }, []);
  const test = () => { desk.send("test", [phone.id], ""); location.hash = "#/"; };
  const state = !phone.paired ? w.t("not_paired_yet") : phone.old ? w.t("maybe_reachable") : phone.line === "off" ? w.t("last_seen", { time: w.when(phone.seen) }) : w.t("connected_now");
  return html`<${Page} w=${w} title=${phone.name} back="#/">
    ${s.justPaired === phone.id && html`<p class="joined" role="status"><${Icon} name="tick" size="30" />${w.t("connected_phone", { name: phone.name })}</p>`}
    <p class=${phone.line === "off" ? "bad" : ""}>${state}</p>
    ${phone.old && html`<p>${w.t("phone_old_text")}</p>`}
    ${phone.paired && !phone.old && phone.push === false && html`<p>${w.t("google_off")}</p>`}
    ${health && html`<section>
      <h2>${missing.length ? w.t("last_checks", { name: phone.name }) : w.t("checks_fine")}</h2>
      ${!!missing.length && html`<p>${w.t("last_checks_text")}</p>`}
      <ul class="rows checks">${[...NEEDED, "updates"].filter((k) => k in health).map((k) => html`<li class=${health[k] ? "ok" : k === "updates" ? "" : "missing"}>
        <strong>${w.t(`h_${k}`)}</strong><span>${w.t(health[k] ? "on" : k === "updates" ? "off" : "missing")}</span>
        ${!health[k] && html`<small>${w.t(`why_${k}`)}</small>`}</li>`)}</ul>
      ${STRICT.test(health.model || "") && html`<p class="heed">${w.t("autostart", { maker: health.model.split(" ")[0] })}</p>`}
    </section>`}
    ${phone.paired && html`<section>
      <p>${w.t("check_test_text")}</p>
      <${Button} onClick=${test}>${w.t("check_test")}<//>
    </section>`}
    <section>
      <${Form} onSubmit=${(input) => run(async () => { await desk.api.call("PATCH", `/phones/${phone.id}`, { name: input.phone }); await desk.refresh(); })}>
        <${Field} w=${w} id="phone" label=${w.t("rename")} value=${phone.name} maxlength="40" autocomplete="off" />
        <${Button} kind="line" type="submit" busy=${busy}>${w.t("save")}<//>
      <//>
      <div class="row-buttons">
        <a class="btn line" href=${`#/phones/${phone.id}/code`}>${w.t("new_code")}</a>
        <${Sure} w=${w} label=${w.t("remove_phone", { name: phone.name })} text=${w.t("remove_phone_sure", { name: phone.name })} busy=${busy}
          onYes=${() => run(async () => { await desk.api.call("DELETE", `/phones/${phone.id}`); location.hash = "#/"; await desk.refresh(); })} />
      </div>
    </section>
    <${Trouble} text=${error} />
  <//>`;
}

// /pair#CODE, opened on the phone that is going to ring.
export function Pair({ w, desk }) {
  const [code] = useState(() => decodeURIComponent(location.hash.slice(1)).toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 8));
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  const shown = code.length === 8 && `${code.slice(0, 4)}-${code.slice(4)}`;
  return html`<${Page} w=${w} title=${w.t("pair_title")} back=${null}>
    ${apple ? html`<p class="trouble">${w.t("pair_iphone")}</p>` : html`
      ${!android && html`<p class="trouble">${w.t("pair_elsewhere")}</p>`}
      <ol class="steps">
        <li><h2>${w.t("pair_download")}</h2><p>${w.t("pair_download_text")}</p>
          <a class="btn" href="https://github.com/IZUMI-CODER/Project-edith/releases/download/receiver-app/EdithAlert.apk">${w.t("pair_download")}</a></li>
        <li><h2>${w.t("pair_connect")}</h2><p>${w.t("pair_connect_text")}</p>
          ${shown && android && html`<a class="btn" href=${`edithalert://pair/${code}`}>${w.t("pair_connect")}</a>`}
          ${shown && html`<p>${w.t("pair_type")}</p><p class="code big" dir="ltr">${shown}</p>`}</li>
        <li><h2>${w.t("pair_allow")}</h2><p>${w.t("pair_allow_text")}</p></li>
      </ol>`}
    <ul class="notes"><li>${w.t("not_911")}</li></ul>
    <p class="foot"><a href="/privacy">${w.t("privacy")}</a>
      <button type="button" class="aside" lang=${w.lang === "ar" ? "en" : "ar"} onClick=${() => desk.setPrefs({ lang: w.lang === "ar" ? "en" : "ar" })}>${w.lang === "ar" ? "English" : "العربية"}</button></p>
  <//>`;
}
