// The look of a case where the sea rises (model/tides.js): three buttons over the board show the island before the tides and
// after each one. Sunk cells are covered by water; the islets left get an outline. Nobody moves.
import { t } from "../i18n/i18n.js";
import { el } from "../util/dom.js";
import { hasTides, isUnder, tideTotal } from "../model/tides.js";

const shown = new WeakMap(); // container -> tide on screen

function paint(container, grid) {
  const tide = shown.get(container) ?? 0;
  for (const cell of container.querySelectorAll(".board-cell[data-row]")) {
    let layer = cell.querySelector(":scope > .tide-layer");
    if (!layer) {
      layer = document.createElement("span");
      layer.className = "tide-layer";
      layer.setAttribute("aria-hidden", "true");
      layer.style.setProperty("--wave", String(Number(cell.dataset.row) + Number(cell.dataset.col)));
      cell.prepend(layer);
    }
    const under = tide > 0 && isUnder(grid, Number(cell.dataset.row), Number(cell.dataset.col), tide);
    layer.classList.toggle("sunk", under);
  }
  for (const button of container.querySelectorAll(".tide-bar button"))
    button.setAttribute("aria-pressed", String(Number(button.dataset.tide) === tide));
}

export function showTide(container, grid, tide) {
  shown.set(container, tide);
  paint(container, grid);
}

export function paintTides(container, grid) {
  if (!hasTides(grid)) return;
  container.classList.add("tide-case");
  if (!container.querySelector(":scope > .tide-bar")) {
    const names = [t("Isola intera"), t("Prima marea"), t("Seconda marea")].slice(0, tideTotal(grid) + 1);
    const bar = el(
      "div",
      { class: "tide-bar", role: "group", "aria-label": t("Maree") },
      names.map((name, tide) =>
        el("button", { type: "button", class: "btn", "data-tide": String(tide), onClick: () => showTide(container, grid, tide) }, name)
      )
    );
    container.append(bar); // after the rows, like the legend of the rooms
  }
  paint(container, grid);
}

// The case is solved: the tides come in one after the other, then the volcano wakes up.
export function tidesFinale(container, grid) {
  if (!hasTides(grid)) return;
  container.classList.add("tides-finale");
  for (let tide = 1; tide <= tideTotal(grid); tide++) setTimeout(() => showTide(container, grid, tide), tide * 1200);
}
