// The «?» of every page (put there by skin/paper/chrome.js): it opens the window that explains the page one is on, and where one
// writes notes (helpDialog.js, loaded only then). The key ? does the same.
import { el } from "../util/dom.js";
import { w } from "./words.js";

export const openHelp = (tab) => import("./helpDialog.js").then((m) => m.openHelpDialog(tab));

export function addHelpButton() {
  const before = document.querySelector(".topbar [data-lang-toggle]");
  if (!before || document.querySelector("[data-help-open]")) return;
  const name = w("Come funziona questa pagina, e i tuoi appunti", "How this page works, and your notes");
  const button = el("button", {
    type: "button",
    class: "theme-toggle help-toggle",
    "data-help-open": true,
    "data-no-i18n": true,
    title: name,
    "aria-label": name,
    "aria-keyshortcuts": "?",
    onClick: () => openHelp(),
  });
  button.textContent = "?";
  before.before(button);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "?" || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
    if (e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
    e.preventDefault();
    openHelp();
  });
}
