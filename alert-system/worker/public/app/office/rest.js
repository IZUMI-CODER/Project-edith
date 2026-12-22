// Menu, people, you and your devices, family, past alerts.
import { html, useEffect, useState } from "../core/ui.js";
import { readPhone } from "../core/status.js";
import { Button, Field, Form, Link, Page, Sure, Trouble, explain, useAction } from "./parts.js";

export function Menu({ s, w }) {
  const broken = s.phones.filter((p) => p.health && ["notifications", "battery"].some((k) => p.health[k] === false)).length;
  const items = [
    ["look", w.t("settings")], ["phones", w.t("phones"), broken ? w.t("needs_fixing", { n: broken }) : null], ["people", w.t("people")],
    ["history", w.t("history")], ["you", w.t("account")], ["family", w.t("family")],
  ];
  return html`<${Page} w=${w} title=${w.t("menu")} back="#/">
    ${s.family.needsOwner && html`<p class="heed">${w.t("claim_banner")} <a href="#/claim">${w.t("claim_title")}</a></p>`}
    <ul class="rows menu">${items.map(([to, label, note]) => html`<li><a class="row" href=${`#/${to}`}><strong>${label}</strong>${note && html`<span class="bad">${note}</span>`}</a></li>`)}
      <li><a class="row" href="/privacy"><strong>${w.t("privacy")}</strong></a></li></ul>
    <p class="hint">${w.t("not_911")}</p>
  <//>`;
}

export function Claim({ w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  const [mine, setMine] = useState(false);
  return html`<${Page} key=${mine} w=${w} title=${w.t("claim_title")} back="#/">
    <p>${w.t(mine ? "claim_password" : "claim_text")}</p>
    ${!mine ? html`<div class="stack"><${Button} onClick=${() => setMine(true)}>${w.t("claim")}<//><a class="btn line" href="#/">${w.t("claim_not")}</a></div>`
    : html`<${Form} onSubmit=${(input) => run(async () => { const { recovery } = await desk.enter("/owner", { password: input.password }); desk.showRecovery(recovery, "#/phones"); })}>
        <${Field} w=${w} id="password" type="password" label=${w.t("password")} hint=${w.t("password_hint")} autocomplete="new-password" />
        <${Trouble} text=${error} />
        <${Button} type="submit" busy=${busy}>${w.t("save")}<//>
      <//>`}
  <//>`;
}

export function People({ s, w, desk, route }) {
  const person = s.members.find((m) => m.id === route[0]);
  if (person && s.me.owner && person.id !== s.me.id) return html`<${Person} key=${person.id} w=${w} desk=${desk} person=${person} />`;
  if (route[0] === "new" && s.me.owner) return html`<${Invite} w=${w} desk=${desk} s=${s} />`;
  const owners = s.members.filter((m) => m.owner).length;
  return html`<${Page} w=${w} title=${w.t("people")}>
    <p>${w.t("people_text")}</p>
    <ul class="rows">${s.members.map((m) => {
      const text = html`<strong dir="auto">${m.name}</strong><span>${[m.owner && w.t("owner"), m.id === s.me.id && w.t("you")].filter(Boolean).join(w.comma)}</span>`;
      return html`<li>${s.me.owner && m.id !== s.me.id ? html`<a class="row" href=${`#/people/${m.id}`}>${text}</a>` : html`<div class="row">${text}</div>`}</li>`;
    })}</ul>
    ${s.me.owner && html`<a class="btn" href="#/people/new">${w.t("invite")}</a>`}
    ${s.me.owner && owners === 1 && html`<p>${w.t("second_owner")}</p>`}
  <//>`;
}

const joinLink = (token) => `${location.origin}/join#${token}`;

