// The legend under the map as a set of switches: a tap on a role, a seal, a room or an object lights every cell of that kind (what
// they light is decided by the page, see gameScreen.js). The roles and the rooms are already written there (util/boardRender.js);
// here come the seals and the objects, on the line that says what is under the mouse, so that the map keeps its size. For a mouse
// or a finger only: with the keyboard and a screen reader the same switches are in the panel of the rooms (roomPanel.js).
import { el } from "../util/dom.js";
import { t } from "../i18n/i18n.js";
import { objectKinds, specialAreas } from "./areas.js";
import { kindButton } from "./roomPanel.js";

// Call after every draw: it adds what is missing and shows which kind is lit (`shown`, an id of areas.js). `on`: the option.
export function drawKindLegend(container, puzzle, { on, shown, onKind }) {
  if (on && !container.querySelector(".kind-strip")) addStrip(container, puzzle);
  container.classList.toggle("kinds-on", on);
  for (const item of container.querySelectorAll("[data-kind]")) item.classList.toggle("on", on && item.dataset.kind === shown);
  container.__onKind = on ? onKind : null;
  if (container.__kindsWired) return;
  container.__kindsWired = true;
  container.addEventListener("click", (e) => {
    const menu = container.querySelector(".kind-menu");
    const item = e.target.closest("[data-kind]");
    if (e.target.closest(".kind-more")) menu.classList.toggle("hidden");
    else if (item) {
      container.__onKind?.(item.dataset.kind);
      menu?.classList.add("hidden");
    }
  });
  // anywhere else closes the list of the objects
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest?.(".kind-objects")) container.querySelector(".kind-menu")?.classList.add("hidden");
  });
}

function addStrip(container, puzzle) {
  const silent = { tabindex: "-1" };
  const seals = specialAreas(puzzle).filter((area) => area.group === "seal");
  const objects = objectKinds(puzzle.grid);
  const strip = el("div", { class: "kind-strip", "aria-hidden": "true" }, [
    ...seals.map((seal) => kindButton(seal, false, undefined, silent)),
    objects.length
      ? el("span", { class: "kind-objects" }, [
          el("button", { type: "button", class: "kind-more", ...silent }, t("💡 Oggetti ▾")),
          el(
            "div",
            { class: "kind-menu hidden" },
            objects.map((kind) => kindButton(kind, false, undefined, silent))
          ),
        ])
      : null,
  ]);
  const info = container.querySelector(".cell-info");
  if (!info) return;
  const foot = el("div", { class: "board-foot" });
  info.replaceWith(foot);
  foot.append(info, strip);
}
