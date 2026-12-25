// A case that cannot be solved without its mechanic (`essential` in a case spec, campaign-build.mjs). An ordinary campaign case
// has one or two clues of the mechanic, and often closes without them; here they carry the case:
//   - at least `clues` of them (4), and none too many: take any one away and the case has more than one solution;
//   - without them all the case is wide open: at least `open` solutions (20).
// Pure: the solver is passed in as `count(clues, max)` -> how many solutions, up to `max`.

export const ESSENTIAL_CLUES = 4;
export const ESSENTIAL_OPEN = 20;

const shuffled = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// How many of the mechanic's clues could go without the case losing its one solution.
export const spareMechanic = (clues, isMechanic, count) =>
  clues.filter(
    (k) =>
      isMechanic(k) &&
      count(
        clues.filter((x) => x !== k),
        2
      ) === 1
  ).length;

// The ordinary clues go first, as long as the case stays closed, so that the mechanic has to carry it; then the mechanic's
// clues that are still too many. A few orders are tried, for the one that keeps the most of the mechanic (stopping at `enough`).
// -> the clues left, every one of them needed.
export function distill(clues, isMechanic, count, random, { enough = ESSENTIAL_CLUES + 1, orders = 5 } = {}) {
  let best = null;
  let most = -1;
  for (let i = 0; i < orders && most < enough; i++) {
    let left = [...clues];
    const drop = (list) => {
      for (const k of shuffled(list, random)) {
        const without = left.filter((x) => x !== k);
        if (count(without, 2) === 1) left = without;
      }
    };
    drop(left.filter((k) => !isMechanic(k)));
    drop(left.filter(isMechanic));
    const kept = left.filter(isMechanic).length;
    if (kept > most) [best, most] = [left, kept];
  }
  return best;
}

// What a careful author would not write in a case with few clues: one person's row and column (their cell, given away), the same
// direction said from both sides («Anna west of Bruno», «Bruno east of Anna»), or a «not exactly 6» that nobody would have said.
export function clumsy(clues) {
  const lines = new Set();
  const sides = new Set();
  for (const k of clues) {
    const p = k.params ?? {};
    if (k.type === "inRowOrCol" && !k.negate) {
      const other = `${k.characterId}:${p.axis === "row" ? "col" : "row"}`;
      if (lines.has(other)) return "riga e colonna della stessa persona";
      lines.add(`${k.characterId}:${p.axis}`);
    }
    if (k.type === "directionDistance") {
      const axis = p.direction === "north" || p.direction === "south" ? "row" : "col";
      const pair = `${[k.characterId, p.targetId].sort().join(":")}:${axis}`;
      if (sides.has(pair)) return "la stessa direzione detta due volte";
      sides.add(pair);
    }
    if (k.negate && p.count > 0 && /^gems(Taken|Left)$/.test(k.type)) return "un «non esattamente» sulle gemme";
    if (k.negate && p.count > 2) return "un «non esattamente» che non dice niente";
  }
  return null;
}

// Whoever is left without a clue gets one that takes nothing away from the mechanic. -> false when nobody's clue will do.
export function giveEveryoneAClue(clues, pool, people, isMechanic, count, random, attempts = 25) {
  for (const id of people) {
    if (clues.some((k) => k.characterId === id)) continue;
    const own = shuffled(
      pool.filter((k) => k.characterId === id && !k.negate),
      random
    ).slice(0, attempts);
    const fits = own.find((k) => !clumsy([...clues, k]) && spareMechanic([...clues, k], isMechanic, count) === 0);
    if (!fits) return false;
    clues.push(fits);
  }
  return true;
}

// Why the case would do without its mechanic, or null when it would not.
export function notEssential(clues, isMechanic, count, { clues: least = ESSENTIAL_CLUES, open = ESSENTIAL_OPEN } = {}) {
  if (clues.filter(isMechanic).length < least) return "pochi indizi della meccanica";
  const awkward = clumsy(clues);
  if (awkward) return awkward;
  if (
    count(
      clues.filter((k) => !isMechanic(k)),
      open
    ) < open
  )
    return "si risolve quasi senza la meccanica";
  if (spareMechanic(clues, isMechanic, count) > 0) return "un indizio della meccanica è di troppo";
  return null;
}