function Invite({ s, w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  const [made, setMade] = useState(null);
  return html`<${Page} key=${!!made} w=${w} title=${w.t(made ? "link_ready" : "invite")} back="#/people">
    <p>${w.t("invite_text")}</p>
    ${made ? html`<${Link} w=${w} link=${joinLink(made.token)} until=${made.expires} title=${s.family.name} />`
    : html`<${Form} onSubmit=${(input) => run(async () => setMade(await desk.api.call("POST", "/links", { owner: input.owner === "on" })))}>
        <label class="tick"><input type="checkbox" name="owner" /><span>${w.t("invite_owner")}</span></label>
        <${Trouble} text=${error} />
        <${Button} type="submit" busy=${busy}>${w.t("make_link")}<//>
      <//>`}
  <//>`;
}

function Person({ w, desk, person }) {
  const { busy, error, run } = useAction(w, desk);
  const [made, setMade] = useState(null);
  const change = (input) => run(async () => { await desk.api.call("PATCH", `/members/${person.id}`, input); await desk.refresh(); });
  return html`<${Page} w=${w} title=${person.name} back="#/people">
    ${person.owner && html`<p>${w.t("owner")}</p>`}
    <section>${made ? html`<p>${w.t("invite_text")}</p><${Link} w=${w} link=${joinLink(made.token)} until=${made.expires} title="Edith Alert" />`
      : html`<${Button} busy=${busy} onClick=${() => run(async () => setMade(await desk.api.call("POST", "/links", { member: person.id })))}>${w.t("new_link_for", { name: person.name })}<//>`}</section>
    <section><${Form} onSubmit=${(input) => change({ name: input.name })}>
      <${Field} w=${w} id="name" label=${w.t("rename")} value=${person.name} maxlength="40" autocomplete="off" />
      <${Button} kind="line" type="submit" busy=${busy}>${w.t("save")}<//>
    <//></section>
    <div class="row-buttons">
      <${Button} kind="line" busy=${busy} onClick=${() => change({ owner: !person.owner })}>${w.t(person.owner ? "stop_owner" : "make_owner")}<//>
      <${Sure} w=${w} label=${w.t("remove_person", { name: person.name })} text=${w.t("remove_person_sure", { name: person.name })} busy=${busy}
        onYes=${() => run(async () => { await desk.api.call("DELETE", `/members/${person.id}`); location.hash = "#/people"; await desk.refresh(); })} />
    </div>
    <${Trouble} text=${error} />
  <//>`;
}

export function You({ s, w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  const [saved, setSaved] = useState(false);
  const [made, setMade] = useState(null);
  const leave = () => run(async () => { await desk.api.call("DELETE", "/me/session"); desk.leave(); location.hash = "#/"; });
  const apple = /iPhone|iPad/.test(navigator.userAgent);
  return html`<${Page} w=${w} title=${w.t("account")}>
    <dl class="codes"><dt>${w.t("your_name")}</dt><dd dir="auto">${s.me.name}</dd><dt>${w.t("family_code")}</dt><dd class="code" dir="ltr">${s.family.code}</dd></dl>
    <section><h2>${w.t("your_password")}</h2>
      ${!s.me.hasPassword && html`<p>${w.t("no_password")}</p>`}
      <${Form} onSubmit=${(input) => run(async () => { await desk.api.call("PUT", "/me/password", { current: input["current-password"], password: input["new-password"] }); setSaved(true); await desk.refresh(); })}>
        <input class="sr-only" tabindex="-1" aria-hidden="true" autocomplete="username" value=${s.me.name} readonly />
        ${s.me.hasPassword && html`<${Field} w=${w} id="current-password" type="password" label=${w.t("current_password")} autocomplete="current-password" />`}
        <${Field} w=${w} id="new-password" type="password" label=${w.t("new_password")} hint=${w.t("password_hint")} autocomplete="new-password" />
        <${Button} kind="line" type="submit" busy=${busy}>${w.t(s.me.hasPassword ? "change_password" : "set_password")}<//>
        ${saved && html`<p role="status">${w.t("password_saved")}</p>`}
      <//></section>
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
  <//>`;
}

export function FamilyPage({ s, w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  if (!s.me.owner) return html`<${Page} w=${w} title=${s.family.name}><p>${w.t("owners_only")}</p><//>`;
  const save = (input) => run(async () => { await desk.api.call("PATCH", "/family", input); await desk.refresh(); });
  return html`<${Page} w=${w} title=${w.t("family")}>
    <${Form} onSubmit=${(input) => save({ name: input.family })}>
      <${Field} w=${w} id="family" label=${w.t("rename_family")} value=${s.family.name} maxlength="40" autocomplete="off" />
      <${Button} kind="line" type="submit" busy=${busy}>${w.t("save")}<//>
    <//>
    <fieldset class="choice"><legend>${w.t("family_language")}</legend>
      ${[["en", "English"], ["ar", "العربية"]].map(([lang, name]) => html`<label class="option"><input type="radio" name="family-lang" checked=${s.family.lang === lang} onChange=${() => save({ lang })} /><span class="option-text">${name}</span></label>`)}</fieldset>
    <${Trouble} text=${error} />
    <section><h2>${w.t("recovery_code")}</h2><p>${w.t("new_recovery_text")}</p>
      <${Button} kind="line" busy=${busy} onClick=${() => run(async () => desk.showRecovery((await desk.api.call("POST", "/family/recovery")).recovery, "#/family", true))}>${w.t("new_recovery")}<//></section>
    ${s.family.oldPassword && html`<section><h2>${w.t("your_password")}</h2>
      ${s.family.oldPassword === "closed" ? html`<p>${w.t("old_password_done")}</p>` : html`<p>${w.t("old_password_on")}</p>
        <${Button} kind="line" busy=${busy} onClick=${() => run(async () => { await desk.api.call("DELETE", "/family/old-password"); await desk.refresh(); })}>${w.t("old_password_off")}<//>`}</section>`}
    <section><h2>${w.t("delete_family")}</h2><p>${w.t("delete_family_text")}</p>
      <${Form} onSubmit=${(input) => run(async () => { await desk.api.call("DELETE", "/family", { name: input.confirm }); desk.leave(); location.hash = "#/"; })}>
        <${Field} w=${w} id="confirm" label=${w.t("family_name")} autocomplete="off" />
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
    ${s.me.owner && !!page?.alerts.length && html`<${Sure} w=${w} label=${w.t("clear_history")} text=${w.t("clear_history_sure")} busy=${busy}
      onYes=${() => run(async () => { await desk.api.call("DELETE", "/alerts"); await load(); })} />`}
  <//>`;
}
