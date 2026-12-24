// Character / X / eraser chips above the board.
import { portraitOf } from "../skin/paper/looks.js";
import { el, clear, onActivateKey, keepFocus } from "../util/dom.js";
import { characterColor } from "../model/puzzle.js";
import { characterKey } from "./characterKeys.js";
import { genderMarks, genderWord } from "./genderMark.js";
import { t } from "../i18n/i18n.js";
import { baseName, momentOf } from "../model/timeline.js";
import { rosterOf } from "./timelineView.js";
import { SET_COLORS, MAX_NAME } from "./cellSets.js";
import { DOCK_ICONS } from "./dockIcons.js";
import { pieceBadge, pieceWord } from "./pieceMark.js";

const chipLabel = (character, placed, puzzle) =>
  character.name +
  (character.isVictim ? t(" (vittima)") : "") +
  (genderWord(character) ? `, ${genderWord(character)}` : "") +
  (pieceWord(character, puzzle) ? `, ${pieceWord(character, puzzle)}` : "") +
  (placed ? t(", già piazzato") : "");

// A tool's label, "✕ Segna": its sign and its word apart, so that a phone can show the sign big over a small word.
// With `icon` (dockIcons.js) the sign is a drawing instead of the label's emoji.
function toolLabel(text, icon) {
  const at = text.indexOf(" ");
  if (at < 0) return text;
  const sign = el("span", { class: "tool-icon", "aria-hidden": "true" }, icon ? "" : text.slice(0, at));
  if (icon) sign.innerHTML = DOCK_ICONS[icon];
  return [sign, el("span", { class: "tool-word" }, text.slice(at + 1))];
}

// `handlers`: { selectTool(tool), showCharacterHover(id), clearHover() }.
export function renderToolbar(toolbarEl, puzzle, state, handlers) {
  // Built once per case; after that only what a move can change is updated in place (which chip is selected, who is already
  // placed): rebuilding ~250 nodes of icons at every move, and putting the focus back on a chip (which also fired its hover
  // preview on a board about to be drawn again), was a good part of the wait on a phone.
  if (toolbarEl.__builtFor === puzzle && toolbarEl.isConnected && updateToolbar(toolbarEl, puzzle, state)) {
    renderSetPanel(toolbarEl, state, handlers);
    return;
  }
  keepFocus(toolbarEl, ".char-chip", () => buildToolbar(toolbarEl, puzzle, state, handlers));
  toolbarEl.__builtFor = puzzle;
  renderSetPanel(toolbarEl, state, handlers);
}

// The panel of the «set» tool (only shown while it is selected): the player's sets of cells, each with its colour and name, and
// what can be done with them. It is drawn anew at each change, which is cheap (at most SET_COLORS buttons).
// `handlers.sets`: { create, select(id), rename(id, name), clear(id), remove(id), clearAll }.
function renderSetPanel(toolbarEl, state, handlers) {
  let panel = toolbarEl.querySelector(".set-panel");
  if (!panel) {
    panel = el("div", { class: "set-panel hidden", role: "group", "aria-label": t("Insiemi di caselle") });
    toolbarEl.appendChild(panel);
  }
  const on = state.selectedTool?.kind === "set";
  panel.classList.toggle("hidden", !on);
  if (!on || !handlers.sets) return;
  const actions = handlers.sets;
  clear(panel);
  const active = state.cellSets.find((set) => set.id === state.activeSetId);
  const list = el("div", { class: "set-list" });
  for (const set of state.cellSets) {
    const isActive = set.id === state.activeSetId;
    list.appendChild(
      el(
        "button",
        {
          type: "button",
          class: "set-chip" + (isActive ? " selected" : ""),
          "aria-pressed": String(isActive),
          "data-set-color": String(set.color),
          onClick: () => actions.select(set.id),
        },
        [el("span", { class: "set-swatch", "aria-hidden": "true" }), `${set.name} (${set.cells.size})`]
      )
    );
  }
  const full = state.cellSets.length >= SET_COLORS;
  list.appendChild(
    el(
      "button",
      {
        type: "button",
        class: "set-add",
        disabled: full,
        title: full ? t("Ci sono già {n} insiemi", { n: SET_COLORS }) : undefined,
        onClick: actions.create,
      },
      t("+ Nuovo insieme")
    )
  );
  panel.appendChild(list);
  if (active) {
    const name = el("input", {
      type: "text",
      class: "set-name",
      maxlength: String(MAX_NAME),
      value: active.name,
      "aria-label": t("Nome dell'insieme"),
      onChange: (e) => actions.rename(active.id, e.target.value),
    });
    panel.appendChild(
      el("div", { class: "set-actions" }, [
        name,
        el("button", { type: "button", onClick: () => actions.clear(active.id) }, t("Svuota")),
        el("button", { type: "button", onClick: () => actions.remove(active.id) }, t("Elimina")),
        el("button", { type: "button", onClick: actions.clearAll }, t("Pulisci tutti gli insiemi")),
      ])
    );
  }
}

