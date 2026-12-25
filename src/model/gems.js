// The gem rush: nobody has to stand on a gem to have it. Rows and columns hold one person each, so every gem has two rivals, the
// person of its row and the person of its column: the one fewer steps away grabs it (walls and furniture do not matter), and with
// the same number of steps it stays on the ground. Whoever stands on a gem is at no steps: it is theirs. `grid.gems = true`;
// without the field a gem is only an object on the floor. Everybody plays, the victim too.
import { t } from "../i18n/i18n.js";
import { isOccupiable } from "./grid.js";

export const GEM_TYPE = "gem";
export const hasGems = (grid) => grid?.gems === true;
export const gemCells = (grid) => grid.objects.filter((o) => o.typeId === GEM_TYPE).map(({ row, col }) => ({ row, col }));

export function setGems(grid, on) {
  if (on) grid.gems = true;
  else delete grid.gems;
}

export const inReach = (gem, at) => gem.row === at.row || gem.col === at.col;
export const stepsTo = (gem, at) => Math.abs(gem.row - at.row) + Math.abs(gem.col - at.col);

// Who has a gem when these people ([{ id, row, col }]) are on the map: { owner: id | null, rivals: how many can reach it }.
export function gemOwner(gem, people) {
  const rivals = people.filter((p) => inReach(gem, p)).sort((a, b) => stepsTo(gem, a) - stepsTo(gem, b));
  const [first, second] = rivals;
  const tie = first && second && stepsTo(gem, first) === stepsTo(gem, second);
  return { owner: first && !tie ? first.id : null, rivals: rivals.length };
}

// A reasoning may know more than who is already on the map: which cells somebody still to come can really take. It says so about
// the map of placements it is about to ask with (`canCome(row, col)`), and the gems are read with that in mind.
const COMERS = new WeakMap();
export const knowComers = (placed, canCome) => COMERS.set(placed, canCome);

// What can still become of each gem with only some of the people on the map, whatever the others do. Asked at every step of a
// search, so what only depends on the map is worked out once. -> read(placed: Map id -> { row, col }, isComplete), which gives
// one answer per gem: { owner: the id that has it or can still have it (the one on the map), others: somebody still to come can
// have it, floor: it can stay on the ground }.
export function gemReader(puzzle) {
  const { grid, characters } = puzzle;
  const { rows, cols } = grid.size;
  const indices = (n) => Array.from({ length: n }, (_, i) => i);
  // for each gem: how far each cell of its column (by row) and of its row (by column) is; -1 where nobody can stand
  const gems = gemCells(grid).map((gem) => ({
    ...gem,
    down: indices(rows).map((row) => (isOccupiable(grid, row, gem.col) ? Math.abs(row - gem.row) : -1)),
    along: indices(cols).map((col) => (isOccupiable(grid, gem.row, col) ? Math.abs(col - gem.col) : -1)),
  }));
  // (a line may also stay empty, when there are fewer people than lines)
  const spareRows = characters.length < rows;
  const spareCols = characters.length < cols;
  return (placed, isComplete) => {
    const canCome = COMERS.get(placed);
    const byRow = new Array(rows).fill(null);
    const byCol = new Array(cols).fill(null);
    for (const [id, at] of placed) {
      byRow[at.row] = { id, at };
      byCol[at.col] = { id, at };
    }
    return gems.map(({ row, col, down, along }) => {
      const a = byRow[row];
      const b = byCol[col];
      const left = a ? Math.abs(a.at.col - col) : -1;
      const top = b ? Math.abs(b.at.row - row) : -1;
      if (isComplete || (a && b) || left === 0 || top === 0) {
        const owner = !a && !b ? null : !b ? a.id : !a ? b.id : a.id === b.id || left < top ? a.id : top < left ? b.id : null;
        return { owner, others: false, floor: owner === null };
      }
      if (!a && !b) return { owner: null, others: true, floor: true };
      // one rival is there, the other can still take these cells of the gem's column (or row)
      const mine = a ?? b;
      const own = a ? left : top;
      const reach = a ? down : along;
      const used = a ? byRow : byCol;
      let further = a ? spareCols : spareRows;
      let closer = false;
      let even = false;
      let any = false;
      for (let i = 0; i < reach.length; i++) {
        if (reach[i] < 0 || used[i] || (canCome && !(a ? canCome(i, col) : canCome(row, i)))) continue;
        any = true;
        if (reach[i] > own) further = true;
        else if (reach[i] < own) closer = true;
        else even = true;
      }
      return { owner: further || !any ? mine.id : null, others: closer, floor: even };
    });
  };
}

export function gemProblems(grid) {
  if (grid?.gems === undefined) return [];
  // (a building with floors has its own rows and columns: the two rules do not go together)
  return grid.gems === true && !grid.sectors ? [] : [t("Le gemme del caso non sono valide.")];
}
