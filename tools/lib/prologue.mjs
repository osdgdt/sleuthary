// The prologue of a campaign («caso 0»): a small easy case without any special rule, solved step by step in the very words a
// friend would use at the table. The map comes from the author (`make(seed)`, a case spec as campaign-build.mjs reads it); the
// clues are chosen here, only among the plainest kinds, and only sets that fall to the simplest reasoning are kept: every
// person stands on the one cell left once their own clues are read and the rows and columns already taken are crossed out.
// The steps are written into `puzzle.walkthrough` (with `guide: true`), which player/lessonView.js shows after the rules.
import { baseOf, finish } from "./campaign-build.mjs";
import { rng } from "./author.mjs";
const { isOccupiable, zoneOfCell } = await import("../../src/model/grid.js");
const { describeClue } = await import("../../src/model/clueTypes.js");
const { buildPredicate } = await import("../../src/solver/predicates/index.js");
const { checkUniqueness } = await import("../../src/solver/validator.js");
const { humanSolve } = await import("../../src/solver/techniques/engine.js");
const { validatePuzzleShape } = await import("../../src/model/puzzle.js");

const cell = ({ row, col }) => `R${row + 1} C${col + 1}`;
const list = (items) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`);
const either = (items) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} o ${items.at(-1)}`);
const COMPASS = {
  north: ["a nord", "più in alto"],
  south: ["a sud", "più in basso"],
  west: ["a ovest", "più a sinistra"],
  east: ["a est", "più a destra"],
};

// The plain clues that are true of a person in the solution.
function candidates(puzzle, person, at) {
  const { grid } = puzzle;
  const out = [];
  const own = zoneOfCell(grid, at.row, at.col);
  out.push({ kind: "room", type: "inRoom", params: { zoneId: own } });
  for (const typeId of new Set(grid.objects.map((o) => o.typeId))) {
    out.push({ kind: "near", type: "adjacent", params: { targetId: `objtype:${typeId}` } });
    out.push({ kind: "on", type: "onObjectType", params: { objectTypeId: typeId } });
  }
  out.push({ kind: "corner", type: "inCorner", params: {} });
  for (const other of puzzle.characters)
    if (other.id !== person.id && !other.isVictim)
      for (const direction of Object.keys(COMPASS))
        out.push({ kind: "way", type: "directionDistance", params: { direction, targetId: other.id } });
  const pm = new Map(puzzle.solution.placements.map((p) => [p.characterId, { row: p.row, col: p.col }]));
  return out
    .map((k) => ({ ...k, characterId: person.id, negate: false, id: "x" }))
    .filter((k) => buildPredicate(k, puzzle)(pm, true) === true);
}

// Solves with the reasoning above. -> the steps, or null when that is not enough.
function solve(puzzle, clues) {
  const { grid } = puzzle;
  const people = puzzle.characters.filter((c) => !c.isVictim);
  const victim = puzzle.characters.find((c) => c.isVictim);
  const cells = [];
  for (let row = 0; row < grid.size.rows; row++)
    for (let col = 0; col < grid.size.cols; col++) if (isOccupiable(grid, row, col)) cells.push({ row, col });
  const placed = new Map();
  const free = (c) => ![...placed.values()].some((p) => p.row === c.row || p.col === c.col);
  // the clues one can already read (a direction needs the other person on the map), and the cells they allow by themselves
  const readable = (who) => clues.filter((k) => k.characterId === who.id && (k.kind !== "way" || placed.has(k.params.targetId)));
  const allowed = (mine, who) => {
    const tests = mine.map((k) => buildPredicate(k, puzzle));
    return cells.filter((c) => tests.every((test) => test(new Map(placed).set(who.id, c), true) === true));
  };
  const steps = [];
  const noted = new Map();
  while (placed.size < people.length) {
    let done = false;
    const waiting = people.filter((p) => !placed.has(p.id));
    const views = waiting.map((who) => {
      const mine = readable(who);
      const all = mine.length ? allowed(mine, who) : cells;
      return { who, mine, all, left: all.filter(free) };
    });
    // whoever was noted before comes first, then the shortest explanation
    const sure = views
      .filter((v) => v.left.length === 1 && v.mine.length > 0)
      .sort((a, b) => (noted.has(b.who.id) ? 1 : 0) - (noted.has(a.who.id) ? 1 : 0) || a.all.length - b.all.length)[0];
    if (sure) {
      if (sure.all.length > 7) return null;
      steps.push({ kind: "place", ...sure, taken: new Map(placed), before: noted.get(sure.who.id) });
      placed.set(sure.who.id, sure.left[0]);
      done = true;
    }
    // a note is worth telling once, early on, for somebody with two or three cells left
    if (placed.size > 0 && noted.size === 0) {
      const maybe = people
        .filter((p) => !placed.has(p.id))
        .map((who) => {
          const mine = readable(who);
          const all = mine.length ? allowed(mine, who) : cells;
          return { who, mine, all, left: all.filter(free) };
        })
        .find((v) => v.mine.length > 0 && v.left.length >= 2 && v.left.length <= 3 && v.all.length <= 7);
      if (maybe) {
        steps.push({ kind: "note", ...maybe, taken: new Map(placed) });
        noted.set(maybe.who.id, maybe);
      }
    }
    if (!done) return null;
  }
  const last = cells.filter(free);
  if (last.length !== 1) return null;
  const room = zoneOfCell(grid, last[0].row, last[0].col);
  const near = people.filter((p) => zoneOfCell(grid, placed.get(p.id).row, placed.get(p.id).col) === room);
  if (near.length !== 1) return null;
  steps.push({ kind: "victim", who: victim, left: last, taken: new Map(placed), room });
  steps.push({ kind: "killer", who: near[0], victim, room });
  return steps;
}

