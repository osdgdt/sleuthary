// Five reasonings of the human solver that look at one person AND at what is left to the others, kept apart from engine.js, which
// passes in the few things of its own they use (`tools`: open, removeCells, record, countsOf, trueClues).
//
//   scenePair    a clue about the whole scene («the only one sitting», «alone in the room») read with one other person at a time
//   companions   a clue that wants somebody («there was a woman with him») read on who that somebody can be
//   fullLines    every row (column) has somebody in it: the rows with few cells, or few people, left say where
//   fullPlaces   a place that must have somebody (no empty rooms), or a count that is already full
//   roomForAll   a cell that leaves somebody else without a place, or a count that can no longer come out right
//
// As everywhere in the human solver, a cell goes only when it is impossible: a predicate says «false» on a partial board only when
// nothing placed later can mend it, and what is not decided stays.
import { buildPredicate } from "../predicates/index.js";
import { dependenciesOf } from "../predicates/dependencies.js";
import { zoneAt } from "../predicates/helpers.js";
import { roleAllowsCell } from "../../model/roles.js";

const PAIR_MAX_CELLS = 60; // cells of the clue's owner; with more, the clue is not yet worth reading this way
const PAIR_MAX_WAYS = 2500; // pairs of cells looked at for one clue and one other person

const same = (a, b) => a.row === b.row && a.col === b.col;
// Two people cannot stand in the same row, column or (in a tower) one above the other.
export function clash(ctx, a, b) {
  if (ctx.rowKey(a.row, a.col) === ctx.rowKey(b.row, b.col) || ctx.colKey(a.row, a.col) === ctx.colKey(b.row, b.col)) return true;
  return !!ctx.pillarKey && ctx.pillarKey(a.row, a.col) === ctx.pillarKey(b.row, b.col);
}
const sameRoom = (ctx, a, b) => zoneAt(ctx.puzzle, a) === zoneAt(ctx.puzzle, b);
// Is there anything new to read since the last time? (the cells of `ids`, who is placed, the roles known)
function alreadyRead(ctx, state, name, ids) {
  const signature = `${name}|${ids.map((id) => state.cv.get(id) ?? 0).join()}|${state.confirmed.size}|${ctx.puzzle.roleOf?.size ?? 0}`;
  if (state.seen.has(signature)) return true;
  state.seen.set(signature, true);
  return false;
}
const placeOf = (state, id) => (state.confirmed.has(id) ? [state.confirmed.get(id)] : state.domains.get(id));

// «Was the only one sitting» when nobody is placed yet: with her on that chair, is there still a cell for Bruno that does not break the
// clue? And the other way round: a cell of Bruno's that breaks it wherever she is goes too.
export function scenePair(ctx, state, rec, tools) {
  const { open, removeCells, record } = tools;
  for (const info of ctx.infos) {
    const owner = info.clue.characterId;
    if (info.group !== "finished" || !owner) continue;
    const theirs = placeOf(state, owner);
    if (!theirs || theirs.length > PAIR_MAX_CELLS) continue;
    const map = new Map(state.confirmed);
    const without = new Map(); // a cell of the owner's -> who has no place left with it
    let total = 0;
    for (const other of open) {
      if (other.id === owner) continue;
      const cells = state.domains.get(other.id);
      if (cells.length * theirs.length > PAIR_MAX_WAYS) continue;
      if (alreadyRead(ctx, state, `scene|${info.clue.id}|${other.id}`, [owner, other.id])) continue;
      const good = new Set();
      for (const at of theirs) {
        map.set(owner, at);
        let any = false;
        for (const cell of cells) {
          if (clash(ctx, at, cell)) continue;
          map.set(other.id, cell);
          ctx.tick();
          if (info.predicate(map, false) === false) continue;
          any = true;
          good.add(cell);
        }
        map.delete(other.id);
        if (!any && !without.has(at)) without.set(at, other.id);
      }
      const gone = cells.filter((cell) => !good.has(cell));
      if (gone.length === 0) continue;
      total += removeCells(state, other.id, gone);
      record(ctx, rec, "scenePair", { characterId: other.id, eliminated: gone, clueIds: [info.clue.id], byCharacterIds: [owner] });
      if (state.dead) return total;
    }
    if (without.size > 0 && !state.confirmed.has(owner)) {
      const gone = [...without.keys()];
      total += removeCells(state, owner, gone);
      record(ctx, rec, "scenePair", {
        characterId: owner,
        eliminated: gone,
        clueIds: [info.clue.id],
        byCharacterIds: [...new Set(without.values())],
      });
    }
    if (total > 0) return total;
  }
  return 0;
}

