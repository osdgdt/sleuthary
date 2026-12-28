// The solution path (model/deductions.js) told in words, step by step: for the printed solution and, later, for the app.
//
//   describeDeductions(puzzle, deductions) -> [Line]
//   Line = { id, label, rule, text, proof?: [Line] }
//     label  the number the reader sees: 1, 2, 3 for the steps of the path, 4.1, 4.2 for the steps inside the hypothesis 4
//     rule   the name of the reasoning (names.js), text the sentence
//   Options: `maxCells`, `maxClues`: more cells or clues than this are only counted; `quiet`: the ids of the steps whose premises are
//   not known yet (nothing is said of them); `areas`: cells that are all of a row, a column or up to three rooms are said so.
//
// What a person can still be is followed along the path: when the cells left are fewer than the ones a step rules out, the
// sentence says where the person can still be («Anna può stare solo in R2 C3 o R4 C5») instead of listing every cell ruled out.
import { t } from "../../i18n/i18n.js";
import { techniqueName } from "../techniques/names.js";
import { describeClue } from "../../model/clueTypes.js";
import { isOccupiable } from "../../model/grid.js";
import { cellName } from "../../model/cellName.js";
import { FREE_RULE } from "../../model/deductions.js";
import { hasSectors } from "../../model/sectors.js";
import { hasHiddenNames, zoneDisplayName } from "../../model/placeNames.js";

const key = ({ row, col }) => `${row}:${col}`;

export { cellName };

// (more cells than `max` are only counted: a sentence with a hundred of them says nothing, the map does)
function cellList(puzzle, cells, max = Infinity) {
  if (cells.length > max) return t("{n} caselle", { n: cells.length });
  const names = cells.map((cell) => cellName(puzzle, cell));
  return names.length <= 1 ? (names[0] ?? "") : t("{first} o {last}", { first: names.slice(0, -1).join(", "), last: names.at(-1) });
}

// «riga 4», «colonna 2», ««Bosco» o «Radura»»: `cells` said as whole places, when out of `among` (the cells that were in play) they
// are exactly a row, a column or a few rooms. null when they are not.
const MAX_ROOMS = 3;
function placeWords(puzzle, cells, among) {
  if (cells.length < 3) return null;
  const { grid } = puzzle;
  const count = (test) => among.filter(test).length === cells.length;
  const [{ row, col }] = cells;
  if (!hasSectors(grid)) {
    if (cells.every((c) => c.row === row) && count((c) => c.row === row)) return t("riga {n}", { n: row + 1 });
    if (cells.every((c) => c.col === col) && count((c) => c.col === col)) return t("colonna {n}", { n: col + 1 });
  }
  if (hasHiddenNames(puzzle)) return null;
  const zoneOf = (c) => grid.cells[c.row][c.col].zoneId;
  const ids = new Set(cells.map(zoneOf));
  if (ids.size > MAX_ROOMS || ids.has(null) || ids.has(undefined) || !count((c) => ids.has(zoneOf(c)))) return null;
  const names = grid.zones.filter((z) => ids.has(z.id)).map((zone) => t("«{name}»", { name: zoneDisplayName(zone) }));
  return names.length === 1 ? names[0] : t("{first} o {last}", { first: names.slice(0, -1).join(", "), last: names.at(-1) });
}

const nameOf = (puzzle, id) => puzzle.characters.find((c) => c.id === id)?.name ?? "?";

// «dall'indizio di Anna «Era in cucina»» / «dall'indizio generale «…»»
function clueLabel(puzzle, clueId) {
  const clue = puzzle.clues.find((c) => c.id === clueId);
  if (!clue) return t("da un indizio che non c'è più");
  const text = describeClue(clue, puzzle).replace(/\.$/, "");
  return clue.characterId
    ? t("dall'indizio di {name} «{text}»", { name: nameOf(puzzle, clue.characterId), text })
    : t("dall'indizio generale «{text}»", { text });
}

