// The «Stanze» panel beside the board, and under the rooms the cells of each role and of each seal: for each of them who has to do with it, the free cells, how many men and women, and the
// group it is reserved for. A room is used like the label of a row: a tap notes it for the selected character, a long press
// (or a tap in «Riserva» mode) reserves it; with nobody selected a tap shows the room on the map (and so does, at any time, the 💡 beside it).
import { el, clear, keepFocus } from "../util/dom.js";
import { zoneDisplayName, isNameHidden, placeNameLabels } from "../model/placeNames.js";
import { roomCells, roomSummaries } from "./board.js";
import { makeMark } from "./boardView.js";
import { t } from "../i18n/i18n.js";
import { holdMs } from "../util/settings.js";
import { objectKinds, specialAreas } from "./areas.js";
import { hasTimeline, momentAt } from "../model/timeline.js";
import { rosterOf, shownMoment } from "./timelineView.js";

const SLIP = 10; // px: a finger that moves more than this is scrolling

// Men and women of a room: for sure (there, or with all their notes in it) and, besides, possibly.
export function genderCounts(characters, people) {
  const byId = new Map(characters.map((c) => [c.id, c]));
  const counts = { male: { certain: 0, possible: 0 }, female: { certain: 0, possible: 0 } };
  for (const { characterId, status } of people) {
    const tally = counts[byId.get(characterId)?.gender];
    if (tally) tally[status === "possible" ? "possible" : "certain"]++;
  }
  return counts;
}

function wirePress(node, onTap, onHold) {
  let timer = null;
  let held = false;
  let from = null;
  const cancel = () => clearTimeout(timer);
  node.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    held = false;
    from = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      held = true;
      onHold();
    }, holdMs());
  });
  node.addEventListener("pointermove", (e) => {
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLIP) cancel();
  });
  for (const type of ["pointerup", "pointerleave", "pointercancel"]) node.addEventListener(type, cancel);
  node.addEventListener("contextmenu", (e) => e.preventDefault());
  node.addEventListener("click", () => {
    if (!held) onTap();
    held = false;
  });
  node.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation(); // the page's own keys act on the board
    (e.shiftKey ? onHold : onTap)();
  });
}

// `handlers`: { tap(id), hold(id), name(id, name), light(id) }. `shown`: the kind of cell lit on the map, if any (areas.js).
export function renderRoomPanel(container, puzzle, state, handlers, shown = null) {
  const visible = state.aids.rooms;
  // told backwards: the rooms (and the people) of the minute on screen
  const moment = shownMoment(puzzle.grid, state);
  const rooms = puzzle.grid.zones.filter((zone) => {
    const cells = roomCells(puzzle.grid, zone.id);
    return cells.length > 0 && (!hasTimeline(puzzle.grid) || momentAt(puzzle.grid, cells[0].row, cells[0].col) === moment);
  });
  const roster = rosterOf(puzzle, state);
  container.classList.toggle("hidden", !visible || rooms.length === 0);
  if (!visible || rooms.length === 0) {
    container.__roomsSignature = null;
    return;
  }
  const summaries = roomSummaries(state, puzzle.grid, state.countedCells);
  const selected = state.selectedTool?.kind === "character" ? state.selectedTool.id : null;
  // what is the same for a room and for the cells of a role or of a seal
  const standing = (id) => {
    const { free, people } = summaries.get(id);
    const members = state.roomReservations.get(id)?.members ?? new Set();
    const order = new Map(people.map((p) => [p.characterId, p]));
    return {
      id,
      free,
      shown: shown === id,
      members: puzzle.characters.filter((c) => members.has(c.id)).map((c) => c.id),
      people: roster.filter((c) => order.has(c.id)).map((c) => order.get(c.id)),
    };
  };
  const special = specialAreas(puzzle).map((area) => ({ ...area, ...standing(area.id) }));
  const data = rooms.map((zone) => {
    return {
      ...standing(zone.id),
      name: isNameHidden(zone) && state.nameGuesses?.has(zone.id) ? `${state.nameGuesses.get(zone.id)}?` : zoneDisplayName(zone),
      hidden: isNameHidden(zone),
      guess: state.nameGuesses?.get(zone.id) ?? "",
      taken: [...(state.nameGuesses ?? [])].filter(([id]) => id !== zone.id).map(([, n]) => n),
      labels: isNameHidden(zone) ? placeNameLabels(puzzle.grid) : [],
      color: zone.color,
    };
  });
  const signature = JSON.stringify([puzzle.id, selected, data, special, state.aids.kinds, shown]);
  if (container.__roomsSignature === signature && container.isConnected) return;
  container.__roomsSignature = signature;
  container.__roomsHandlers = handlers;
  const objects = state.aids.kinds ? objectKinds(puzzle.grid) : [];
  const open = !!container.querySelector(".room-objects")?.open;
  keepFocus(container, ".room-row, .room-light, .kind-item", () =>
    build(container, puzzle, { rooms: data, special, objects, open, shown, lights: state.aids.kinds }, selected)
  );
}

