// A small window beside a clue (right click, or a long press on a phone): what the word in bold that was pointed at means, or else
// what the clue itself asks (its own words, a line about them, a little example), without leaving the game. One column at any
// width: the cards of the glossary page need the room of a page. Closed by Esc, ×, or a click outside.
import { el } from "../util/dom.js";
import { t } from "../i18n/i18n.js";
import { OBJECT_TYPES } from "../model/icons.js";
import { renderFigure } from "../glossary/cards.js";
import { exampleSentence } from "../glossary/examples.js";
import { describeClue } from "../model/clueTypes.js";
import { upperFirst } from "../model/clues/shared.js";
import { caseEntries, loadStyle } from "./caseGlossary.js";
import { emphasize } from "./clueEmphasis.js";
import { exampleLike } from "./clueExample.js";
import { partsOf, shortMeaning } from "./clueShort.js";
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
  const text = [el("p", { class: "clue-pop-short" }, entry.text), entry.note ? el("p", { class: "clue-pop-note" }, entry.note) : null];
  if (!entry.icon && !entry.color) return text;
  const art = el("span", { class: "clue-pop-art", "aria-hidden": "true" });
  if (entry.icon) art.innerHTML = entry.icon;
  else art.style.background = entry.color;
  return [el("div", { class: "clue-pop-word" }, [art, el("div", {}, text)])];
}

// What a clue asks: its own short words, else the first two sentences of its card.
function meaningOf(clue, puzzle) {
  const own = shortMeaning(clue, puzzle);
  if (own) return own;
  const entry = caseEntries({ ...puzzle, clues: [clue] })[0];
  if (!entry) return null;
  return { text: (entry.explain().match(/[^.!?]+[.!?]+(?:\s|$)/g) ?? [entry.explain()]).slice(0, 2).join("").trim(), note: null };
}

function meaning(clue, puzzle) {
  const said = meaningOf(clue, puzzle);
  if (!said) return [];
  return [el("p", { class: "clue-pop-short" }, said.text), said.note ? el("p", { class: "clue-pop-note" }, said.note) : null];
}

function example(clue, puzzle, own) {
  if (own.board === false) return null;
  const { entry, built } = exampleLike(clue, puzzle, own);
  const figure = el("figure", { class: "gl-figure" });
  renderFigure(figure, entry, built);
  return el("section", { class: "clue-pop-example" }, [
    el("h4", {}, t("Esempio")),
    el("p", { class: "clue-pop-said" }, entry.sentence ? entry.sentence() : exampleSentence(built)),
    figure,
  ]);
}

function clueBody(clue, puzzle) {
  const parts = partsOf(clue);
  const entries = caseEntries({ ...puzzle, clues: parts });
  const full = el("details", { class: "clue-pop-full" }, [
    el("summary", {}, t("Spiegazione completa")),
    ...entries.flatMap((entry) => [
      el("p", {}, entry.explain()),
      entry.tip ? el("p", { class: "gl-tip" }, [el("strong", {}, t("Attenzione: ")), entry.tip()]) : null,
    ]),
  ]);
  if (parts.length === 1)
    return [...meaning(clue, puzzle), entries[0] ? example(clue, puzzle, entries[0]) : null, entries.length ? full : null];
  // a page of a torn notebook: its sentences one by one
  return [
    el(
      "ol",
      { class: "clue-pop-parts" },
      parts.map((part) =>
        el("li", {}, [el("p", { class: "clue-pop-said" }, upperFirst(describeClue(part, puzzle))), ...meaning(part, puzzle)])
      )
    ),
    full,
  ];
}

function headOf(clue, puzzle) {
  const parts = partsOf(clue);
  const owner = puzzle.grid.notebook ? null : puzzle.characters.find((c) => c.id === clue.characterId);
  return el("div", {}, [
    el(
      "p",
      { class: "clue-pop-who" },
      owner ? t("Indizio di {name}", { name: owner.name }) : parts.length > 1 ? t("Pagina strappata") : t("Indizio")
    ),
    el("h3", {}, parts.length === 1 ? emphasize(describeClue(clue, puzzle), puzzle) : t("Ecco che cosa dice, una frase alla volta")),
  ]);
}

export function openCluePopover({ puzzle, clue, word, anchor }) {
  const entry = word ? describeWord(puzzle, word) : null;
  loadStyle();
  current?.close();
  const close = el("button", { type: "button", class: "btn clue-pop-close", "aria-label": t("Chiudi") }, "×");
  const dialog = el("dialog", { class: "clue-pop", "aria-label": entry ? entry.title : t("Che cosa vuol dire") }, [
    el("header", { class: "clue-pop-head" }, [entry ? el("h3", {}, entry.title) : headOf(clue, puzzle), close]),
    el("div", { class: "clue-pop-body" }, entry ? wordBody(entry) : clueBody(clue, puzzle)),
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
  fitBoards(dialog);
  place(dialog, anchor);
  return dialog;
}

// The cells of the example shrink until its map fits the column (the sheet of a narrow phone, a map with many columns).
function fitBoards(dialog) {
  const room = dialog.querySelector(".clue-pop-example")?.clientWidth;
  for (const board of dialog.querySelectorAll(".gl-board")) {
    for (let cell = 34; cell >= 18 && board.offsetWidth > room; cell -= 2) board.style.setProperty("--cell-size", `${cell}px`);
  }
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
