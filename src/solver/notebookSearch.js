// The exact search of the cases with a torn notebook (model/notebook.js). The general search (solver.js) learns almost nothing
// from the pages until nearly everybody is placed, so it cannot finish a large case. Here what is left open is kept as two sets,
// the cells each person can still take and the people each page can still belong to, and narrowed until nothing changes; only
// then a cell is tried. Every narrowing removes only what no solution can have, and a finished placement is judged by the same
// predicates as everywhere else, so the solutions are the same ones.
import { buildPredicates, buildPredicate } from "./predicates/index.js";
import { dependenciesOf } from "./predicates/dependencies.js";
import { matchPages } from "./predicates/notebook.js";
import { hasForged, partsOf, isPage, pagesOf, suspectsOf, names } from "../model/notebook.js";
import { zoneAt } from "./predicates/helpers.js";
import { isOccupiable } from "../model/grid.js";
import { lineKeyFns } from "../model/sectors.js";

export function solveNotebook(puzzle, options = {}) {
  const {
    maxSolutions = 2,
    fixedPlacements = null,
    maxNodes = Infinity,
    maxWork = Infinity,
    stats = null,
    domains = null,
    slice = null,
    deadline = null,
    shouldStop = null,
    onProgress = null,
  } = options;

  const characters = puzzle.characters;
  const count = characters.length;
  const suspects = suspectsOf(puzzle);
  const { rows, cols } = puzzle.grid.size;
  const { rowKey, colKey, pillarKey } = lineKeyFns(puzzle.grid);
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (isOccupiable(puzzle.grid, r, c)) cells.push({ row: r, col: c });
  const words = Math.ceil(cells.length / 32);
  const empty = () => new Uint32Array(words);
  const has = (set, i) => (set[i >>> 5] >>> (i & 31)) & 1;
  const add = (set, i) => (set[i >>> 5] |= 1 << (i & 31));
  const listOf = (set) => {
    const out = [];
    for (let w = 0; w < words; w++) for (let bits = set[w]; bits; bits &= bits - 1) out.push(w * 32 + 31 - Math.clz32(bits & -bits));
    return out;
  };
  // the cells two different people can take at once
  const free = cells.map((a) => {
    const set = empty();
    cells.forEach((b, j) => {
      const clash =
        rowKey(a.row, a.col) === rowKey(b.row, b.col) ||
        colKey(a.row, a.col) === colKey(b.row, b.col) ||
        (pillarKey && pillarKey(a.row, a.col) === pillarKey(b.row, b.col));
      if (!clash) add(set, j);
    });
    return set;
  });

  const predicates = buildPredicates(puzzle);
  const rules = predicates.filter((entry) => entry.clue.type !== "notebookRule").map((entry) => entry.predicate);
  const indexOf = new Map(characters.map((c, i) => [c.id, i]));

  // pages[p][s]: the statements of page p as said by suspect s (null: s cannot have written it). Statements are checked one
  // by one, which needs to look at fewer people. `opposite`: the forged page, where every one of them is false.
  const pageRows = (opposite) =>
    pagesOf(puzzle).map((clue) =>
      suspects.map((id) => {
        if (names(clue, id)) return null;
        return partsOf(clue).map((spec) => {
          const negate = !!spec.negate !== opposite;
          const part = { id: clue.id, characterId: id, type: spec.type, params: spec.params ?? {}, negate };
          const deps = dependenciesOf(part, puzzle);
          const others = deps.all ? null : [...deps.ids].filter((other) => other !== id).map((other) => indexOf.get(other));
          return { predicate: buildPredicate(part, puzzle), owner: indexOf.get(id), others, table: new Map() };
        });
      })
    );
  const truths = pageRows(false);
  const lies = hasForged(puzzle.grid) ? pageRows(true) : null;
  // With a forged page the search is run once for each page and suspect that can be the forgery and its author.
  const branches = lies ? truths.flatMap((row, page) => row.flatMap((parts, who) => (parts ? [{ page, who }] : []))) : [null];
  let pages = truths;
  let forger = -1; // the murderer's place among the characters in this branch
  const victim = characters.findIndex((c) => c.isVictim);
  const rooms = cells.map((cell) => zoneAt(puzzle, cell));
  const loose = puzzle.clues.some((clue) => !isPage(clue) && clue.characterId); // never: a clue with an owner is a page

  let evaluations = 0;
  let nodes = 0;
  let stopped = null;
  const solutions = [];

  const cellMap = new Map();
  // Is the part true (or still undecided) with its author in x and, when it speaks of one other person, that person in y?
  function partAt(part, x, y) {
    const key = x * cells.length + y;
    let verdict = part.table.get(key);
    if (verdict === undefined) {
      cellMap.clear();
      cellMap.set(characters[part.owner].id, cells[x]);
      if (part.others.length === 1) cellMap.set(characters[part.others[0]].id, cells[y]);
      evaluations++;
      verdict = part.predicate(cellMap, false) !== false;
      part.table.set(key, verdict);
    }
    return verdict;
  }
  const simple = (part) => part.others !== null && part.others.length <= 1;
  // the cells the other person of a part can take with the author in x (null: nothing to check)
  function partnersOf(state, part, x) {
    const t = part.others[0];
    return listOf(state.cells[t]).filter((y) => has(free[x], y) && partAt(part, x, y));
  }
  function supports(state, parts, x) {
    for (const part of parts) {
      if (!simple(part)) continue;
      if (part.others.length === 0) {
        if (!partAt(part, x, 0)) return false;
      } else if (partnersOf(state, part, x).length === 0) return false;
    }
    return true;
  }

  // Narrows the cells of person c to those of `keep`; true when something went.
  function narrow(state, c, keep) {
    let changed = false;
    for (let w = 0; w < words; w++) {
      const value = (state.cells[c][w] & keep[w]) >>> 0;
      if (value !== state.cells[c][w]) {
        state.cells[c][w] = value;
        changed = true;
      }
    }
    return changed;
  }

  function lines(state) {
    let changed = false;
    for (const keyOf of [rowKey, colKey]) {
      const keys = cells.map((cell) => keyOf(cell.row, cell.col));
      const all = [...new Set(keys)];
      const reach = state.cells.map((set) => new Set(listOf(set).map((i) => keys[i])));
      // a person with one line only takes it from the others
      for (let c = 0; c < count; c++) {
        if (reach[c].size !== 1) continue;
        const [line] = reach[c];
        const keep = empty();
        keys.forEach((key, i) => key !== line && add(keep, i));
        for (let d = 0; d < count; d++) if (d !== c && narrow(state, d, keep)) changed = true;
      }
      // as many lines as people: a line only one can reach is theirs
      if (all.length !== count) continue;
      for (const line of all) {
        const who = [];
        for (let c = 0; c < count; c++) if (reach[c].has(line)) who.push(c);
        if (who.length === 0) return null;
        if (who.length > 1) continue;
        const keep = empty();
        keys.forEach((key, i) => key === line && add(keep, i));
        if (narrow(state, who[0], keep)) changed = true;
      }
    }
    return changed;
  }

  function owners(state) {
    let changed = false;
    for (let p = 0; p < pages.length; p++) {
      for (let s = 0; s < suspects.length; s++) {
        if (!(state.owners[p] & (1 << s))) continue;
        const c = indexOf.get(suspects[s]);
        if (!listOf(state.cells[c]).some((x) => supports(state, pages[p][s], x))) {
          state.owners[p] &= ~(1 << s);
          changed = true;
        }
      }
    }
    // one page each: an author goes when no full sharing of the pages gives them that page
    const allowed = () => state.owners.map((mask) => suspects.map((_, s) => !!(mask & (1 << s))));
    if (!matchPages(allowed())) return null;
    for (let p = 0; p < pages.length; p++) {
      for (let s = 0; s < suspects.length; s++) {
        if (!(state.owners[p] & (1 << s))) continue;
        const trial = allowed();
        trial[p] = suspects.map((_, other) => other === s);
        if (!matchPages(trial)) {
          state.owners[p] &= ~(1 << s);
          changed = true;
        }
      }
    }
    return changed;
  }

  // Everybody wrote one of the pages that can still be theirs (only when there is a page for each of them).
  function authors(state) {
    if (pages.length !== suspects.length) return false;
    let changed = false;
    for (let s = 0; s < suspects.length; s++) {
      const c = indexOf.get(suspects[s]);
      const keep = empty();
      for (const x of listOf(state.cells[c])) {
        if (pages.some((page, p) => state.owners[p] & (1 << s) && supports(state, page[s], x))) add(keep, x);
      }
      if (narrow(state, c, keep)) changed = true;
    }
    return changed;
  }

  // Whoever a page speaks of stands where at least one possible author can say it.
  function targets(state) {
    let changed = false;
    for (let p = 0; p < pages.length; p++) {
      const keeps = new Map(); // person -> cells some possible author allows
      const open = new Set(); // people some possible author says nothing about
      const mentioned = new Set(
        pages[p].flatMap((parts) => (parts ?? []).filter((part) => simple(part) && part.others.length).map((part) => part.others[0]))
      );
      for (let s = 0; s < suspects.length; s++) {
        if (!(state.owners[p] & (1 << s))) continue;
        const c = indexOf.get(suspects[s]);
        const parts = pages[p][s];
        for (const t of mentioned) {
          const about = parts.filter((part) => simple(part) && part.others[0] === t);
          if (about.length === 0) {
            open.add(t);
            continue;
          }
          if (!keeps.has(t)) keeps.set(t, empty());
          const keep = keeps.get(t);
          for (const x of listOf(state.cells[c])) {
            if (!supports(state, parts, x)) continue;
            let ys = null;
            for (const part of about) {
              const these = partnersOf(state, part, x);
              ys = ys ? ys.filter((y) => these.includes(y)) : these;
            }
            for (const y of ys) add(keep, y);
          }
        }
      }
      for (const [t, keep] of keeps) if (!open.has(t) && narrow(state, t, keep)) changed = true;
    }
    return changed;
  }

  // The rules that are not pages (the victim's room among them), with the people already settled and one cell tried.
  function scene(state) {
    const settled = new Map();
    for (let c = 0; c < count; c++) {
      const list = listOf(state.cells[c]);
      if (list.length === 1) settled.set(characters[c].id, cells[list[0]]);
    }
    let changed = false;
    for (let c = 0; c < count; c++) {
      const id = characters[c].id;
      const own = settled.get(id);
      if (own) continue;
      const keep = empty();
      const trial = new Map(settled);
      for (const x of listOf(state.cells[c])) {
        trial.set(id, cells[x]);
        evaluations += rules.length;
        if (rules.every((rule) => rule(trial, trial.size === count) !== false)) add(keep, x);
      }
      if (narrow(state, c, keep)) changed = true;
    }
    return changed;
  }

  // Two people: a cell of one must leave a cell to every other.
  function pairs(state) {
    let changed = false;
    for (let c = 0; c < count; c++) {
      const keep = empty();
      for (const x of listOf(state.cells[c])) {
        if (state.cells.every((set, d) => d === c || set.some((bits, w) => bits & free[x][w]))) add(keep, x);
      }
      if (narrow(state, c, keep)) changed = true;
    }
    return changed;
  }

  // The forger is the one other person in the victim's room.
  function company(state) {
    if (forger < 0 || victim < 0) return false;
    let changed = false;
    for (const [one, other] of [
      [victim, forger],
      [forger, victim],
    ]) {
      const keep = empty();
      const partners = listOf(state.cells[other]);
      for (const x of listOf(state.cells[one])) {
        if (rooms[x] !== null && partners.some((y) => rooms[y] === rooms[x] && has(free[x], y))) add(keep, x);
      }
      if (narrow(state, one, keep)) changed = true;
    }
    const where = new Set(listOf(state.cells[victim]).map((x) => rooms[x]));
    if (where.size !== 1) return changed;
    const outside = empty();
    rooms.forEach((room, x) => !where.has(room) && add(outside, x));
    for (let c = 0; c < count; c++) if (c !== victim && c !== forger && narrow(state, c, outside)) changed = true;
    return changed;
  }

  const STEPS = [lines, owners, authors, targets, company, scene, pairs];
  function timeIsUp() {
    if ((deadline != null && performance.now() >= deadline) || (shouldStop && shouldStop())) stopped = "time";
    if (evaluations >= maxWork) stopped = "work";
    return !!stopped;
  }
  function settle(state) {
    for (let quiet = 0, i = 0; quiet < STEPS.length; i = (i + 1) % STEPS.length) {
      if (timeIsUp()) return false;
      const changed = STEPS[i](state);
      if (changed === null || state.cells.some((set) => set.every((bits) => !bits)) || state.owners.some((mask) => !mask)) return false;
      quiet = changed ? 0 : quiet + 1;
    }
    return true;
  }

  function search(state, from, share) {
    if (solutions.length >= maxSolutions || stopped) return;
    if (++nodes > maxNodes) return void (stopped = "nodes");
    if (!settle(state)) return void (stopped || onProgress?.(from + share));
    let next = -1;
    let fewest = Infinity;
    for (let c = 0; c < count; c++) {
      const n = listOf(state.cells[c]).length;
      if (n > 1 && n < fewest) [next, fewest] = [c, n];
    }
    if (next < 0) {
      const map = new Map(characters.map((c, i) => [c.id, cells[listOf(state.cells[i])[0]]]));
      evaluations += predicates.length;
      const known = solutions.some((found) =>
        found.every((p) => map.get(p.characterId).row === p.row && map.get(p.characterId).col === p.col)
      );
      if (!known && predicates.every(({ predicate }) => predicate(map, true) !== false)) {
        solutions.push(characters.map((c) => ({ characterId: c.id, row: map.get(c.id).row, col: map.get(c.id).col })));
      }
      onProgress?.(from + share);
      return;
    }
    listOf(state.cells[next]).forEach((x, i) => {
      const copy = { cells: state.cells.map((set) => set.slice()), owners: state.owners.slice() };
      copy.cells[next].fill(0);
      add(copy.cells[next], x);
      search(copy, from + (share * i) / fewest, share / fewest);
    });
  }

  const start = {
    cells: characters.map((c) => {
      const set = empty();
      const fixed = fixedPlacements?.get(c.id);
      const limit = fixed ? [fixed] : (domains?.get(c.id) ?? cells);
      const keys = new Set(limit.map((p) => p.row * cols + p.col));
      cells.forEach((cell, i) => keys.has(cell.row * cols + cell.col) && add(set, i));
      return set;
    }),
    owners: pages.map((page) => page.reduce((mask, parts, s) => (parts ? mask | (1 << s) : mask), 0)),
  };
  // a parallel search asks for slices: this one is not split, the first slice does it all
  if (!loose && count > 0 && (!slice || slice.index === 0)) {
    branches.forEach((branch, i) => {
      const owners = start.owners.slice();
      pages = truths;
      forger = -1;
      if (branch) {
        const { page, who } = branch;
        forger = indexOf.get(suspects[who]);
        pages = truths.map((row, p) => (p === page ? lies[p] : row));
        owners.forEach((mask, p) => (owners[p] = p === page ? 1 << who : mask & ~(1 << who)));
      }
      search({ cells: start.cells.map((set) => set.slice()), owners }, i / branches.length, 1 / branches.length);
    });
  }

  if (stats) {
    stats.nodesVisited = nodes;
    stats.evaluations = evaluations;
    stats.nodeCapHit = stopped === "nodes";
    stats.workCapHit = stopped === "work";
    stats.timedOut = stopped === "time";
  }
  return solutions;
}
