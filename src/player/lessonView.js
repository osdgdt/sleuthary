// The window that teaches a special rule of the case (src/lessons/): the rule with little maps, how each kind of clue is read
// (green and red cells, worked out by the game's own judge) and a tiny case solved from start to end. The first time a campaign
// case is opened it comes up by itself (campaignApp.js); the button above the clues opens it again at any time. The prologue of
// a campaign uses the same window for the rules of every case, followed by the case itself (openGuide).
import { el } from "../util/dom.js";
import { t } from "../i18n/i18n.js";
import { characterColor } from "../model/puzzle.js";
import { describeClue } from "../model/clueTypes.js";
import { hasClay, clayOf } from "../model/clay.js";
import { buildExample, buildWorld, evaluateCells } from "../glossary/examples.js";
import { withFaces } from "../glossary/faces.js";
import { characterToken, legendItem } from "../glossary/cards.js";
import { loadLesson } from "../lessons/index.js";
import { buildLessonCase, solveLesson } from "../lessons/engine.js";
import { renderPlayerBoard } from "./boardView.js";
import { createBoardState, key } from "./board.js";
import { showTide } from "./tidesView.js";
import { walkthroughState, walkthroughSteps } from "./walkthrough.js";
import { markChanges } from "./walkthroughView.js";
import { isTheft, victimTag } from "./storyWords.js";
import { pieceMarks } from "./pieceMark.js";

function loadStyles() {
  for (const href of ["styles/glossary.css", "styles/walkthrough.css", "styles/lesson.css"])
    if (!document.querySelector(`link[href="${href}"]`)) document.head.appendChild(el("link", { rel: "stylesheet", href }));
}

const cellOf = (boardEl, row, col) => boardEl.querySelector(`[data-row="${row}"][data-col="${col}"]`);

function emptyState() {
  const state = createBoardState();
  state.aids = { takenLines: true, hoverLines: true }; // nothing beside rows and columns
  return state;
}

// ---- the pages: each is { chapter, title, text: [..], sentence?, legend?, side?, draw(boardEl) }

// A page about a rule or about one kind of clue: a little map, the people already standing on it, the cells to look at.
function rulePage(chapter, page) {
  const { clue, show = {}, world } = page;
  const built = withFaces(
    clue ? buildExample({ owner: clue.of, type: clue.type, params: clue.params, negate: clue.negate, world }) : buildWorld(world)
  );
  const { puzzle, characters } = built;
  if (show.idol) puzzle.grid.idol = true;
  const status = new Map((show.cells ?? []).flatMap(({ at, as }) => at.map(([r, c]) => [key(r, c), as])));
  if (clue) {
    const ends = hasClay(puzzle.grid) ? clayOf(puzzle.grid).endAt : null;
    const standing = new Set([...built.trueFixed.values()].map((p) => key(p.row, p.col)));
    for (const { row, col, status: s } of evaluateCells(built)) {
      // nobody stops where no trail ends: not a cell to think about
      if (s === "none" || standing.has(key(row, col)) || (ends && !ends.has(key(row, col)))) continue;
      status.set(key(row, col), s === "rule" ? s : (s === "ok") !== !!page.lie ? "ok" : "no");
    }
  }
  const shown = new Set(status.values());
  const owner = clue && characters[clue.of];
  const legend = [
    clue && shown.has("ok") && legendItem("ok", t("Qui {name} può stare.", { name: owner.name }), "✓"),
    clue && shown.has("no") && legendItem("no", t("Qui no."), "×"),
    clue && shown.has("rule") && legendItem("rule", t("Riga o colonna già occupata."), "×"),
  ].filter(Boolean);
  return {
    chapter,
    title: page.title(),
    text: page.text(),
    sentence: clue ? { text: describeClue(built.clue, puzzle), who: clue.type === "peopleCount" ? null : owner, lie: !!page.lie } : null,
    legend,
    cast: puzzle.characters,
    puzzle,
    draw(boardEl) {
      const state = emptyState();
      for (const [name, spec] of Object.entries(world.cast ?? {}))
        if (spec.at) state.placements.set(characters[name].id, { row: spec.at[0], col: spec.at[1] });
      for (const [name, cells] of Object.entries(show.notes ?? {}))
        for (const [r, c] of cells) {
          if (!state.candidates.has(key(r, c))) state.candidates.set(key(r, c), new Set());
          state.candidates.get(key(r, c)).add(characters[name].id);
        }
      for (const [r, c] of show.crosses ?? []) state.xMarks.add(key(r, c));
      renderPlayerBoard(boardEl, puzzle, state);
      for (const [k, as] of status) cellOf(boardEl, ...k.split(","))?.classList.add(`lesson-${as}`);
      if (show.idol) cellOf(boardEl, ...show.idol)?.append(el("span", { class: "idol", role: "img", "aria-label": t("Idolo") }, "🐙"));
      for (const name of show.mad ?? []) cellOf(boardEl, ...world.cast[name].at)?.classList.add("mad");
      if (show.plain) boardEl.classList.add("lesson-plain"); // (the reach of the others would only be in the way)
      if (show.tide !== undefined) showTide(boardEl, puzzle.grid, show.tide);
    },
  };
}

