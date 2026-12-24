// The layout of a game screen (player.html, campaign.html, daily.html share the same pieces, see gameScreen.js): the map and,
// beside it on a computer or under it on a phone, the people with their clues; what one presses (people, tools, undo, hint,
// check) in a dock under the map on a computer and at the bottom of the screen on a phone. The page never scrolls: the map
// stays in sight while the clues scroll in their own column. Done here once, by moving the pages' own elements (they keep their
// ids), so that the three pages need no markup of their own for it. The sizes are in styles/play.css; this only measures what
// CSS cannot know (the height of the header and of the dock) and keeps it in CSS variables.
import { el } from "../util/dom.js";
import { t } from "../i18n/i18n.js";
import { DOCK_ICONS, BUTTON_ICONS } from "./dockIcons.js";

export function arrangePlayLayout() {
  const strip = document.querySelector(".game-toolstrip");
  const layout = document.querySelector(".player-layout");
  if (!strip || !layout || document.querySelector(".play-main")) return null;
  const shell = strip.parentElement;
  shell.classList.add("play-shell");
  document.body.classList.add("playing");

  const board = document.getElementById("board");
  const side = layout.querySelector(".side-column");
  const toolbar = document.getElementById("player-toolbar");
  const actions = strip.querySelector(".field-row");
  actions?.classList.add("play-actions");
  for (const button of actions?.querySelectorAll("button") ?? []) splitLabel(button);

  // the dock: who and what a tap uses, and the buttons (undo, clear, hint, check)
  const dock = el("div", { class: "play-dock" });
  if (toolbar) dock.appendChild(toolbar);
  if (actions) dock.appendChild(actions);

  // the answers of the page (a hint, the result of a check) go at the top of the clue column, where they are read
  const messages = el("div", { class: "play-messages" });
  for (const id of ["hint-panel", "result-panel"]) {
    const node = document.getElementById(id);
    if (node) messages.appendChild(node);
  }
  side.prepend(messages);

  // what is left of the strip (how to play, the glossary, the keys) becomes a box at the end of the column
  const rest = [...strip.children];
  if (rest.length) {
    const help = el("details", { class: "play-help-box" }, [el("summary", {}, t("❔ Aiuto e comandi"))]);
    for (const node of rest) {
      if (node.tagName === "DETAILS") {
        node.open = true;
        node.querySelector("summary")?.remove();
        for (const child of [...node.children]) help.appendChild(child);
        node.remove();
      } else help.appendChild(node);
    }
    side.appendChild(help);
  }
  strip.remove();

  const boardCol = el("div", { class: "play-board-col" }, [board, dock]);
  const main = el("div", { class: "play-main" }, [boardCol, side]);
  layout.replaceWith(main);

  // the heights CSS needs to size the map so that it fits with everything else
  const topbar = document.querySelector(".topbar");
  const measure = () => {
    const root = document.documentElement.style;
    root.setProperty("--play-top", `${Math.ceil(main.getBoundingClientRect().top + window.scrollY)}px`);
    root.setProperty("--play-top-bar", `${Math.ceil(topbar?.getBoundingClientRect().height ?? 0)}px`);
    root.setProperty("--play-dock", `${Math.ceil(dock.getBoundingClientRect().height)}px`);
  };
  const update = () => {
    measure();
    fitBoard(main, boardCol, dock);
  };
  measure();
  if (typeof ResizeObserver === "function") {
    const watcher = new ResizeObserver(update);
    watcher.observe(dock);
    watcher.observe(board); // the counts beside rows and columns can widen the map's labels as the player goes
    if (topbar) watcher.observe(topbar);
    watcher.observe(shell);
  }
  window.addEventListener("resize", update);

  // the case's introduction, on a phone, shows its first lines and a tap opens the whole of it (play.css). Only the look: the
  // text is all there for a screen reader, so the panel is not made a control.
  document.getElementById("briefing-panel")?.addEventListener("click", (e) => e.currentTarget.classList.toggle("expanded"));

  // a new hint or result is shown where the eye is: the top of the clue column
  if (typeof MutationObserver === "function") {
    new MutationObserver(() => {
      if (messages.textContent.trim()) side.scrollTo({ top: 0, behavior: "smooth" });
    }).observe(messages, { childList: true, subtree: true });
  }
  return { main, side, dock, fit: () => fitBoard(main, boardCol, dock) };
}