// «Nota | Piazza | Riserva»: what a tap does with a character selected. Only shown then.
function updatePenMode(toolbarEl, state) {
  const box = toolbarEl.querySelector(".pen-mode");
  if (!box) return;
  const on = state.selectedTool?.kind === "character";
  box.classList.toggle("hidden", !on);
  for (const button of box.querySelectorAll("button")) {
    const active = button.dataset.mode === state.penMode;
    button.classList.toggle("selected", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

// -> false when the toolbar does not look as expected (then it is rebuilt)
function updateToolbar(toolbarEl, puzzle, state) {
  const chips = [...toolbarEl.querySelectorAll(".char-chip")];
  if (chips.length !== puzzle.characters.length + 5) return false;
  const tool = state.selectedTool;
  const setSelected = (chip, on) => {
    chip.classList.toggle("selected", on);
    chip.setAttribute("aria-pressed", String(on));
  };
  const roster = rosterOf(puzzle, state);
  puzzle.characters.forEach((character, index) => {
    const chip = chips[index];
    chip.hidden = !roster.includes(character); // told backwards: the people of the minute on screen
    const placed = state.placements.has(character.id);
    chip.classList.toggle("used", placed);
    setSelected(chip, tool?.kind === "character" && tool.id === character.id);
    chip.setAttribute("aria-label", chipLabel(character, placed, puzzle));
  });
  const extra = chips.length - 6; // after the characters: cross, eraser, set of cells, occupied, scroll, undo
  setSelected(chips[extra], tool?.kind === "x");
  setSelected(chips[extra + 1], tool?.kind === "erase");
  setSelected(chips[extra + 2], tool?.kind === "set");
  setSelected(chips[extra + 3], tool?.kind === "occupied");
  setSelected(chips[extra + 4], !tool);
  updatePenMode(toolbarEl, state);
  // the one tab stop of the toolbar: the selected tool, else the first (a chip that has the focus keeps it)
  const current = chips.find((c) => c.classList.contains("selected")) || chips.find((c) => !c.hidden);
  chips.forEach((c) => (c.tabIndex = c === current ? 0 : -1));
  return true;
}

// The toolbar pattern: one tab stop (the selected tool, or the first), Left/Right/Home/End move between the chips.
function wireToolbarKeys(toolbarEl) {
  if (toolbarEl.dataset.keysWired) return;
  toolbarEl.dataset.keysWired = "1";
  toolbarEl.setAttribute("role", "toolbar");
  toolbarEl.setAttribute("aria-label", t("Personaggi e strumenti"));
  toolbarEl.addEventListener("keydown", (e) => {
    const chips = [...toolbarEl.querySelectorAll(".char-chip:not([hidden])")];
    const at = chips.indexOf(document.activeElement);
    if (at < 0) return;
    let next = at;
    if (e.key === "ArrowRight") next = (at + 1) % chips.length;
    else if (e.key === "ArrowLeft") next = (at - 1 + chips.length) % chips.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = chips.length - 1;
    else return;
    e.preventDefault();
    chips.forEach((c, i) => (c.tabIndex = i === next ? 0 : -1));
    chips[next].focus();
  });
}

function buildToolbar(toolbarEl, puzzle, state, handlers) {
  clear(toolbarEl);
  wireToolbarKeys(toolbarEl);
  const { selectTool, showCharacterHover, clearHover, setPenMode, undo } = handlers;
  // the chips in a row of their own (it scrolls sideways on a phone, with the «Nota | Piazza» switch above it)
  const row = el("div", { class: "chip-row" });
  toolbarEl.appendChild(row);
  const roster = rosterOf(puzzle, state);
  puzzle.characters.forEach((character) => {
    // the number key picks among the people of one minute
    const index = puzzle.characters.filter((c) => momentOf(c) === momentOf(character)).indexOf(character);
    const placed = state.placements.has(character.id);
    const selectThis = () => selectTool({ kind: "character", id: character.id });
    const chip = el("div", {
      class:
        "char-chip" +
        (state.selectedTool?.kind === "character" && state.selectedTool.id === character.id ? " selected" : "") +
        (placed ? " used" : ""),
      tabindex: "-1",
      role: "button",
      "aria-pressed": String(state.selectedTool?.kind === "character" && state.selectedTool.id === character.id),
      "aria-label": chipLabel(character, placed, puzzle),
      "aria-keyshortcuts": characterKey(index) || undefined,
      // The key is drawn by CSS (::after) so the chip's visible text stays the name,
      // which is exactly its accessible name.
      "data-key": characterKey(index) || undefined,
      onClick: selectThis,
      onKeydown: onActivateKey(selectThis),
      // Focus is the keyboard equivalent of hover: tabbing to a chip previews
      // its clue targets on the board before committing with Enter/Space.
      onMouseenter: () => showCharacterHover(character.id),
      onMouseleave: clearHover,
      onFocus: () => showCharacterHover(character.id),
      onBlur: clearHover,
    });
    const iconWrap = el("span", { style: `color:${character.isVictim && !character.look ? "var(--danger)" : characterColor(character)}` });
    iconWrap.innerHTML = portraitOf(character);
    chip.appendChild(iconWrap);
    chip.hidden = !roster.includes(character);
    if (!character.isVictim || character.look) chip.style.borderLeft = `3px solid ${characterColor(character)}`;
    chip.style.setProperty("--chip-color", character.isVictim && !character.look ? "var(--danger)" : characterColor(character));
    chip.appendChild(document.createTextNode(baseName(character) + (character.isVictim ? t(" (V)") : "")));
    for (const mark of genderMarks(character, { spoken: false })) chip.appendChild(mark);
    const piece = pieceBadge(character, puzzle);
    if (piece) chip.appendChild(piece);
    row.appendChild(chip);
  });
  // the tools in a row of their own, after the people (the order of the chips stays: people first, see updateToolbar)
  const tools = el("div", { class: "tool-row" });
  toolbarEl.appendChild(tools);
  const selectX = () => selectTool({ kind: "x" });
  const selectErase = () => selectTool({ kind: "erase" });
  tools.appendChild(
    el(
      "div",
      {
        class: "char-chip" + (state.selectedTool?.kind === "x" ? " selected" : ""),
        tabindex: "-1",
        role: "button",
        "aria-pressed": String(state.selectedTool?.kind === "x"),
        "aria-label": t("Segna X"),
        "data-tool": "x",
        onClick: selectX,
        onKeydown: onActivateKey(selectX),
      },
      toolLabel(t("✕ Segna"), "x")
    )
  );
  tools.appendChild(
    el(
      "div",
      {
        class: "char-chip" + (state.selectedTool?.kind === "erase" ? " selected" : ""),
        tabindex: "-1",
        role: "button",
        "aria-pressed": String(state.selectedTool?.kind === "erase"),
        "aria-label": t("Gomma"),
        "data-tool": "erase",
        onClick: selectErase,
        onKeydown: onActivateKey(selectErase),
      },
      toolLabel(t("🧹 Gomma"), "erase")
    )
  );
  const selectSet = () => selectTool({ kind: "set" });
  tools.appendChild(
    el(
      "div",
      {
        class: "char-chip" + (state.selectedTool?.kind === "set" ? " selected" : ""),
        tabindex: "-1",
        role: "button",
        "aria-pressed": String(state.selectedTool?.kind === "set"),
        "aria-label": t("Insiemi di caselle"),
        "data-tool": "set",
        onClick: selectSet,
        onKeydown: onActivateKey(selectSet),
      },
      toolLabel(t("▦ Insieme"), "set")
    )
  );
  const selectOccupied = () => selectTool({ kind: "occupied" });
  tools.appendChild(
    el(
      "div",
      {
        class: "char-chip" + (state.selectedTool?.kind === "occupied" ? " selected" : ""),
        tabindex: "-1",
        role: "button",
        "aria-pressed": String(state.selectedTool?.kind === "occupied"),
        "aria-label": t("Casella occupata da qualcuno"),
        "data-tool": "occupied",
        onClick: selectOccupied,
        onKeydown: onActivateKey(selectOccupied),
      },
      toolLabel(t("👤 Occupata"), "occupied")
    )
  );
  const selectScroll = () => selectTool(null);
  tools.appendChild(
    el(
      "div",
      {
        class: "char-chip scroll-chip" + (!state.selectedTool ? " selected" : ""),
        tabindex: "-1",
        role: "button",
        "aria-pressed": String(!state.selectedTool),
        "aria-label": t("Scorri la pagina (nessuno strumento)"),
        "data-tool": "scroll",
        onClick: selectScroll,
        onKeydown: onActivateKey(selectScroll),
      },
      toolLabel(t("✋ Scorri"), "scroll")
    )
  );
  // the same as the «Annulla» button, within reach of a thumb on a phone (the stylesheet shows it only there)
  tools.appendChild(
    el(
      "div",
      {
        class: "char-chip undo-chip",
        tabindex: "-1",
        role: "button",
        "aria-label": t("Annulla"),
        onClick: undo,
        onKeydown: onActivateKey(undo),
      },
      toolLabel(t("↶ Annulla"), "undo")
    )
  );
  const penMode = el("div", { class: "pen-mode hidden", role: "group", "aria-label": t("Cosa fa un tocco") }, [
    el("button", { type: "button", "data-mode": "note", onClick: () => setPenMode("note") }, t("Nota")),
    el("button", { type: "button", "data-mode": "place", onClick: () => setPenMode("place") }, t("Piazza")),
    el("button", { type: "button", "data-mode": "reserve", onClick: () => setPenMode("reserve") }, t("Riserva")),
  ]);
  toolbarEl.appendChild(penMode);
  updatePenMode(toolbarEl, state);
  // the one tab stop of the toolbar: the selected tool, else the first
  const chips = [...toolbarEl.querySelectorAll(".char-chip")];
  const current = chips.find((c) => c.classList.contains("selected")) || chips.find((c) => !c.hidden);
  if (current) current.tabIndex = 0;
}
