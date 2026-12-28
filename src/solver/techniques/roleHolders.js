// «Somebody has to be the outlaw»: a reasoning of the human solver on the cases with hidden roles, kept apart from engine.js, which
// passes in what it uses of its own (`tools`). When the case says how many people have a role (or a clue speaks of «every outlaw», so there
// is at least one), those people need a place too, whoever they are:
//   - a cell that would leave the role without enough people who can still have it, each with a place of their own, goes;
//   - a role goes when nobody else could then make up the number;
//   - when the people who must have one of some roles are as many as those roles allow («three have a role», and three certainly do),
//     nobody else has any of them;
//   - when the places of that role are all in a group of cells that holds just as many people («two people were on a bed», «all the
//     outlaws were on a bed», two outlaws), whoever is there has the role.
import { roleAllowsCell } from "../../model/roles.js";

const MAX_WAYS = 400; // ways of placing the holders tried for one cell; past it the cell stays

export function roleHolders(ctx, state, rec, tools) {
  if (!ctx.roleful) return 0;
  const { open, removeCells, record, narrowRoles, countsOf, clash } = tools;
  const shared = rolesTaken(ctx, state, rec, tools);
  if (shared > 0) return shared;
  for (const { id: role } of ctx.puzzle.roles.defs) {
    const exact = ctx.puzzle.roles.counts?.[role];
    const wanted = Number.isInteger(exact) ? exact : spokenOf(ctx, tools, role) ? 1 : 0;
    if (wanted === 0) continue;
    // where each person could be with that role
    const places = new Map();
    for (const { id } of ctx.puzzle.characters) {
      if (!state.roles.get(id).has(role)) continue;
      const cells = placesWith(ctx, state, id, role);
      if (cells.length > 0) places.set(id, cells);
    }
    if (places.size < wanted) {
      state.dead = true;
      return 1;
    }
    const certain = [...places.keys()].filter((id) => state.roles.get(id).size === 1);
    // can `need` more of them be found, away from `at` and without `but`?
    const enough = (need, at, but) => {
      if (need <= 0) return true;
      const left = [];
      for (const [id, cells] of places) {
        if (id === but) continue;
        const free = at ? cells.filter((cell) => !clash(ctx, at, cell)) : cells;
        if (free.length > 0) left.push({ id, free });
        else if (certain.includes(id)) return false;
      }
      if (left.length < need) return false;
      let ways = 0;
      const walk = (from, taken) => {
        if (taken.length === need) return true;
        for (let i = from; i <= left.length - (need - taken.length); i++)
          for (const cell of left[i].free) {
            if (taken.some((t) => clash(ctx, t, cell))) continue;
            ctx.tick();
            if (++ways > MAX_WAYS) return true; // not decided
            if (walk(i + 1, [...taken, cell])) return true;
          }
        return false;
      };
      return walk(0, []);
    };
    let total = 0;
    const clueIds = ctx.roleInfos.filter((i) => i.clue.id !== null && speaksOf(i.clue, role)).map((i) => i.clue.id);
    for (const { id } of open) {
      const mine = new Set(places.get(id) ?? []);
      const known = state.roles.get(id);
      const gone = [];
      let asHolder = false;
      for (const cell of state.domains.get(id)) {
        const canHold = mine.has(cell) && enough(wanted - 1, cell, id);
        asHolder ||= canHold;
        const canNot = !(known.size === 1 && known.has(role)) && enough(wanted, cell, id);
        if (!canHold && !canNot) gone.push(cell);
      }
      if (gone.length > 0) {
        total += removeCells(state, id, gone);
        record(ctx, rec, "roleHolders", {
          characterId: id,
          eliminated: gone,
          clueIds,
          byCharacterIds: [...places.keys()].filter((p) => p !== id),
        });
        if (state.dead) return total;
      }
      if (!asHolder && known.has(role) && known.size > 1) total += withoutRole(ctx, state, rec, tools, id, role, clueIds);
    }
    if (total > 0) return total;
    if (!Number.isInteger(exact)) continue;
    // a group of cells with as many people as the role has, and all the places of the role in it
    for (const { clue, k, region } of countsOf(ctx)) {
      if (k !== exact) continue;
      const inside = (cell) => region.some((c) => c.row === cell.row && c.col === cell.col);
      if (![...places.values()].every((cells) => cells.every(inside))) continue;
      for (const { id } of ctx.puzzle.characters) {
        const cells = state.confirmed.has(id) ? [state.confirmed.get(id)] : state.domains.get(id);
        if (cells.every(inside) && state.roles.get(id).size > 1) {
          narrowRoles(ctx, state, id, new Set(state.roles.get(id).has(role) ? [role] : []));
          record(ctx, rec, "roleHolders", { characterId: id, role, rolesOut: [], clueIds: [clue.id, ...clueIds] });
          total++;
        }
        if (state.dead) return total || 1;
        if (state.confirmed.has(id)) continue;
        const mine = new Set(places.get(id) ?? []);
        const gone = cells.filter((cell) => inside(cell) && !mine.has(cell));
        if (gone.length === 0) continue;
        total += removeCells(state, id, gone);
        record(ctx, rec, "roleHolders", { characterId: id, eliminated: gone, clueIds: [clue.id, ...clueIds] });
        if (state.dead) return total;
      }
      if (total > 0) return total;
    }
  }
  return 0;
}