// The map as big as the room left for it allows, in whole pixels per cell: what is around the cells (labels, frame, padding)
// is measured, not guessed, and it grows a little with the cells, so it is measured twice. On a phone at least a third of the
// height stays for the clues. A map that cannot get cells big enough for a finger keeps a minimum and scrolls (see play.css).
const PHONE = "(max-width: 899.98px)";
const NAMES_MIN_CELL = 46; // under ~44px the names of the rooms leave the map (board.css): keep a margin
function fitBoard(main, boardCol, dock) {
  const board = document.getElementById("board");
  const cell = board?.querySelector(".board-cell");
  if (!board || !cell || !main.isConnected) return;
  const phone = window.matchMedia(PHONE).matches;
  const style = getComputedStyle(board);
  const cols = Number(style.getPropertyValue("--cols")) || 6;
  const rows = Number(style.getPropertyValue("--rows")) || 6;
  let width;
  let height;
  if (phone) {
    const total = main.clientHeight;
    width = main.clientWidth - 8;
    height = total - dock.offsetHeight - Math.max(150, total * 0.3) - 12;
  } else if (getComputedStyle(boardCol).display === "contents") {
    // a low window: the map has the whole height of its column, the dock is beside it (play.css)
    const side = main.querySelector(".side-column");
    const pad = parseFloat(getComputedStyle(main).paddingLeft) || 0;
    const gap = parseFloat(getComputedStyle(main).columnGap) || 0;
    width = main.clientWidth - (side?.offsetWidth ?? 0) - 2 * pad - gap - 6;
    height = main.clientHeight - 2 * (parseFloat(getComputedStyle(main).paddingTop) || 0) - 4;
  } else {
    width = boardCol.clientWidth - 6;
    height = boardCol.clientHeight - dock.offsetHeight - 14;
  }
  // a big map (more than 12 columns) keeps cells a finger can hit, and scrolls inside its area
  const big = board.hasAttribute("data-big");
  const [min, max] = big ? [40, phone ? 56 : 112] : phone ? [26, 64] : [34, 112];
  for (let pass = 0; pass < 2; pass++) {
    const size = cell.getBoundingClientRect().width;
    const box = board.getBoundingClientRect();
    if (!size || !box.width) return;
    const extraW = Math.max(box.width, board.scrollWidth) - cols * size;
    const extraH = Math.max(box.height, board.scrollHeight) - rows * size;
    const next = Math.max(min, Math.min(max, Math.floor(Math.min((width - extraW) / cols, (height - extraH) / rows))));
    // with cells big enough for the rooms' names on the map (play.css), the colour key under it says nothing more
    board.classList.toggle("names-on-map", next >= NAMES_MIN_CELL);
    if (Math.abs(next - size) < 0.5) break;
    board.style.setProperty("--cell-size", `${next}px`);
  }
}

const SHORT_WORDS = { "clear-btn": "Pulisci", "hint-btn": "Aiuto", "submit-btn": "Verifica" };

// "🧹 Pulisci tutto (tieni premuto)" -> its sign, its word and the note in brackets apart (styles/play.css shows the sign big on a
// phone, and the note only where there is room). The page's own text, already in the page's language.
function splitLabel(button) {
  const text = button.textContent.trim();
  const at = text.indexOf(" ");
  if (at < 0 || button.children.length > 0) return;
  const sign = text.slice(0, at);
  if (/[\p{L}\p{N}]/u.test(sign)) return; // no sign in front
  const [, long, note] = /^(.*?)(\s*\(.*\))?$/.exec(text.slice(at + 1));
  // a short word under the sign (there are nine buttons in a row on a phone); the whole label stays its name
  const word = SHORT_WORDS[button.id] ? t(SHORT_WORDS[button.id]) : long;
  if (word !== long) button.setAttribute("aria-label", text.slice(at + 1));
  if (!button.title && (note || word !== long)) button.title = text;
  const icon = DOCK_ICONS[BUTTON_ICONS[button.id]];
  const signNode = el("span", { class: "tool-icon", "aria-hidden": "true" }, icon ? "" : sign);
  if (icon) signNode.innerHTML = icon;
  const parts = [signNode, el("span", { class: "tool-word" }, word)];
  if (note) parts.push(el("span", { class: "tool-note" }, note));
  button.replaceChildren(...parts);
}

// The card of a person in sight in the clue column (picked with a chip or a key, not by a tap on the card itself).
export function revealCard(side, characterId) {
  if (!side || !characterId) return;
  const card = side.querySelector(`.clue-card[data-character="${CSS.escape(characterId)}"]`);
  if (!card) return;
  const box = side.getBoundingClientRect();
  const r = card.getBoundingClientRect();
  if (r.top >= box.top && r.bottom <= box.bottom) return;
  side.scrollTo({ top: side.scrollTop + (r.top - box.top) - 8, behavior: "smooth" });
}