// The clues of the little case beside its map: the ones the step uses stand out; a page of the notebook says whose it can be.
function clueLines(puzzle, { used = [], writers = null, lies = [] } = {}) {
  const person = (id) => puzzle.characters.find((c) => c.id === id);
  return puzzle.clues.map((clue, i) => {
    const owner = !puzzle.grid.notebook && clue.characterId ? person(clue.characterId) : null;
    const who = owner
      ? el("strong", { style: `--who: ${characterColor(owner)}` }, `${owner.name}: `)
      : puzzle.grid.notebook
        ? el("strong", {}, `${t("Pagina {n}", { n: i + 1 })}${writers?.[i] ? ` (${writers[i]})` : ""}: `)
        : null;
    const lie = lies.includes(clue.id);
    return el("li", { class: [used.includes(clue.id) && "used", lie && "lie"].filter(Boolean).join(" ") }, [
      who,
      el("span", {}, describeClue(clue, puzzle)),
      lie ? el("em", {}, ` ${t("FALSO")}`) : null,
    ]);
  });
}
const clueList = (puzzle, marks) => el("ul", { class: "lesson-clues" }, clueLines(puzzle, marks));

// The pages of a case solved step by step: who is in it and what they say, then one page for each step.
function casePages(chapter, puzzle, { opening, details = [], title }) {
  const steps = walkthroughSteps(puzzle) ?? [];
  const writers = {};
  const first = {
    chapter,
    title: title ?? t("Esempio completo"),
    text: opening,
    cast: puzzle.characters,
    puzzle,
    side: () => clueList(puzzle),
    draw: (boardEl) => renderPlayerBoard(boardEl, puzzle, emptyState()),
  };
  return [
    first,
    ...steps.map((step, i) => {
      const detail = details[i] ?? {};
      for (const [page, names] of Object.entries(detail.pages ?? {})) writers[page] = names;
      const marks = { used: detail.clues ?? step.clues, writers: { ...writers }, lies: detail.lies };
      return {
        chapter,
        title: step.title ?? t("Passo {n} di {total}", { n: i + 1, total: steps.length }),
        // (a line may come with the clues it leans on: they are quoted right below it)
        text: (step.lines ?? [step.text]).map((line) =>
          typeof line === "string" || !line.clues.length
            ? (line.text ?? line)
            : [
                el("span", {}, line.text),
                el(
                  "ul",
                  { class: "lesson-clues lesson-inline" },
                  clueLines(puzzle).filter((_, n) => line.clues.includes(puzzle.clues[n].id))
                ),
              ]
        ),
        cast: puzzle.characters,
        puzzle,
        side: () => (step.lines ? null : clueList(puzzle, marks)),
        // on a phone the list is below the map: the clues of the step are said again beside its words
        quoted: () => (step.lines ? [] : clueLines(puzzle, marks).filter((line) => line.classList.contains("used"))),
        draw(boardEl) {
          const view = walkthroughState(puzzle, i + 1);
          renderPlayerBoard(boardEl, puzzle, view.state);
          markChanges(boardEl, puzzle, view);
          for (const { row, col } of detail.idol ?? [])
            cellOf(boardEl, row, col)?.append(el("span", { class: "idol", role: "img", "aria-label": t("Idolo") }, "🐙"));
        },
      };
    }),
  ];
}

