// The look of a case told backwards (model/timeline.js): the board shows one minute at a time, with the buttons under it to
// move through time; where the selected person was put in the other minutes is shown as a faint mark. When the case is
// solved, time runs forward again and everybody walks to the scene of the crime.
import { portraitOf } from "../skin/paper/looks.js";
import { t } from "../i18n/i18n.js";
import { el } from "../util/dom.js";
import { characterColor } from "../model/puzzle.js";
import { hasTimeline, momentName, momentOf, momentTotal, personOf, recordOf, localCol } from "../model/timeline.js";

export const shownMoment = (grid, state) => (hasTimeline(grid) ? Math.min(state.moment ?? 0, momentTotal(grid) - 1) : 0);

// The people of the minute on screen (every character of an ordinary case).
export const rosterOf = (puzzle, state) =>
  hasTimeline(puzzle.grid) ? puzzle.characters.filter((c) => momentOf(c) === shownMoment(puzzle.grid, state)) : puzzle.characters;

const cellOf = (container, row, col) => container.querySelector(`.board-cell[data-row="${row}"][data-col="${col}"]`);

// Only the cells and labels of the moment on screen are drawn: one map of its normal size, however many minutes there are.
function showStrip(container, grid, moment) {
  const strip = grid.sectors[moment];
  const inside = (col) => col >= strip.first && col <= strip.last;
  for (const cell of container.querySelectorAll(".board-cell[data-row]")) cell.hidden = !inside(Number(cell.dataset.col));
  for (const label of container.querySelectorAll(".board-label-col[data-nav-index]"))
    label.hidden = !inside(Number(label.dataset.navIndex));
  for (const label of container.querySelectorAll(".board-label-row[data-nav-index]"))
    label.hidden = Math.floor(Number(label.dataset.navIndex) / 64) !== moment;
  for (const gap of container.querySelectorAll(".wagon-gap")) gap.hidden = true;
  const width = strip.last - strip.first + 1;
  const gutter = container.querySelector(".board-label-row") ? "max-content " : "";
  container.style.gridTemplateColumns = `${gutter}repeat(${width}, var(--cell-size, 56px))`;
  container.style.setProperty("--cols", String(width));
  container.removeAttribute("data-big");
  // the one tab stop of the board must be on a cell that can be seen
  const stop = container.querySelector('.board-cell[tabindex="0"]');
  if (stop?.hidden) {
    const row = Number(stop.dataset.row);
    const col = strip.first + localCol(grid, Number(stop.dataset.col));
    stop.tabIndex = -1;
    const next = cellOf(container, row, col);
    if (next) next.tabIndex = 0;
  }
}

// Where the selected person was put in the other minutes: a faint mark, so that the step can be counted at a glance.
function paintGhosts(container, puzzle, state, moment) {
  for (const ghost of container.querySelectorAll(".time-ghost")) ghost.remove();
  const selected = state.selectedTool?.kind === "character" && puzzle.characters.find((c) => c.id === state.selectedTool.id);
  if (!selected) return;
  const strip = puzzle.grid.sectors[moment];
  for (let other = 0; other < momentTotal(puzzle.grid); other++) {
    if (other === moment) continue;
    const record = recordOf(puzzle, personOf(selected), other);
    const at = record && state.placements.get(record.id);
    if (!at) continue;
    const ghost = el("span", { class: "time-ghost", "aria-hidden": "true", title: momentName(other) }, other ? `−${other}′` : "0′");
    ghost.style.setProperty("--mark-color", characterColor(record));
    cellOf(container, at.row, strip.first + localCol(puzzle.grid, at.col))?.append(ghost);
  }
}

export function paintTimeline(container, puzzle, state) {
  const { grid } = puzzle;
  if (!hasTimeline(grid)) return;
  container.classList.add("time-case");
  const moment = shownMoment(grid, state);
  container.dataset.moment = String(moment);
  showStrip(container, grid, moment);
  paintGhosts(container, puzzle, state, moment);
  let bar = container.querySelector(":scope > .time-bar");
  if (!bar) {
    // from the earliest minute to the crime, left to right
    const moments = Array.from({ length: momentTotal(grid) }, (_, i) => momentTotal(grid) - 1 - i);
    bar = el("div", { class: "time-bar", role: "group", "aria-label": t("Riavvolgere il tempo") }, [
      ...moments.map((m) =>
        el(
          "button",
          {
            type: "button",
            class: "btn",
            "data-moment": String(m),
            onClick: () => container.dispatchEvent(new CustomEvent("murdoku:moment", { detail: m })),
          },
          momentName(m)
        )
      ),
    ]);
    container.append(bar);
  }
  for (const button of bar.querySelectorAll("button[data-moment]"))
    button.setAttribute("aria-pressed", String(Number(button.dataset.moment) === moment));
}