export function describeDeductions(
  puzzle,
  deductions = puzzle.deductions,
  { maxCells = Infinity, maxClues = Infinity, quiet = null, areas = false } = {}
) {
  if (!deductions?.steps) return [];
  const cells = [];
  for (let r = 0; r < puzzle.grid.size.rows; r++)
    for (let c = 0; c < puzzle.grid.size.cols; c++) if (isOccupiable(puzzle.grid, r, c)) cells.push({ row: r, col: c });
  const listed = (list, among) => (areas && placeWords(puzzle, list, among)) || cellList(puzzle, list, maxCells);
  const labelOf = new Map();
  const assign = (steps, prefix) =>
    steps.forEach((step, i) => {
      const label = prefix ? `${prefix}.${i + 1}` : `${i + 1}`;
      labelOf.set(step.id, label);
      if (step.proof) assign(step.proof, label);
    });
  if (deductions.groups) {
    // copied from a book: the reader sees the numbers of the book's steps
    deductions.groups.forEach((group, i) => group.steps.forEach((id) => labelOf.set(id, `${i + 1}`)));
  } else assign(deductions.steps, "");

  // what the premises are, in words (each with its own «from»: dall'indizio…, dal passo…)
  function why(step, enclosing) {
    const { clues } = step.premises;
    const parts = clues.length > maxClues ? [t("da {n} indizi", { n: clues.length })] : clues.map((id) => clueLabel(puzzle, id));
    const assumed = step.premises.steps.filter((id) => enclosing.includes(id));
    const own = deductions.groups ? labelOf.get(step.id) : null; // (what the same step of the book has just said needs no number)
    const earlier = [...new Set(step.premises.steps.filter((id) => !enclosing.includes(id)).map((id) => labelOf.get(id) ?? "?"))].filter(
      (label) => label !== own
    );
    if (earlier.length === 1) parts.push(t("dal passo {n}", { n: earlier[0] }));
    if (earlier.length > 1) parts.push(t("dai passi {list}", { list: earlier.join(", ") }));
    for (const id of assumed) parts.push(t("dall'ipotesi {n}", { n: labelOf.get(id) }));
    return parts.length === 0 ? t("dalle regole del gioco") : parts.join("; ");
  }

  // `domains`: characterId -> the cells still possible (as keys), along the path; copied when a hypothesis opens
  function tell(steps, domains, enclosing) {
    const lines = [];
    for (const step of steps) {
      const c = step.conclusion;
      const rule = step.rule === FREE_RULE ? t("Ragionamento libero") : techniqueName(step.rule);
      const said = (text) => (quiet?.has(step.id) ? text.replace(` (${why(step, enclosing)})`, "") : text);
      const line = { id: step.id, label: labelOf.get(step.id), rule, text: "" };
      if (step.proof) {
        const h = step.hypothesis;
        const inner = new Map([...domains].map(([id, set]) => [id, new Set(set)]));
        inner.set(h.characterId, new Set([key(h.cell)]));
        line.proof = tell(step.proof, inner, [...enclosing, step.id]);
        line.text = t("Se {name} fosse in {cell}, si arriverebbe a una contraddizione (passaggi: {n}): quindi non è lì.", {
          name: nameOf(puzzle, h.characterId),
          cell: cellName(puzzle, h.cell),
          n: line.proof.length,
        });
      } else if (c.type === "at") {
        line.text = t("{name} è in {cell} ({why}).", {
          name: nameOf(puzzle, c.characterId),
          cell: cellName(puzzle, c.cell),
          why: why(step, enclosing),
        });
      } else if (c.type === "not") {
        const before = domains.get(c.characterId);
        const out = new Set(c.cells.map(key));
        const left = cells.filter((cell) => before.has(key(cell)) && !out.has(key(cell)));
        const name = nameOf(puzzle, c.characterId);
        const known = cells.filter((cell) => before.has(key(cell)));
        line.text =
          left.length > 0 && left.length < c.cells.length
            ? t("{name} può stare solo in {cells} ({why}).", { name, cells: listed(left, known), why: why(step, enclosing) })
            : t("{name} non è in {cells} ({why}).", { name, cells: listed(c.cells, cells), why: why(step, enclosing) });
      } else if (c.type === "empty") {
        line.text = t("Nessuno è in {cells} ({why}).", { cells: listed(c.cells, cells), why: why(step, enclosing) });
      } else if (c.type === "clue") {
        const words = describeClue({ id: "fact", ...c.clue }, puzzle).replace(/\.$/, "");
        line.text = c.clue.characterId
          ? t("{name}: «{text}» ({why}).", { name: nameOf(puzzle, c.clue.characterId), text: words, why: why(step, enclosing) })
          : t("«{text}» ({why}).", { text: words, why: why(step, enclosing) });
      } else if (c.type === "solution") {
        const list = c.placements
          .map((p) => t("{name} in {cell}", { name: nameOf(puzzle, p.characterId), cell: cellName(puzzle, p.cell) }))
          .join(", ");
        line.text = t("Provando tutte le possibilità resta un solo modo: {list} ({why}).", { list, why: why(step, enclosing) });
      } else {
        line.text = t("Contraddizione ({why}).", { why: why(step, enclosing) });
      }
      line.text = said(line.text);
      lines.push(line);
      // what the path knows from now on
      if (c.type === "at") domains.set(c.characterId, new Set([key(c.cell)]));
      if (c.type === "not") for (const cell of c.cells) domains.get(c.characterId)?.delete(key(cell));
      if (c.type === "empty") for (const set of domains.values()) for (const cell of c.cells) set.delete(key(cell));
      if (c.type === "solution") for (const p of c.placements) domains.set(p.characterId, new Set([key(p.cell)]));
    }
    return lines;
  }

  const start = new Map(puzzle.characters.map((ch) => [ch.id, new Set(cells.map(key))]));
  return tell(deductions.steps, start, []);
}