// Would everybody else still have a place with these people there? `placed`: [[id, cell]]. -> true, or who has none («count» when it
// is a count that cannot come out right)
function whoIsLeftOut(ctx, state, tools, placed) {
  const isFree = (cell) => !placed.some(([, at]) => clash(ctx, at, cell));
  const others = tools.open.filter(({ id }) => !placed.some(([who]) => who === id));
  for (const { id } of others) {
    ctx.tick();
    if (!state.domains.get(id).some(isFree)) return id;
  }
  const counts = tools.countsOf(ctx);
  if (counts.length === 0) return true;
  const left = others.map(({ id }) => state.domains.get(id).filter(isFree));
  for (const { k, region } of counts) {
    const inside = (cell) => region.some((c) => same(c, cell));
    let sure = 0;
    let maybe = 0;
    for (const at of state.confirmed.values()) if (inside(at)) sure++;
    for (const [, at] of placed) if (inside(at)) sure++;
    for (const cells of left) {
      ctx.tick();
      const some = cells.some(inside);
      if (some && cells.every(inside)) sure++;
      else if (some) maybe++;
    }
    if (sure > k || sure + maybe < k) return "count";
  }
  return true;
}

export function roomForAll(ctx, state, rec, tools) {
  const { open, removeCells, record } = tools;
  for (const character of open) {
    const gone = [];
    const by = new Set();
    for (const cell of state.domains.get(character.id)) {
      const out = whoIsLeftOut(ctx, state, tools, [[character.id, cell]]);
      if (out === true) continue;
      gone.push(cell);
      if (out !== "count") by.add(out);
    }
    if (gone.length === 0) continue;
    const total = removeCells(state, character.id, gone);
    record(ctx, rec, "roomForAll", { characterId: character.id, eliminated: gone, clueIds: [], byCharacterIds: [...by] });
    return total;
  }
  return 0;
}

// The clues that ONE other person is enough to make true (`only`: and nobody else may be there).
const WANTS_SOMEBODY = new Set(["someoneInRoomWithProperty", "someoneAtDirectionDistance", "someoneAtOffset", "aloneWithPersonProperty"]);

// Can the companion be told by looking at them (and at the owner of the clue) alone? «A woman», «an outlaw in his room»: yes; «somebody
// next to Anna» while Anna is open: no.
function toldAlone(ctx, owner, spec) {
  if (!spec || spec.type === "hasRole") return true;
  if (spec.params?.a && spec.params?.b) return toldAlone(ctx, owner, spec.params.a) && toldAlone(ctx, owner, spec.params.b);
  const someone = ctx.puzzle.characters.find((c) => c.id !== owner);
  const { all, ids } = dependenciesOf({ id: "companion", ...spec, characterId: someone.id }, ctx.puzzle);
  return !all && [...ids].every((id) => id === someone.id || id === owner);
}

// Is `other` in `cell` the somebody the clue wants, with its owner in `at`? Judged as if there were only the two of them, so that the
// answer is about this person. With roles: any role they can still have there.
function isCompanion(ctx, state, info, owner, at, other, cell, roles) {
  const { clue } = info;
  ctx.companionJudges ??= new Map();
  const name = `${clue.id}|${other}`;
  if (!ctx.companionJudges.has(name)) {
    const two = ctx.puzzle.characters.filter((c) => c.id === owner || c.id === other);
    ctx.companionJudges.set(name, buildPredicate(clue, { ...ctx.puzzle, characters: two }));
  }
  const judge = ctx.companionJudges.get(name);
  const pair = new Map([
    [owner, at],
    [other, cell],
  ]);
  ctx.tick();
  if (!ctx.roleful || state.roles.get(other).size === 1) return judge(pair, true) !== false;
  const known = ctx.puzzle.roleOf;
  let can = false;
  for (const role of state.roles.get(other)) {
    if (!roleAllowsCell(ctx.puzzle, role, cell.row, cell.col)) continue;
    known.set(other, role);
    ctx.tick();
    if (judge(pair, true) !== false) {
      can = true;
      roles.add(role);
    }
    known.delete(other);
  }
  return can;
}