// ---- the end of the case ----------------------------------------------------------------------------------------------

const STEP_MS = 1400;

// The paths of everybody, from the earliest minute to the crime, as [row, column inside the map].
function walks(puzzle, placements) {
  const total = momentTotal(puzzle.grid);
  return puzzle.characters
    .filter((c) => momentOf(c) === 0)
    .map((person) => ({
      person,
      path: Array.from({ length: total }, (_, i) => {
        const at = placements.get(recordOf(puzzle, person.id, total - 1 - i)?.id);
        return at ? [at.row, localCol(puzzle.grid, at.col)] : null;
      }),
    }))
    .filter((walk) => walk.path.every(Boolean));
}

// Who is alone with the victim in the room of the crime.
function murderer(puzzle, placements) {
  const victim = puzzle.characters.find((c) => c.isVictim);
  const zone = (c) => {
    const at = placements.get(c.id);
    return at ? puzzle.grid.cells[at.row][at.col].zoneId : null;
  };
  const room = victim && zone(victim);
  return puzzle.characters.find((c) => c !== victim && momentOf(c) === 0 && zone(c) === room) ?? null;
}

function replay(container, puzzle, placements) {
  container.querySelector(":scope > .time-stage")?.remove();
  container.dispatchEvent(new CustomEvent("murdoku:moment", { detail: 0 }));
  const all = walks(puzzle, placements);
  const culprit = murderer(puzzle, placements);
  const first = puzzle.grid.sectors[0].first;
  const spot = ([row, col]) => {
    const cell = cellOf(container, row, first + col);
    return cell && { x: cell.offsetLeft, y: cell.offsetTop, w: cell.offsetWidth, h: cell.offsetHeight };
  };
  const stage = el("div", { class: "time-stage", "aria-hidden": "true" });
  const caption = el("div", { class: "time-caption" });
  const tokens = all.map(({ person, path }) => {
    const token = el("div", {
      class: "time-walker" + (person === culprit ? " culprit" : "") + (person.isVictim ? " prey" : ""),
    });
    token.style.color = person.isVictim && !person.look ? "var(--danger)" : characterColor(person);
    token.innerHTML = portraitOf(person);
    stage.append(token);
    return { token, path };
  });
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "time-trail");
  stage.append(svg, caption);
  container.append(stage);
  container.classList.add("replaying");
  const go = (step) => {
    const last = momentTotal(puzzle.grid) - 1;
    caption.textContent = momentName(last - step);
    for (const { token, path } of tokens) {
      const at = spot(path[step]);
      if (!at) continue;
      token.style.width = `${at.w}px`;
      token.style.height = `${at.h}px`;
      token.style.transform = `translate(${at.x}px, ${at.y}px)`;
    }
    // the trail of the murderer, one stretch per minute
    const walk = all.find((w) => w.person === culprit);
    if (!walk) return;
    const points = walk.path.slice(0, step + 1).map((p) => {
      const at = spot(p);
      return at ? `${at.x + at.w / 2},${at.y + at.h / 2}` : "";
    });
    svg.replaceChildren();
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", points.join(" "));
    svg.append(line);
  };
  go(0);
  for (let step = 1; step < momentTotal(puzzle.grid); step++) setTimeout(() => stage.isConnected && go(step), step * STEP_MS);
  setTimeout(() => stage.classList.add("done"), momentTotal(puzzle.grid) * STEP_MS);
}

export function timelineFinale(container, puzzle, placements) {
  if (!hasTimeline(puzzle.grid)) return;
  const solved = new Map(placements);
  const bar = container.querySelector(":scope > .time-bar");
  if (bar && !bar.querySelector(".time-replay")) {
    const again = el("button", { type: "button", class: "btn time-replay" }, t("▶ Rivedi il delitto"));
    again.addEventListener("click", () => replay(container, puzzle, solved));
    bar.append(again);
  }
  container.scrollIntoView?.({ behavior: "smooth", block: "start" });
  replay(container, puzzle, solved);
}

// Any move on the board takes the walkers away again.
export function endReplay(container) {
  container.classList.remove("replaying");
  container.querySelector(":scope > .time-stage")?.remove();
}
