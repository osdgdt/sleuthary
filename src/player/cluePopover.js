// A small window beside a clue (right click, or a long press on a phone): the word in bold that was pointed at, or else the
// glossary cards of the clue itself, without leaving the game. Closed by Esc, ×, or a click outside.
import { el } from "../util/dom.js";
import { t } from "../i18n/i18n.js";
import { OBJECT_TYPES } from "../model/icons.js";
import { renderCard } from "../glossary/cards.js";
import { caseEntries, loadStyle } from "./caseGlossary.js";
import { wordEntry } from "./clueWords.js";

let current = null; // the open one, so that there is never more than one

// The entry of a word: an idea (clueWords.js), an object of the map or one of its rooms.
export function describeWord(puzzle, key) {
  if (key?.startsWith("zone:")) {
    const zone = puzzle.grid.zones.find((z) => z.id === key.slice(5));
    if (!zone) return null;
    return { title: zone.name, text: t("Una stanza di questa mappa: le caselle di questo colore."), color: zone.color };
  }
  if (key?.startsWith("obj:")) {
    const type = OBJECT_TYPES[key.slice(4)];
    if (!type) return null;
    return {
      title: type.label,
      text: type.edge
        ? t("Sta sul bordo di una casella: chi è in quella casella le è accanto.")
        : type.occupiable
          ? t("Ci si può stare sopra: «era su» vuol dire nella sua stessa casella.")
          : t("Occupa la casella: nessuno può starci sopra, si può solo stare accanto."),
      icon: type.icon,
    };
  }
  return key ? wordEntry(key) : null;
}

function wordBody(entry) {
  const body = [el("p", {}, entry.text), entry.note ? el("p", { class: "gl-tip" }, entry.note) : null];
  if (entry.icon || entry.color) {
    const art = el("span", { class: "clue-pop-art", "aria-hidden": "true" });
    if (entry.icon) art.innerHTML = entry.icon;
    else art.style.background = entry.color;
    body.unshift(art);
  }
  return body;
}

export function openCluePopover({ puzzle, clue, word, anchor }) {
  const entry = word ? describeWord(puzzle, word) : null;
  const cards = entry ? [] : caseEntries({ ...puzzle, clues: [clue] });
  if (!entry && cards.length === 0) return null;
  loadStyle();
  current?.close();
  const title = entry ? entry.title : t("Che cosa vuol dire");
  const close = el("button", { type: "button", class: "btn clue-pop-close", "aria-label": t("Chiudi") }, "×");
  const dialog = el("dialog", { class: "clue-pop", "aria-label": title }, [
    el("header", { class: "clue-pop-head" }, [el("h3", {}, title), close]),
    el("div", { class: "clue-pop-body" }, entry ? wordBody(entry) : cards.map(renderCard)),
  ]);
  close.addEventListener("click", () => dialog.close());
  // a click on the backdrop (the dialog itself, not what is inside it) closes it
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (current === dialog) current = null;
    if (anchor?.isConnected) anchor.focus({ preventScroll: true });
  });
  document.body.appendChild(dialog);
  current = dialog;
  dialog.showModal();
  place(dialog, anchor);
  return dialog;
}

// On a computer beside the clue (left of it, else right, else below), on a phone a sheet at the bottom (play.css).
function place(dialog, anchor) {
  if (!anchor || window.matchMedia("(max-width: 899.98px)").matches) return;
  const a = anchor.getBoundingClientRect();
  const d = dialog.getBoundingClientRect();
  const gap = 12;
  let left = a.left - d.width - gap;
  if (left < gap) left = a.right + gap + d.width <= window.innerWidth ? a.right + gap : Math.max(gap, window.innerWidth - d.width - gap);
  const top = Math.min(Math.max(gap, a.top - 16), Math.max(gap, window.innerHeight - d.height - gap));
  Object.assign(dialog.style, { margin: "0", left: `${left}px`, top: `${top}px` });
}