// «There was a woman with him»: who can she be, and where? A cell of his with no such woman (or only with one that leaves somebody
// else without a place) goes; when only one person can be her, she is in one of those cells; when all those cells are in one row or
// column, that line is taken. The victim's rule is such a clue: somebody was with them.
export function companions(ctx, state, rec, tools) {
  const { open, removeCells, record } = tools;
  ctx.certain ??= new Set(tools.trueClues(ctx.puzzle).map((clue) => clue.id)); // (a page of the notebook may be false)
  const everybody = ctx.puzzle.characters.map((c) => c.id);
  for (const info of ctx.infos) {
    const { clue } = info;
    const victims = clue.type === "victimRoomRule";
    if (
      !victims &&
      (!WANTS_SOMEBODY.has(clue.type) ||
        clue.negate ||
        !clue.characterId ||
        !ctx.certain.has(clue.id) ||
        !toldAlone(ctx, clue.characterId, clue.params?.customClue))
    )
      continue;
    const owner = victims ? ctx.victim : clue.characterId;
    const theirs = owner && placeOf(state, owner);
    if (!theirs || alreadyRead(ctx, state, `with|${clue.id}`, everybody)) continue;
    const map = new Map(state.confirmed);
    const roles = new Set(); // the roles the companion can have
    const fits = (at, other, cell) => {
      if (clash(ctx, at, cell)) return false;
      if (victims ? !sameRoom(ctx, at, cell) : !isCompanion(ctx, state, info, owner, at, other, cell, roles)) return false;
      if (state.confirmed.has(other)) return true;
      map.set(other, cell);
      ctx.tick();
      const broken = info.predicate(map, false) === false;
      map.delete(other);
      return !broken && whoIsLeftOut(ctx, state, tools, state.confirmed.has(owner) ? [[other, cell]] : [[owner, at], [other, cell]]) === true; // prettier-ignore
    };
    // one companion for each of the owner's cells is enough to keep it (those found for the cells before are tried first) ...
    const gone = [];
    const who = new Map(); // who can be the companion -> their cells
    const found = [];
    const note = (other, cell) => {
      if (!who.has(other)) who.set(other, new Set());
      who.get(other).add(cell);
    };
    const firstFor = (at) => {
      map.set(owner, at);
      const again = found.findIndex(([other, cell]) => fits(at, other, cell));
      if (again >= 0) return true;
      for (const other of everybody) {
        if (other === owner) continue;
        for (const cell of placeOf(state, other)) {
          if (!fits(at, other, cell)) continue;
          found.unshift([other, cell]);
          note(other, cell);
          return true;
        }
      }
      return false;
    };
    for (const at of theirs) if (!firstFor(at)) gone.push(at);
    // ... and all of them are looked for only when they may tell something: one person, or one row or column
    const lines = [ctx.rowKey, ctx.colKey];
    const scattered = () => {
      const all = [...who.values()].flatMap((cells) => [...cells]);
      return who.size > 1 && lines.every((lineOf) => new Set(all.map((c) => lineOf(c.row, c.col))).size > 1);
    };
    search: for (const at of gone.length < theirs.length ? theirs : []) {
      map.set(owner, at);
      for (const other of everybody) {
        if (other === owner) continue;
        for (const cell of placeOf(state, other)) {
          // (with roles, the one they have may depend on where the owner is)
          if ((!ctx.roleful && who.get(other)?.has(cell)) || !fits(at, other, cell)) continue;
          note(other, cell);
          if (scattered()) break search;
        }
      }
    }
    let total = 0;
    const clueIds = clue.id === null ? [] : [clue.id];
    const drop = (id, cells, by) => {
      if (cells.length === 0 || state.dead) return;
      total += removeCells(state, id, cells);
      record(ctx, rec, "companions", { characterId: id, eliminated: cells, clueIds, byCharacterIds: by });
    };
    if (who.size === 0) {
      state.dead = true;
      return 1;
    }
    if (!state.confirmed.has(owner)) drop(owner, gone, [...who.keys()]);
    // only one person can be the somebody: what is said of the somebody is said of them
    if (who.size === 1 && ctx.roleful && !victims && !state.dead) {
      const [only] = who.keys();
      const could = state.roles.get(only);
      const keep = new Set([...could].filter((role) => roles.has(role)));
      if (could.size > 1 && keep.size < could.size) {
        tools.narrowRoles(ctx, state, only, keep);
        const rolesOut = [...could].filter((role) => !keep.has(role)).map((role) => role ?? "");
        record(ctx, rec, "companions", {
          characterId: only,
          rolesOut,
          clueIds,
          byCharacterIds: [owner],
          ...(keep.size === 1 ? { role: [...keep][0] ?? "" } : {}),
        });
        total++;
      }
    }
    if ([...who.keys()].some((id) => state.confirmed.has(id))) {
      if (total > 0) return total;
      continue;
    }
    if (who.size === 1) {
      const [[only, cells]] = who;
      drop(only, state.domains.get(only).filter((cell) => !cells.has(cell)), [owner]); // prettier-ignore
    }
    const all = [...who.values()].flatMap((cells) => [...cells]);
    for (const lineOf of lines) {
      const line = lineOf(all[0].row, all[0].col);
      if (!all.every((cell) => lineOf(cell.row, cell.col) === line)) continue;
      for (const { id } of open) {
        if (state.dead) break;
        drop(id, state.domains.get(id).filter((cell) => lineOf(cell.row, cell.col) === line && !who.get(id)?.has(cell)), [owner]); // prettier-ignore
      }
    }
    if (total > 0) return total;
  }
  return 0;
}

