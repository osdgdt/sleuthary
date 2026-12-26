import { victimTag } from "./storyWords.js";
import { portraitOf } from "../skin/paper/looks.js";
import { el, clear, onActivateKey, keepFocus } from "../util/dom.js";
import { describeClue } from "../model/clueTypes.js";
import { cluesForCharacter, genericClues, lockedCluesFor, characterColor } from "../model/puzzle.js";
import { genderMarks } from "./genderMark.js";
import { pieceMarks } from "./pieceMark.js";
import { t } from "../i18n/i18n.js";
import { holdMs } from "../util/settings.js";
import { hasNotebook } from "../model/notebook.js";
import { notebookCard } from "./notebookView.js";
import { baseName, momentOf, personOf, hasTimeline } from "../model/timeline.js";
import { characterKey } from "./characterKeys.js";
import { emphasize } from "./clueEmphasis.js";

// `state`, when passed, dims a character's card once the player has confirmed
// them on the board — a quick visual "handled" cue, like a suspect crossed
// off a detective's list. `onClueHover`/`onClueHoverEnd`, when passed, wire a
// per-clue-line hover that temporarily highlights that clue's target cells
// (see gameScreen.js's showClueHover/clearHover).
//
// `pin` ({ clueId, onToggle }), when passed, makes every clue line clickable: a
// click keeps that clue's cells highlighted on the board until it is clicked
// again (the hover only lasts while the pointer is over the line).
// What the cards and the selected clue show, as a short string: unless it changes the DOM is left as it is (a move that only
// adds a note or a cross used to rebuild every card, ~400 nodes of icons, for nothing).
const cardsSignature = (puzzle, state, pin) =>
  JSON.stringify([
    puzzle.id,
    puzzle.clues.length,
    state?.selectedTool?.kind === "character" ? state.selectedTool.id : null,
    state ? [...state.placements.keys()] : null,
    pin?.clueId ?? null,
  ]);

// `onPick(characterId)`, when passed, makes every card pick its person (a tap anywhere on it but on a clue line, which pins the
// clue, or Enter on its name): the cards are the list of suspects one plays from, as the chips are.
export function renderClueCards(container, puzzle, state, onClueHover, onClueHoverEnd, pin, onPick) {
  const signature = cardsSignature(puzzle, state, pin);
  if (container.__cardsSignature === signature && container.isConnected) return;
  container.__cardsSignature = signature;
  keepFocus(container, ".clue-line, .clue-card-pick", () =>
    buildClueCards(container, puzzle, state, onClueHover, onClueHoverEnd, pin, onPick)
  );
}

