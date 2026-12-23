// Menu, your account, past alerts.
import { html, useEffect, useState } from "../core/ui.js";
import { Refused } from "../core/api.js";
import { readPhone } from "../core/status.js";
import { Button, Field, Form, Link, Page, Sure, Trouble, explain, useAction } from "./parts.js";

export function Menu({ w }) {
  return html`<${Page} w=${w} title=${w.t("menu")} back="#/">
    <ul class="rows menu">${[["phones", "phones"], ["look", "settings"], ["stats", "stats"], ["history", "history"], ["you", "account"]].map(([to, label]) => html`<li><a class="row" href=${`#/${to}`}><strong>${w.t(label)}</strong></a></li>`)}
      <li><a class="row" href="/privacy"><strong>${w.t("privacy")}</strong></a></li></ul>
    <p class="hint">${w.t("not_911")}</p>
  <//>`;
}

const joinLink = (token) => `${location.origin}/join#${token}`;

export function You({ s, w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  const [saved, setSaved] = useState(false);
  const [made, setMade] = useState(null);
  const leave = () => run(async () => { await desk.api.call("DELETE", "/me/session"); desk.leave(); location.hash = "#/"; });
  const apple = /iPhone|iPad/.test(navigator.userAgent);
  return html`<${Page} w=${w} title=${w.t("account")}>
    <section><h2>${w.t("your_password")}</h2>
      ${!s.me.hasPassword && html`<p>${w.t("no_password")}</p>`}
      <${Form} onSubmit=${(input) => run(async () => { await desk.api.call("PUT", "/me/password", { current: input["current-password"], password: input["new-password"] }); setSaved(true); await desk.refresh(); })}>
        <input class="sr-only" tabindex="-1" aria-hidden="true" autocomplete="username" value=${s.me.name} readonly />
        ${s.me.hasPassword && html`<${Field} w=${w} id="current-password" type="password" label=${w.t("current_password")} autocomplete="current-password" />`}
        <${Field} w=${w} id="new-password" type="password" label=${w.t("new_password")} hint=${w.t("password_hint")} autocomplete="new-password" />
        <${Button} kind="line" type="submit" busy=${busy}>${w.t(s.me.hasPassword ? "change_password" : "set_password")}<//>
        ${saved && html`<p role="status">${w.t("password_saved")}</p>`}
      <//>
      ${s.family.oldPassword && s.family.oldPassword !== "closed" && html`<p>${w.t("old_password_on")}</p>
        <${Button} kind="line" busy=${busy} onClick=${() => run(async () => { await desk.api.call("DELETE", "/family/old-password"); await desk.refresh(); })}>${w.t("old_password_off")}<//>`}
      <p>${w.t("new_recovery_text")}</p>
      <${Button} kind="line" busy=${busy} onClick=${() => run(async () => desk.showRecovery((await desk.api.call("POST", "/family/recovery")).recovery, "#/you", true))}>${w.t("new_recovery")}<//></section>
    <${Trouble} text=${error} />
    <section><h2>${w.t("add_device")}</h2><p>${w.t("add_device_text")}</p>
      ${made ? html`<${Link} w=${w} link=${joinLink(made.token)} until=${made.expires} title="Edith Alert" />`
        : html`<${Button} kind="line" busy=${busy} onClick=${() => run(async () => setMade(await desk.api.call("POST", "/links", { member: s.me.id })))}>${w.t("make_link")}<//>`}</section>
    <section><h2>${w.t("home_screen")}</h2><p>${w.t(apple ? "home_ios" : "home_other")}</p></section>
    <section><h2>${w.t("devices")}</h2>
      <ul class="rows">${s.me.devices.map((d) => html`<li><div class="row"><strong dir="auto">${d.label}</strong><span>${d.current ? w.t("this_device") : w.when(d.seen)}</span>
        ${!d.current && html`<button type="button" class="aside" onClick=${() => run(async () => { await desk.api.call("DELETE", `/devices/${d.id}`); await desk.refresh(); })}>${w.t("sign_out_there")}</button>`}</div></li>`)}</ul>
      ${s.me.hasPassword ? html`<${Button} kind="line" busy=${busy} onClick=${leave}>${w.t("sign_out_here")}<//>`
        : html`<${Sure} w=${w} label=${w.t("sign_out_here")} text=${w.t("sign_out_sure")} confirm=${w.t("sign_out")} busy=${busy} onYes=${leave} />`}</section>
    <section><h2>${w.t("delete_all")}</h2><p>${w.t("delete_all_text", { word: w.t("delete_word") })}</p>
      <${Form} onSubmit=${(input) => run(async () => {
        if ((input.confirm || "").trim().toLowerCase() !== w.t("delete_word")) throw new Refused(400, "delete_mismatch");
        await desk.api.call("DELETE", "/family", { name: s.family.name });
        desk.leave();
        location.hash = "#/";
      })}>
        <${Field} w=${w} id="confirm" label=${w.t("type_word", { word: w.t("delete_word") })} autocomplete="off" autocapitalize="none" />
        <${Button} kind="danger" type="submit" busy=${busy}>${w.t("delete_for_good")}<//>
      <//></section>
  <//>`;
}

export function History({ s, w, desk }) {
  const [page, setPage] = useState(null);
  const { busy, error, run } = useAction(w, desk);
  const [lost, setLost] = useState(null);
  const load = async (before) => {
    try {
      const got = await desk.api.call("GET", `/alerts${before ? `?before=${before}` : ""}`);
      setPage((had) => ({ alerts: before ? [...had.alerts, ...got.alerts] : got.alerts, more: got.more }));
    } catch (e) { setLost(explain(w, e)); }
  };
  useEffect(() => { load(); }, []);
  const days = Object.groupBy ? Object.groupBy(page?.alerts || [], (a) => w.day(a.at)) : (page?.alerts || []).reduce((all, a) => { (all[w.day(a.at)] ||= []).push(a); return all; }, {});
  return html`<${Page} w=${w} title=${w.t("history")}>
    <p>${w.t("history_text")}</p>
    <${Trouble} text=${lost || error} />
    ${!page && !lost && html`<p role="status">${w.t("loading")}</p>`}
    ${page && !page.alerts.length && html`<p>${w.t("history_none")}</p>`}
    ${Object.entries(days).map(([day, alerts]) => html`<section><h2>${day}</h2><ul class="log">${alerts.map((a) => html`<li data-kind=${a.kind}>
      <p><time>${w.time(a.at)}</time> <strong>${w.t(`kind_${a.kind}`)}</strong> ${w.t("from", { name: a.sender })}${a.voice ? `${w.comma}${w.t("with_voice")}` : ""}</p>
      ${a.message && html`<p class="said" dir="auto">${a.message}</p>`}
      <ul>${a.phones.map((p) => html`<li><span dir="auto">${p.name}</span>: ${w.t(readPhone(p, desk.now()).key)}</li>`)}</ul>
    </li>`)}</ul></section>`)}
    ${page?.more && html`<${Button} kind="line" onClick=${() => load(page.alerts.at(-1).at)}>${w.t("older")}<//>`}
    ${!!page?.alerts.length && html`<${Sure} w=${w} label=${w.t("clear_history")} text=${w.t("clear_history_sure")} busy=${busy}
      onYes=${() => run(async () => { await desk.api.call("DELETE", "/alerts"); await load(); })} />`}
  <//>`;
}
