// Every screen that isn't for sending. Loaded after the sending screen is up.
import "./words.js";
import { html } from "../core/ui.js";
import { Front, Join, KeepThis } from "./front.js";
import { Look } from "./look.js";
import { Pair, Phones } from "./phones.js";
import { Claim, FamilyPage, History, Menu, People, You } from "./rest.js";

export { Front, Join, KeepThis, Pair };

const PAGES = { menu: Menu, look: Look, phones: Phones, people: People, history: History, you: You, family: FamilyPage, claim: Claim };

export function Office({ s, w, desk, route }) {
  const Shown = PAGES[route[0]] || Menu;
  return html`<${Shown} key=${route.join("/")} s=${s} w=${w} desk=${desk} route=${route.slice(1)} />`;
}