// The people who can only have roles among these are as many as these roles have: they take them all.
function rolesTaken(ctx, state, rec, { narrowRoles, record }) {
  const counts = ctx.puzzle.roles.counts ?? {};
  const counted = ctx.puzzle.roles.defs.map((def) => def.id).filter((role) => Number.isInteger(counts[role]));
  for (let mask = 1; mask < 1 << counted.length; mask++) {
    const some = counted.filter((_, i) => mask & (1 << i));
    const room = some.reduce((sum, role) => sum + counts[role], 0);
    ctx.tick();
    const holders = [...state.roles].filter(([, set]) => [...set].every((role) => some.includes(role))).map(([id]) => id);
    if (holders.length > room) {
      state.dead = true;
      return 1;
    }
    if (holders.length < room) continue;
    let total = 0;
    for (const [id, set] of state.roles) {
      if (holders.includes(id)) continue;
      const keep = new Set([...set].filter((role) => !some.includes(role)));
      if (keep.size === set.size) continue;
      const rolesOut = [...set].filter((role) => some.includes(role));
      narrowRoles(ctx, state, id, keep);
      const role = keep.size === 1 ? { role: [...keep][0] ?? "" } : {};
      record(ctx, rec, "roleHolders", { characterId: id, rolesOut, clueIds: [], byCharacterIds: holders, ...role });
      total++;
      if (state.dead) return total;
    }
    if (total > 0) return total;
  }
  return 0;
}

function withoutRole(ctx, state, rec, { narrowRoles, record }, id, role, clueIds) {
  const keep = new Set(state.roles.get(id));
  keep.delete(role);
  narrowRoles(ctx, state, id, keep);
  record(ctx, rec, "roleHolders", { characterId: id, rolesOut: [role], clueIds });
  return 1;
}

// The cells a person can still take where nothing forbids them that role.
function placesWith(ctx, state, id, role) {
  const placed = state.confirmed.get(id);
  const known = ctx.puzzle.roleOf;
  const before = known.get(id);
  const had = known.has(id);
  const map = new Map(state.confirmed);
  known.set(id, role);
  const cells = (placed ? [placed] : state.domains.get(id)).filter((cell) => {
    if (!roleAllowsCell(ctx.puzzle, role, cell.row, cell.col)) return false;
    map.set(id, cell);
    return ctx.roleInfos.every((info) => (ctx.tick(), info.predicate(map, false) !== false));
  });
  if (had) known.set(id, before);
  else known.delete(id);
  return cells;
}

// Does a clue speak of the people with this role, whoever they are?
const speaksOf = (clue, role) => !clue.characterId && clue.params?.roleId === role;
// ... and as of people there are: «every outlaw was in a corner» is said of somebody
function spokenOf(ctx, tools, role) {
  return tools
    .trueClues(ctx.puzzle)
    .some((clue) => clue.type === "roleSatisfies" && !clue.negate && clue.params?.quantifier !== "none" && speaksOf(clue, role));
}