// One person of a room: the same coloured letter as on the map, full when sure, dashed when only possible.
function chip(character, { status, manual }, selected) {
  const said = status === "placed" ? t("piazzato") : status === "certain" ? t("di sicuro") : t("forse");
  const mark = makeMark(character, selected);
  mark.classList.add(status);
  if (manual) mark.classList.add("manual");
  mark.title = `${character.name}: ${said}`;
  mark.setAttribute("aria-hidden", "true");
  return [mark, el("span", { class: "visually-hidden" }, `${character.name}, ${said}. `)];
}

// «♂ 1–3»: from those who are there for sure to all those who may be, then their letters.
function genderLine(label, symbol, people, byId, selected) {
  const certain = people.filter((p) => p.status !== "possible").length;
  const count = certain === people.length ? String(certain) : `${certain}–${people.length}`;
  const order = [...people].sort((a, b) => (a.status === "possible") - (b.status === "possible"));
  return el("span", { class: "room-line" + (people.length ? "" : " none"), title: label }, [
    el("b", { class: "room-count" }, [
      el("span", { "aria-hidden": "true" }, `${symbol} `),
      el("span", { class: "visually-hidden" }, `${label}: `),
      count,
    ]),
    el(
      "span",
      { class: "room-chips" },
      order.flatMap((p) => chip(byId.get(p.characterId), p, selected))
    ),
  ]);
}

// «Che nome ha?»: the names still to be given, to pick the one the player believes (or none).
function nameChooser(room, container) {
  const select = el("select", { class: "room-name-guess", "aria-label": t("Nome che credi abbia {name}", { name: room.name }) }, [
    el("option", { value: "" }, t("Nome: non so")),
    ...room.labels.map((label) => el("option", { value: label }, room.taken.includes(label) ? `${label} ↔` : label)),
  ]);
  select.value = room.guess;
  for (const type of ["click", "pointerdown", "keydown", "contextmenu"]) select.addEventListener(type, (e) => e.stopPropagation());
  select.addEventListener("change", () => container.__roomsHandlers.name?.(room.id, select.value));
  return select;
}

function build(container, puzzle, { rooms, special, objects, open, shown, lights }, selected) {
  clear(container);
  container.appendChild(el("h3", { "aria-level": "2" }, t("Stanze")));
  container.appendChild(el("p", { class: "room-key muted" }, t("Pieno: di sicuro. Tratteggiato: forse.")));
  const byId = new Map(puzzle.characters.map((c) => [c.id, c]));
  const cards = (areas) =>
    el(
      "div",
      { class: "room-grid" },
      areas.map((area) => areaCard(container, area, byId, selected, lights))
    );
  container.appendChild(cards(rooms));
  for (const [group, title] of [
    ["role", t("Ruoli")],
    ["seal", t("Sigilli")],
  ]) {
    const areas = special.filter((area) => area.group === group);
    if (areas.length) container.append(el("h4", { class: "room-section", "aria-level": "3" }, title), cards(areas));
  }
  if (objects.length) {
    const list = objects.map((kind) => kindButton(kind, shown === kind.id, () => container.__roomsHandlers.light(kind.id)));
    container.appendChild(
      el("details", { class: "room-objects", open }, [
        el("summary", {}, t("💡 Illumina gli oggetti")),
        el("div", { class: "kind-list" }, list),
      ])
    );
  }
}