const to = (name) => (/^A/i.test(name) ? `ad ${name}` : `a ${name}`);
const her = (person) => person.gender === "female";

// ---- the words
function tell(puzzle, steps, { theft = false } = {}) {
  const name = new Map(puzzle.characters.map((c) => [c.id, c]));
  const zoneName = (id) => puzzle.grid.zones.find((z) => z.id === id).name;
  const quote = (k) => `«${describeClue(k, puzzle).replace(/\.$/, "")}»`;
  // why some of the cells the clues allow are not free any more
  const crossed = (all, taken) => {
    const why = new Map();
    for (const c of all)
      for (const [id, at] of taken)
        if (at.row === c.row || at.col === c.col) {
          const reason =
            at.row === c.row ? `la riga ${c.row + 1} è di ${name.get(id).name}` : `la colonna ${c.col + 1} è di ${name.get(id).name}`;
          why.set(reason, [...(why.get(reason) ?? []), cell(c)]);
          break;
        }
    return [...why].map(([reason, cells]) => `${list(cells)} no, perché ${reason}`);
  };
  // what a kind of clue means is said in full the first time only
  const RULE = {
    room: "contano solo le caselle libere di quella stanza",
    near: "di fianco, sopra o sotto, nella stessa stanza e mai in diagonale",
    on: "proprio su quella casella, e lì si può stare",
    corner: "gli angoli della mappa sono quattro",
  };
  const explained = new Set();
  const reading = (k, taken) => {
    if (RULE[k.kind]) {
      if (explained.has(k.kind)) return `${quote(k)}.`;
      explained.add(k.kind);
      return `${quote(k)}: ${RULE[k.kind]}.`;
    }
    const at = taken.get(k.params.targetId);
    const other = name.get(k.params.targetId);
    const where =
      k.params.direction === "north" || k.params.direction === "south" ? `nella riga ${at.row + 1}` : `nella colonna ${at.col + 1}`;
    return `${quote(k)}: ${other.name} è ${where}, quindi ${her(name.get(k.characterId)) ? "lei" : "lui"} è ${COMPASS[k.params.direction][1]}.`;
  };
  const out = [];
  steps.forEach((step, i) => {
    const { who } = step;
    if (step.kind === "victim") {
      const rows = puzzle.grid.size.rows;
      const cols = puzzle.grid.size.cols;
      const at = step.left[0];
      out.push({
        text: `${who.name} è ${theft ? (her(who) ? "la derubata" : "il derubato") : "la vittima"} e non ha indizi, ma non servono. Le righe e le colonne sono ${rows === cols ? rows : `${rows} e ${cols}`} come le persone: senza nessuno restano solo la riga ${at.row + 1} e la colonna ${at.col + 1}. È in ${cell(at)}.`,
        place: [who.id],
        clues: [],
      });
      return;
    }
    if (step.kind === "killer") {
      const crime = theft ? (her(who) ? "è la ladra" : "è il ladro") : her(who) ? "è l'assassina" : "è l'assassino";
      out.push({
        text: `Ultima domanda: chi è stato? ${step.victim.name} è in questa stanza: ${zoneName(step.room)}. Lì dentro c'è una sola altra persona, ${who.name}: ${crime}. Caso risolto!`,
        clues: [],
      });
      return;
    }
    const clues = step.mine.map((k) => k.id);
    const open =
      i === 0
        ? `Si comincia da chi ha l'indizio più preciso: ${who.name}.`
        : step.before
          ? `Torniamo ${to(who.name)}, che avevamo lasciato con le note.`
          : `Passiamo ${to(who.name)}.`;
    const fresh = step.before ? step.mine.filter((k) => !step.before.mine.some((old) => old.id === k.id)) : step.mine;
    const words = [open, ...fresh.map((k) => reading(k, step.taken))];
    const from = step.before ? step.before.left : step.all;
    const gone = crossed(from, step.taken);
    if (step.before) words.push(`Erano rimaste ${from.length === 2 ? "due" : "tre"} caselle: ${list(from.map(cell))}.`);
    else if (from.length > 1) words.push(`Le caselle giuste sono ${list(from.map(cell))}.`);
    if (gone.length) words.push(`${gone.join("; ")}.`.replace(/^./, (c) => c.toUpperCase()));
    if (step.kind === "note") {
      words.push(
        `Può essere in ${either(step.left.map(cell))}: non lo sappiamo ancora, quindi mettiamo una nota in ognuna e andiamo avanti.`
      );
      out.push({ text: words.join(" "), maybe: [{ who: who.id, cells: step.left.map((c) => [c.row, c.col]) }], clues });
      return;
    }
    const at = step.left[0];
    words.push(
      from.length === 1 && !step.before
        ? `C'è un solo posto così: ${cell(at)}. ${who.name} è lì.`
        : `Resta solo ${cell(at)}: ${who.name} è lì.`
    );
    if (i === 0) words.push("Le croci sulla sua riga e sulla sua colonna si mettono da sole.");
    out.push({ text: words.join(" "), place: [who.id], clues });
  });
  return out;
}