const MAX_LINES = 4; // rows (or columns) looked at together

// As many people as rows: every row has somebody in it. So
//   - K rows that only K people can still reach are theirs: those people lose every cell outside them;
//   - K rows whose cells left are all in K columns take those columns: nobody else may stand there («somebody has to be in row 1, and
//     only column 4 is left: column 4 is taken»).
// The same with columns and rows the other way round. (One row that one person can reach is `lastInLine`, easier.)
export function fullLines(ctx, state, rec, tools) {
  const { open, removeCells, record, combinations } = tools;
  const lines = { row: ctx.rows, col: ctx.cols };
  for (const axis of ctx.lineAxes) {
    if (ctx.puzzle.characters.length !== lines[axis]) continue;
    const across = axis === "row" ? "col" : "row";
    const crossable = ctx.lineAxes.includes(across);
    const taken = new Set([...state.confirmed.values()].map((at) => at[axis]));
    const free = [];
    for (let index = 0; index < lines[axis]; index++) {
      if (taken.has(index)) continue;
      let people = 0;
      let places = 0;
      open.forEach(({ id }, i) => {
        for (const cell of state.domains.get(id)) {
          if (cell[axis] !== index) continue;
          people |= 1 << i;
          places |= 1 << cell[across];
        }
      });
      free.push({ index, people, places });
    }
    for (let k = 1; k <= Math.min(MAX_LINES, free.length - 1); k++) {
      for (const group of combinations(free.length, k)) {
        ctx.tick();
        let people = 0;
        let places = 0;
        for (const i of group) {
          people |= free[i].people;
          places |= free[i].places;
        }
        const nPeople = bits(people);
        const nPlaces = bits(places);
        if (nPeople < k || (crossable && nPlaces < k)) {
          state.dead = true;
          return 1;
        }
        const mine = new Set(group.map((i) => free[i].index));
        const line = { axis, indexes: [...mine] };
        let total = 0;
        if (k > 1 && nPeople === k) {
          const members = open.filter((_, i) => people & (1 << i));
          for (const { id } of members) {
            const gone = state.domains.get(id).filter((cell) => !mine.has(cell[axis]));
            if (gone.length === 0) continue;
            total += removeCells(state, id, gone);
            const byCharacterIds = members.map((c) => c.id).filter((other) => other !== id);
            record(ctx, rec, "fullLines", { characterId: id, eliminated: gone, clueIds: [], byCharacterIds, line });
          }
        }
        if (crossable && nPlaces === k) {
          for (const { id } of open) {
            const gone = state.domains.get(id).filter((cell) => !mine.has(cell[axis]) && places & (1 << cell[across]));
            if (gone.length === 0) continue;
            total += removeCells(state, id, gone);
            record(ctx, rec, "fullLines", { characterId: id, eliminated: gone, clueIds: [], byCharacterIds: [], line });
            if (state.dead) return total;
          }
        }
        if (total > 0) return total;
      }
    }
  }
  return 0;
}
function bits(mask) {
  let n = 0;
  for (; mask; mask &= mask - 1) n++;
  return n;
}