// A kind of cell to light on the map: its drawing and its name.
export function kindButton({ id, name, icon }, on, onClick, props = {}) {
  const drawing = el("span", { class: "kind-icon", "aria-hidden": "true" });
  drawing.innerHTML = icon;
  return el(
    "button",
    { type: "button", class: "kind-item" + (on ? " on" : ""), "aria-pressed": String(on), "data-kind": id, onClick, ...props },
    [drawing, name]
  );
}

// What tells a role or a seal apart, before its name: the same sign as on the map.
function areaSign({ color, mark, icon }) {
  if (!mark && !icon) return null;
  const sign = el("span", { class: icon ? "area-sign seal" : "area-sign", "aria-hidden": "true" }, mark ?? "");
  if (icon) sign.innerHTML = icon;
  else sign.style.background = color;
  return sign;
}

function areaCard(container, room, byId, selected, lights) {
  const names = room.members.map((id) => byId.get(id).name).join(", ");
  const of = (gender) => room.people.filter((p) => (byId.get(p.characterId).gender ?? "") === gender);
  const lines = room.people.length
    ? [
        genderLine(t("Uomini"), "♂", of("male"), byId, selected),
        genderLine(t("Donne"), "♀", of("female"), byId, selected),
        of("").length ? genderLine(t("Altri"), "•", of(""), byId, selected) : null,
      ]
    : [el("span", { class: "room-empty muted" }, t("Nessuna nota qui"))];
  const free = room.free === 1 ? t("1 libera") : t("{count} libere", { count: room.free });

  const row = el(
    "div",
    {
      class: "room-row" + (room.shown ? " shown" : "") + (room.members.length ? " reserved" : ""),
      role: "button",
      tabindex: "0",
      "data-area": room.id,
    },
    [
      el("span", { class: "room-head" }, [
        areaSign(room),
        el("strong", { title: room.name }, room.name),
        el("span", { class: "room-free" + (room.free === 0 ? " none" : ""), title: free }, [
          el("span", { "aria-hidden": "true" }, String(room.free)),
          el("span", { class: "visually-hidden" }, free),
        ]),
      ]),
      Number.isInteger(room.count)
        ? el("span", { class: "room-need muted" }, room.count === 1 ? t("È una persona sola") : t("Sono in {n}", { n: room.count }))
        : null,
      ...lines,
      room.hidden ? nameChooser(room, container) : null,
      room.members.length ? el("span", { class: "room-group" }, `🔒 ${t("Riservata a {name}", { name: names })}`) : null,
    ]
  );
  wirePress(
    row,
    () => container.__roomsHandlers.tap(room.id),
    () => container.__roomsHandlers.hold(room.id)
  );
  const light = lights
    ? el(
        "button",
        {
          type: "button",
          class: "room-light" + (room.shown ? " on" : ""),
          "aria-pressed": String(room.shown),
          "aria-label": t("Illumina sulla mappa: {name}", { name: room.name }),
          title: t("Illumina sulla mappa: {name}", { name: room.name }),
          onClick: () => container.__roomsHandlers.light(room.id),
        },
        "💡"
      )
    : null;
  const card = el("div", { class: "room-card" + (light ? " with-light" : "") }, [row, light]);
  card.style.setProperty("--room-color", room.color);
  return card;
}