function buildClueCards(container, puzzle, state, onClueHover, onClueHoverEnd, pin, onPick) {
  clear(container);
  container.appendChild(el("h3", { "aria-level": "2" }, t("Personaggi e indizi")));

  function clueLi(clue) {
    return clueLine(clue, puzzle, onClueHover, onClueHoverEnd, pin);
  }

  const generic = genericClues(puzzle);
  const genericLocked = lockedCluesFor(puzzle, null);
  if (generic.length > 0 || genericLocked.length > 0) {
    container.appendChild(
      el("div", { class: "clue-card generic" }, [
        el("div", { class: "row" }, [el("strong", {}, t("🔎 Indizi generali del caso"))]),
        el("ul", {}, [...generic.map(clueLi), ...genericLocked.map(lockedLine)]),
      ])
    );
  }

  const notebook = hasNotebook(puzzle.grid);
  if (notebook) container.appendChild(notebookCard(puzzle, pin && ((page, clue) => wireExplain(page, puzzle, clue))));

  for (const character of puzzle.characters) {
    if (hasTimeline(puzzle.grid) && momentOf(character) !== 0) continue;
    const records = recordsOf(puzzle, character);
    const iconWrap = el("span", { style: `color:${character.isVictim ? "var(--danger)" : characterColor(character)}` });
    iconWrap.innerHTML = portraitOf(character);

    const clues = records.flatMap((c) => cluesForCharacter(puzzle, c.id));
    const locked = records.flatMap((c) => lockedCluesFor(puzzle, c.id));
    const list = notebook
      ? null
      : el(
          "ul",
          {},
          clues.length || locked.length
            ? [...clues.map(clueLi), ...locked.map(lockedLine)]
            : [el("li", { class: "muted" }, t("Nessun indizio."))]
        );

    const placed = !!state && records.every((c) => state.placements.has(c.id));
    const active = state?.selectedTool?.kind === "character" && records.some((c) => c.id === state.selectedTool.id);
    // the key that picks them (1-9, 0), as on their chip: among the people of one minute
    const index = puzzle.characters.filter((c) => momentOf(c) === momentOf(character)).indexOf(character);
    const keyLabel = characterKey(index);
    const name = [
      keyLabel ? el("span", { class: "clue-card-key", "aria-hidden": "true" }, keyLabel.toUpperCase()) : null,
      el("strong", { class: "clue-card-name" }, [
        baseName(character) + victimTag(puzzle, character),
        ...genderMarks(character),
        ...pieceMarks(character, puzzle),
      ]),
      placed ? el("span", { class: "clue-card-placed", title: t("già collocato"), "aria-hidden": "true" }, "✓") : null,
      placed ? el("span", { class: "visually-hidden" }, t(", già piazzato")) : null,
    ];
    const pick = onPick ? () => onPick(character.id) : null;
    const head = pick
      ? el(
          "div",
          {
            class: "row clue-card-pick",
            role: "button",
            tabindex: "0",
            "aria-pressed": String(active),
            onKeydown: onActivateKey(pick),
          },
          [iconWrap, el("div", { class: "clue-card-title" }, name)]
        )
      : el("div", { class: "row" }, [iconWrap, el("div", { class: "clue-card-title" }, name)]);
    const card = el(
      "div",
      {
        class:
          "clue-card" +
          (character.isVictim ? " victim" : "") +
          (placed ? " placed" : "") +
          (active ? " active" : "") +
          (pick ? " pickable" : ""),
        style: character.isVictim ? "" : `--clue-accent: ${characterColor(character)}`,
        "data-character": character.id,
        // a tap anywhere on the card but on a clue line (that one pins its clue) picks the person
        onClick: pick
          ? (e) => {
              if (!(e.target instanceof Element) || !e.target.closest(".clue-line")) pick();
            }
          : undefined,
      },
      [head, character.bio ? el("p", { class: "bio-text" }, character.bio) : null, list]
    );
    container.appendChild(card);
  }
}

// Who a card is about: the person, with all their records (one, except in a case told backwards, where there is one per
// minute and the card lists the clues of all of them, from the earliest).
function recordsOf(puzzle, character) {
  if (!hasTimeline(puzzle.grid)) return [character];
  return puzzle.characters.filter((c) => personOf(c) === personOf(character)).sort((a, b) => momentOf(b) - momentOf(a));
}

// A clue the campaign keeps hidden until an earlier case is solved: a padlock, never the text.
function lockedLine(locked) {
  return el(
    "li",
    { class: "locked-clue" },
    locked.byLabel ? t("🔒 Indizio nascosto: risolvi «{caso}» per scoprirlo", { caso: locked.byLabel }) : t("🔒 Indizio nascosto")
  );
}

// One clue line: hover shows its cells; with `pin`, a click (or Enter/Space)
// pins them.
function clueLine(clue, puzzle, onClueHover, onClueHoverEnd, pin) {
  const pinned = !!pin && pin.clueId === clue.id;
  const props = { onMouseenter: onClueHover ? () => onClueHover(clue) : undefined, onMouseleave: onClueHoverEnd };
  const text = describeClue(clue, puzzle);
  if (!pin) return el("li", props, emphasize(text, puzzle));
  // The button lives INSIDE the <li>: a role on the <li> itself would break the list semantics.
  const button = el(
    "span",
    {
      class: "clue-line" + (pinned ? " pinned" : ""),
      role: "button",
      tabindex: "0",
      "aria-pressed": String(pinned),
      title:
        (pinned ? t("Clic per togliere l'evidenziazione") : t("Clic per tenere evidenziate le caselle di questo indizio")) +
        " · " +
        t("Tasto destro (o pressione lunga) per la spiegazione"),
      onKeydown: onActivateKey(() => pin.onToggle(clue)),
    },
    emphasize(text, puzzle)
  );
  wireExplain(button, puzzle, clue, () => pin.onToggle(clue));
  return el("li", props, button);
}