// The little case of a lesson.
function examplePages(lesson) {
  const built = buildLessonCase(lesson.example);
  const solved = solveLesson(lesson.example, built);
  const { puzzle, characters } = solved;
  const idol = solved.steps.map((s) => s.idol);
  const details = solved.steps.map((s, i) => ({
    lies: solved.steps.slice(0, i + 1).flatMap((x) => x.lies.map((n) => puzzle.clues[n].id)),
    clues: s.clues.map((n) => puzzle.clues[n].id),
    pages: Object.fromEntries(Object.entries(s.pages).map(([page, who]) => [page, who.map((k) => characters[k].name).join(" / ")])),
    idol: idol.slice(0, i + 1).findLast((cells) => cells) ?? [],
  }));
  return casePages(lesson.title(), puzzle, {
    details,
    opening: [
      t("Ecco un caso piccolissimo con questa regola, risolto dall'inizio alla fine. Qui sotto ci sono la mappa e gli indizi."),
      t("Se vuoi, prova prima da solo: poi premi «Avanti» e segui il ragionamento, un passo alla volta."),
    ],
  });
}

const lessonPages = (lesson) => [
  ...lesson.pages.map((page) => rulePage(lesson.title(), page)),
  ...(lesson.example ? examplePages(lesson) : []),
];

// ---- the window

function openPages(pages, { title, done, leave = t("Salta ✕"), onTurn = null }) {
  loadStyles();
  let at = 0;
  return new Promise((resolve) => {
    const dialog = el("dialog", { class: "walkthrough lesson", "aria-label": title });
    const close = () => dialog.close();
    const skip = el("button", { type: "button", class: "btn lesson-skip", onClick: close }, leave);
    const chapter = el("p", { class: "lesson-chapter" });
    const heading = el("h2", { tabindex: "-1" });
    const words = el("div", { class: "lesson-words", "aria-live": "polite" });
    const boardHost = el("div", { class: "walkthrough-board no-tool lesson-board" });
    const side = el("div", { class: "lesson-side" });
    const back = el("button", { type: "button", class: "btn", onClick: () => go(at - 1) }, t("◀ Indietro"));
    const next = el("button", { type: "button", class: "btn primary", onClick: () => (at === pages.length - 1 ? close() : go(at + 1)) });
    const index = el(
      "select",
      { class: "lesson-index", "aria-label": t("Vai alla pagina"), onChange: (e) => go(Number(e.target.value)) },
      pages.map((p, i) => el("option", { value: i }, `${i + 1}/${pages.length} · ${p.title}`))
    );
    const body = el("div", { class: "lesson-body" }, [words, boardHost, side]);

    function go(to) {
      at = Math.max(0, Math.min(pages.length - 1, to));
      const page = pages[at];
      chapter.textContent = `🎓 ${page.chapter}`;
      heading.textContent = page.title;
      words.replaceChildren(...page.text.map((line) => el(Array.isArray(line) ? "div" : "p", { class: "lesson-line" }, line)));
      if (page.sentence) {
        const { who, text, lie } = page.sentence;
        words.append(
          el("blockquote", { class: `lesson-sentence${lie ? " lie" : ""}` }, [
            who ? el("strong", {}, `${who.name}: `) : null,
            el("span", {}, text),
            lie ? el("em", {}, ` ${t("FALSO")}`) : null,
          ])
        );
      }
      const quoted = page.quoted?.() ?? [];
      if (quoted.length) words.append(el("ul", { class: "lesson-clues lesson-quoted", "aria-hidden": "true" }, quoted));
      const grid = el("div");
      boardHost.replaceChildren(grid);
      page.draw(grid);
      const cast = page.cast?.length
        ? el(
            "ul",
            { class: "gl-cast" },
            page.cast.map((c) =>
              el("li", {}, [characterToken(c), el("span", {}, `${c.name}${victimTag(page.puzzle, c)}`), ...pieceMarks(c, page.puzzle)])
            )
          )
        : null;
      side.replaceChildren(
        ...[page.legend?.length ? el("ul", { class: "gl-legend lesson-legend" }, page.legend) : null, page.side?.(), cast].filter(Boolean)
      );
      index.value = String(at);
      back.disabled = at === 0;
      next.textContent = at === pages.length - 1 ? done : t("Avanti ▶");
      body.scrollTop = 0;
      onTurn?.(at);
    }

    dialog.append(
      el("header", { class: "lesson-head" }, [el("div", {}, [chapter, heading]), skip]),
      body,
      el("footer", { class: "lesson-foot" }, [back, index, next])
    );
    // the arrows turn the pages; nothing typed here reaches the game underneath
    dialog.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.target === index) return;
      if (e.key === "ArrowRight") go(at + 1);
      else if (e.key === "ArrowLeft") go(at - 1);
      else return;
      e.preventDefault();
    });
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve();
    });
    document.body.appendChild(dialog);
    dialog.showModal();
    go(0);
    next.focus();
  });
}