// Who is certainly in a place, and who may be: somebody whose cells left are all in it is there, wherever they end up.
//   - «five people on the east side» and five are certainly there: nobody else is; only five can be there: they all are;
//   - «no room was empty»: a room only one person can still reach has them; when the cells left in it are all in one row or column,
//     that line is taken («somebody of the Chapel is in row 10»);
//   - «four rooms were empty»: when as many rooms as can be full certainly are, nobody goes into the others.
export function fullPlaces(ctx, state, rec, tools) {
  const { open, removeCells, record } = tools;
  let total = 0;
  const drop = (id, test, clueIds, line = null) => {
    if (state.dead) return;
    const gone = state.domains.get(id).filter(test);
    if (gone.length === 0) return;
    total += removeCells(state, id, gone);
    record(ctx, rec, "fullPlaces", { characterId: id, eliminated: gone, clueIds, ...(line ? { line } : {}) });
  };
  const look = (inside) => {
    const sure = [...state.confirmed.values()].filter(inside).length;
    const certain = [];
    const maybe = [];
    for (const { id } of open) {
      ctx.tick();
      const cells = state.domains.get(id);
      const n = cells.filter(inside).length;
      if (n === cells.length) certain.push(id);
      else if (n > 0) maybe.push(id);
    }
    return { sure: sure + certain.length, maybe };
  };
  // counts of people
  for (const { clue, k, region } of tools.countsOf(ctx)) {
    const keys = new Set(region.map((c) => c.row * 64 + c.col));
    const inside = (cell) => keys.has(cell.row * 64 + cell.col);
    const { sure, maybe } = look(inside);
    if (sure > k || sure + maybe.length < k) {
      state.dead = true;
      return 1;
    }
    if (sure === k) for (const id of maybe) drop(id, inside, [clue.id]);
    else if (sure + maybe.length === k) for (const id of maybe) drop(id, (cell) => !inside(cell), [clue.id]);
    if (total > 0) return total;
  }
  // rooms: how many of them have somebody
  for (const { clue, rooms, full } of roomsOf(ctx, tools)) {
    const inRoom = (room) => (cell) => zoneAt(ctx.puzzle, cell) === room;
    const seen = rooms.map((room) => ({ room, ...look(inRoom(room)) }));
    const having = seen.filter((r) => r.sure > 0);
    const could = seen.filter((r) => r.sure === 0 && r.maybe.length > 0);
    if (having.length > full || having.length + could.length < full) {
      state.dead = true;
      return 1;
    }
    if (having.length === full) for (const r of could) for (const id of r.maybe) drop(id, inRoom(r.room), [clue.id]);
    else if (having.length + could.length === full)
      for (const { room, maybe } of could) {
        const inside = inRoom(room);
        if (maybe.length === 1) drop(maybe[0], (cell) => !inside(cell), [clue.id]);
        const cells = maybe.flatMap((id) => state.domains.get(id).filter(inside));
        for (const [axis, lineOf] of [
          ["row", ctx.rowKey],
          ["col", ctx.colKey],
        ]) {
          // prettier-ignore
          if (cells.length === 0) break;
          const line = lineOf(cells[0].row, cells[0].col);
          if (!cells.every((cell) => lineOf(cell.row, cell.col) === line)) continue;
          for (const { id } of open)
            drop(id, (cell) => lineOf(cell.row, cell.col) === line && !inside(cell), [clue.id], { axis, indexes: [cells[0][axis]] });
        }
        if (state.dead) return total;
      }
    if (total > 0) return total;
  }
  return 0;
}
// The clues that say how many rooms have somebody: { clue, rooms, full }.
function roomsOf(ctx, tools) {
  if (ctx.roomCounts) return ctx.roomCounts;
  const all = ctx.puzzle.grid.zones.map((zone) => zone.id);
  return (ctx.roomCounts = tools
    .trueClues(ctx.puzzle)
    .filter(
      (clue) =>
        clue.type === "roomsWithStateCount" && !clue.negate && !clue.characterId && (clue.params.countCompare ?? "exactly") === "exactly"
    )
    .map((clue) => {
      const rooms = clue.params.zoneIds?.length ? all.filter((id) => clue.params.zoneIds.includes(id)) : all;
      return { clue, rooms, full: clue.params.state === "empty" ? rooms.length - clue.params.count : clue.params.count };
    })
    .filter(({ full }) => Number.isInteger(full)));
}