// Left click pins the clue; a right click (or the Menu key, Shift+F10) or a long press of a finger explains it, or the word in
// bold that was pointed at (cluePopover.js, loaded at the first use). Without `onClick` (a page of a torn notebook, which cannot
// be pinned) a plain click explains too.
function wireExplain(button, puzzle, clue, onClick) {
  let timer = null;
  let held = false;
  let start = null;
  let word = null;
  const wordAt = (node) => (node instanceof Element ? (node.closest(".clue-key")?.dataset.word ?? null) : null);
  const cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  const explain = (key) =>
    import("./cluePopover.js").then(({ openCluePopover }) => openCluePopover({ puzzle, clue, word: key, anchor: button }));
  button.addEventListener("pointerdown", (e) => {
    held = false;
    if (e.pointerType === "mouse") return;
    word = wordAt(e.target);
    start = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      timer = null;
      held = true;
      explain(word);
    }, holdMs());
  });
  button.addEventListener("pointermove", (e) => {
    if (timer && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel(); // the finger is scrolling
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(type, cancel);
  button.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (held || timer) return; // the long press of a finger raises this too: the timer above opens the window
    explain(wordAt(e.target));
  });
  button.addEventListener("click", (e) => {
    if (held) {
      held = false; // the click that ends a long press is not a tap
      e.stopPropagation();
      return;
    }
    if (onClick) onClick();
    else explain(wordAt(e.target));
  });
  if (!onClick)
    button.addEventListener(
      "keydown",
      onActivateKey(() => explain(null))
    );
}

// A box of its own, always beside the board (it sticks while the page scrolls):
// the selected character's clues, big and alone, so there is nothing to hunt
// for in the full list below. With nobody selected it says how to get one.
export function renderSelectedClue(container, puzzle, state, onClueHover, onClueHoverEnd, pin) {
  const signature = cardsSignature(puzzle, state, pin);
  if (container.__cardsSignature === signature && container.isConnected) return;
  container.__cardsSignature = signature;
  keepFocus(container, ".clue-line", () => buildSelectedClue(container, puzzle, state, onClueHover, onClueHoverEnd, pin));
}

function buildSelectedClue(container, puzzle, state, onClueHover, onClueHoverEnd, pin) {
  clear(container);
  const tool = state?.selectedTool;
  const character = tool?.kind === "character" ? puzzle.characters.find((c) => c.id === tool.id) : null;
  container.classList.toggle("empty", !character);
  if (!character) {
    container.appendChild(
      el("p", { class: "selected-clue-empty" }, t("Scegli un personaggio (clic sul suo nome, o tasti 1-9) per vedere qui il suo indizio."))
    );
    return;
  }
  const color = character.isVictim ? "var(--danger)" : characterColor(character);
  container.style.setProperty("--clue-accent", color);
  const icon = el("span", { class: "selected-clue-icon", style: `color:${color}` });
  icon.innerHTML = portraitOf(character);
  const records = recordsOf(puzzle, character);
  // with a torn notebook nobody's page is known: saying which one it is would solve half the case
  const torn = hasNotebook(puzzle.grid) && !character.isVictim;
  const clues = torn ? [] : records.flatMap((c) => cluesForCharacter(puzzle, c.id));
  const locked = records.flatMap((c) => lockedCluesFor(puzzle, c.id));
  const placed = state.placements.has(character.id);
  container.appendChild(
    el("div", { class: "selected-clue-head" }, [
      icon,
      el("div", {}, [
        el("strong", { class: "selected-clue-name" }, [
          character.name + victimTag(puzzle, records.find((c) => c.isVictim) ?? character),
          ...genderMarks(character),
          ...pieceMarks(character, puzzle),
        ]),
        placed ? el("span", { class: "selected-clue-placed" }, t("già collocato")) : null,
      ]),
    ])
  );
  container.appendChild(
    el(
      "ul",
      { class: "selected-clue-list" },
      clues.length || locked.length
        ? [...clues.map((clue) => clueLine(clue, puzzle, onClueHover, onClueHoverEnd, pin)), ...locked.map(lockedLine)]
        : [
            el(
              "li",
              { class: "muted" },
              torn ? t("La sua pagina è fra quelle strappate: quale, lo devi scoprire tu.") : t("Nessun indizio.")
            ),
          ]
    )
  );
}
