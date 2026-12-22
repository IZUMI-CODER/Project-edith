// Before signing in: set up a family, sign in, recover, or join from a link.
import { html, useEffect, useState } from "../core/ui.js";
import { Refused } from "../core/api.js";
import { Button, CopyButton, Field, Form, Page, Trouble, explain, useAction } from "./parts.js";

export function Front({ s, w, desk, route }) {
  if (route[0] === "create") return html`<${Create} w=${w} desk=${desk} />`;
  if (route[0] === "sign-in") return html`<${SignIn} s=${s} w=${w} desk=${desk} />`;
  if (route[0] === "recover") return html`<${Recover} w=${w} desk=${desk} />`;
  return html`<main class="front">
    <h1>Edith Alert</h1>
    <p class="lead">${w.t("what_it_is")}</p>
    ${s.expired && html`<p class="trouble" role="alert">${w.t("expired")}</p>`}
    <div class="stack">
      <a class="btn" href=${s.expired ? "#/sign-in" : "#/create"}>${w.t(s.expired ? "sign_in" : "create_family")}</a>
      <a class="btn line" href=${s.expired ? "#/create" : "#/sign-in"}>${w.t(s.expired ? "create_family" : "sign_in")}</a>
    </div>
    <p>${w.t("invited")}</p>
    <ul class="notes"><li>${w.t("iphone_note")}</li><li>${w.t("not_911")}</li></ul>
    <p class="foot"><a href="/privacy">${w.t("privacy")}</a>
      <button type="button" class="aside" lang=${w.lang === "ar" ? "en" : "ar"} onClick=${() => desk.setPrefs({ lang: w.lang === "ar" ? "en" : "ar" })}>${w.lang === "ar" ? "English" : "العربية"}</button></p>
  </main>`;
}

function Create({ w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  return html`<${Page} w=${w} title=${w.t("create_family")} back="#/">
    <${Form} onSubmit=${(input) => run(async () => {
      const { recovery } = await desk.enter("/families", { family: input.family, name: input.name, password: input.password, lang: w.lang });
      desk.showRecovery(recovery, "#/phones/new");
    })}>
      <${Field} w=${w} id="family" label=${w.t("family_name")} hint=${w.t("family_name_hint")} maxlength="40" autocomplete="off" />
      <${Field} w=${w} id="name" label=${w.t("your_name")} hint=${w.t("your_name_hint")} maxlength="40" autocomplete="username" />
      <${Field} w=${w} id="password" type="password" label=${w.t("password")} hint=${w.t("password_hint")} autocomplete="new-password" />
      <p>${w.t("not_911")}</p>
      <${Trouble} text=${error} />
      <${Button} type="submit" busy=${busy}>${w.t("create_family")}<//>
    <//>
  <//>`;
}

function SignIn({ s, w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  return html`<${Page} w=${w} title=${w.t("sign_in")} back="#/">
    ${s.expired && html`<p>${w.t("expired")}</p>`}
    <${Form} onSubmit=${(input) => run(async () => { await desk.enter("/sign-in", input); location.hash = "#/"; })}>
      <${Field} w=${w} id="family" label=${w.t("family_code")} hint=${w.t("family_code_hint")} dir="ltr" autocapitalize="characters" autocomplete="organization" spellcheck="false" />
      <${Field} w=${w} id="name" label=${w.t("your_name")} autocomplete="username" />
      <${Field} w=${w} id="password" type="password" label=${w.t("password")} autocomplete="current-password" />
      <${Trouble} text=${error} />
      <${Button} type="submit" busy=${busy}>${w.t("sign_in")}<//>
    <//>
    <p><a href="#/recover">${w.t("forgot")}</a></p>
  <//>`;
}

function Recover({ w, desk }) {
  const { busy, error, run } = useAction(w, desk);
  return html`<${Page} w=${w} title=${w.t("recover_title")} back="#/sign-in">
    <p>${w.t("recover_hint")}</p>
    <${Form} onSubmit=${(input) => run(async () => {
      const { recovery } = await desk.enter("/recover", { family: input.family, recovery: input.recovery, password: input.password });
      desk.showRecovery(recovery, "#/", true);
    })}>
      <${Field} w=${w} id="family" label=${w.t("family_code")} dir="ltr" autocapitalize="characters" autocomplete="organization" spellcheck="false" />
      <${Field} w=${w} id="recovery" label=${w.t("recovery_code")} dir="ltr" autocapitalize="characters" autocomplete="off" spellcheck="false" />
      <${Field} w=${w} id="password" type="password" label=${w.t("new_password")} hint=${w.t("password_hint")} autocomplete="new-password" />
      <${Trouble} text=${error} />
      <${Button} type="submit" busy=${busy}>${w.t("recover")}<//>
    <//>
  <//>`;
}

// Shown once after setting up, recovering or making a new code. Kept only in memory.
export function KeepThis({ s, w, desk }) {
  const { code, next, replaces } = s.recovery;
  return html`<${Page} w=${w} title=${w.t("keep_this")} back=${null}>
    <p>${w.t("keep_why")}</p>
    <dl class="codes">
      <dt>${w.t("family_name")}</dt><dd dir="auto">${s.family.name}</dd>
      <dt>${w.t("family_code")}</dt><dd class="code" dir="ltr">${s.family.code}</dd>
      <dt>${w.t("recovery_code")}</dt><dd class="code" dir="ltr">${code}</dd>
    </dl>
    ${replaces && html`<p class="hint">${w.t("old_code_dead")}</p>`}
    <div class="row-buttons no-print">
      <${CopyButton} w=${w} text=${`Edith Alert, ${s.family.name}\n${w.t("family_code")}: ${s.family.code}\n${w.t("recovery_code")}: ${code}`} />
      <${Button} kind="line" onClick=${() => window.print()}>${w.t("print")}<//>
    </div>
    <div class="no-print"><${Button} onClick=${() => { location.hash = next; desk.showRecovery(null); }}>${w.t("kept")}<//></div>
  <//>`;
}

// /join#token
export function Join({ w, desk, onDone }) {
  const [token] = useState(() => location.hash.slice(1));
  const [link, setLink] = useState(null);
  const { busy, error, run, setError } = useAction(w, desk);
  useEffect(() => {
    if (token.length < 20) { setError(w.t("link_bad")); return; }
    desk.api.call("POST", "/link", { token }).then((found) => { desk.setPrefs({ lang: found.lang || w.lang }); setLink(found); })
      .catch((e) => setError(e instanceof Refused && e.status === 400 ? w.t("link_bad") : explain(w, e)));
  }, []);
  const enter = (name) => run(async () => { await desk.enter("/join", { token, name }); onDone(); });
  const title = !link ? "Edith Alert" : link.name ? w.t("welcome_back", { name: link.name }) : w.t("join_title", { family: link.family });
  return html`<${Page} key=${title} w=${w} title=${title} back=${null}>
    ${!link && !error && html`<p role="status">${w.t("loading")}</p>`}
    ${link && html`<p>${w.t("join_text")}</p>
      <${Form} onSubmit=${(input) => enter(link.name || input.name)}>
        ${!link.name && html`<${Field} w=${w} id="name" label=${w.t("your_name")} hint=${w.t("your_name_hint")} maxlength="40" autocomplete="given-name" />`}
        <${Button} type="submit" busy=${busy}>${w.t(link.name ? "sign_in" : "join")}<//>
      <//>
      <ul class="notes"><li>${w.t("not_911")}</li></ul>`}
    <${Trouble} text=${error} />
  <//>`;
}