// The case as the game has it, and whether the human solver finds it easy.
const finished = (spec, c, base, chosen) =>
  finish(
    spec,
    { ...c, difficulty: "easy" },
    base,
    chosen.map(({ characterId, type, params }) => ({ characterId, type, params, negate: false }))
  );
function isEasy(puzzle) {
  const human = humanSolve(puzzle, { maxWork: 2_000_000 });
  return human.status === "solved" && (human.level ?? "easy") === "easy";
}

// ---- the search
// `make(seed)` -> a case spec with { key, title, map, zones, objects, cast, solution, briefing, resolution, intro?, outro?, story? }.
// Returns { entry (the case of the pack), seed, report }.
export function buildPrologue(make, { key, seeds = 60, draws = 400, author } = {}) {
  let best = null;
  for (let seed = 1; seed <= seeds; seed++) {
    let c;
    try {
      c = make(seed);
    } catch {
      continue; // no solution on this map
    }
    const spec = { key: `${key}_prologo`, style: "book", author, level: "easy", tense: "past" };
    const { puzzle: base } = baseOf(spec, c);
    const random = rng(seed * 7919);
    const at = new Map(base.solution.placements.map((p) => [p.characterId, p]));
    const suspects = base.characters.filter((p) => !p.isVictim);
    const pools = suspects.map((p) => candidates(base, p, at.get(p.id)));
    const draw = (pool) => {
      const kinds = [...new Set(pool.map((k) => k.kind))];
      const kind = kinds[Math.floor(random() * kinds.length)];
      const some = pool.filter((k) => k.kind === kind);
      return some[Math.floor(random() * some.length)];
    };
    for (let n = 0; n < draws; n++) {
      const chosen = pools.flatMap((pool) => {
        const first = draw(pool);
        const second = random() < 0.45 ? draw(pool) : null;
        return second && second.kind !== first.kind ? [first, second] : [first];
      });
      chosen.forEach((k, i) => (k = chosen[i] = { ...k, id: `k${i + 1}` }));
      if (chosen.length > 6) continue;
      const kinds = new Set(chosen.map((k) => k.kind));
      if (!kinds.has("near") || !kinds.has("way") || kinds.size < 4) continue;
      const steps = solve(base, chosen);
      if (!steps) continue;
      // one note, taken up again later: the reasoning every case is made of
      const back = steps.findIndex((s) => s.before);
      if (back < 0 || steps.findIndex((s) => s.kind === "note") === back - 1) continue;
      if (steps[0].all.length !== 1) continue;
      // every clue is read at some point
      if (!chosen.every((k) => steps.some((s) => s.mine?.some((m) => m.id === k.id)))) continue;
      const score =
        kinds.size * 3 -
        chosen.length +
        (steps.find((s) => s.kind === "note").left.length === 2 ? 1 : 0) -
        steps.reduce((sum, s) => sum + (s.all?.length ?? 0), 0) * 0.25;
      if ((best && score <= best.score) || !isEasy(finished(spec, c, base, chosen).puzzle)) continue;
      best = { score, seed, c, spec, base, chosen, steps };
    }
    if (best && seed - best.seed > 12) break;
  }
  if (!best) throw new Error(`${key}: nessun prologo trovato`);
  const { c, spec, base, chosen, seed } = best;
  const { puzzle, murderer } = finished(spec, c, base, chosen);
  const kindOf = new Map(chosen.map((k, i) => [`k${i + 1}`, k.kind]));
  const told = solve(
    puzzle,
    puzzle.clues.map((k) => ({ ...k, kind: kindOf.get(k.id) }))
  );
  puzzle.walkthrough = { title: "Passo per passo", guide: true, steps: tell(puzzle, told, { theft: c.story === "theft" }) };
  const shape = validatePuzzleShape(puzzle);
  if (!shape.valid) throw new Error(`${key}: ${shape.errors.join(" ")}`);
  if (!checkUniqueness(puzzle).unique) throw new Error(`${key}: il prologo non ha una sola soluzione`);
  const entry = { key: "prologo", label: c.title, prologue: true, puzzle };
  if (c.intro) entry.intro = c.intro;
  if (c.outro) entry.outro = c.outro.replaceAll("{murderer}", murderer);
  return { entry, seed, murderer };
}