// `list`: what lessonsFor() found. Resolves when the window is closed. `first`: it opened by itself, before the case.
export async function openLessons(list, { first = false } = {}) {
  const lessons = await Promise.all(list.map(({ id }) => loadLesson(id)));
  return openPages(lessons.flatMap(lessonPages), {
    title: lessons.map((l) => l.title()).join(" · "),
    done: first ? t("Ho capito, giochiamo") : t("Torna al caso"),
  });
}

// The guided prologue: the rules of every case, then the case on the board solved step by step.
export async function openGuide(puzzle) {
  const basics = await loadLesson("basics");
  // (a theft: the same rules, and what changes in the words)
  const theft = isTheft(puzzle) ? await loadLesson("theft") : null;
  const pages = [
    ...lessonPages(basics),
    ...(theft ? theft.pages.map((page) => rulePage(theft.title(), page)) : []),
    ...casePages(puzzle.title, puzzle, {
      title: t("Il nostro caso"),
      opening: [
        t("Questi sono la mappa, le persone e gli indizi. Tutto quello che serve per risolverlo è qui."),
        t("Premi «Avanti»: a ogni passo l'indizio usato è evidenziato, e sulla mappa vedi che cosa cambia."),
      ],
    }),
  ];
  return openPages(pages, { title: puzzle.title, done: t("Ora prova tu") });
}

// The solution of a case, a step at a time, on a board of its own that fills up. `steps`: solutionWords.js; `placements`: where
// everybody is. `onStart` is called when the first step is shown (until then nothing has been given away).
export function openSolution(puzzle, { steps, placements, complete, onStart }) {
  const shown = { ...puzzle, solution: { ...puzzle.solution, placements }, walkthrough: { steps } };
  let started = false;
  const pages = casePages(t("Soluzione: {title}", { title: puzzle.title }), shown, {
    title: t("La soluzione, un passo alla volta"),
    opening: [
      complete
        ? t("Qui sotto c'è tutta la soluzione: a ogni passo vedi l'indizio da guardare, il ragionamento e la mappa che si riempie.")
        : t("Una parte del ragionamento è troppo lunga da raccontare: per le ultime persone vedi solo dove sono."),
      t("La tua mappa non cambia. Appena premi «Avanti», però, conta come un suggerimento."),
    ],
  });
  return openPages(pages, {
    title: t("La soluzione, un passo alla volta"),
    done: t("Torna al caso"),
    leave: t("Chiudi ✕"),
    onTurn: (at) => {
      if (at === 0 || started) return;
      started = true;
      onStart?.();
    },
  });
}
