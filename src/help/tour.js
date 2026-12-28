// The guided tour of a page: one piece of it lit at a time, with what it is for. It is a window over the page (so nothing underneath
// can be touched by mistake: a game is never changed by it) with a hole where the piece is.
import { el } from "../util/dom.js";
import { announce } from "../util/announcer.js";
import { w } from "./words.js";

const MARGIN = 6;

// The first piece of the page that is really on the screen among those a topic points at.
export function pieceOf(topic) {
  for (const selector of [topic.target].flat().filter(Boolean)) {
    for (const node of document.querySelectorAll(selector)) {
      const box = node.getBoundingClientRect();
      if (box.width > 0 && box.height > 0 && node.checkVisibility?.({ visibilityProperty: true }) !== false) return node;
    }
  }
  return null;
}

// The part of a piece one can see: cut by the edges of the screen and of the columns that scroll around it.
function visibleBox(piece) {
  const { innerWidth, innerHeight } = window;
  const box = piece.getBoundingClientRect();
  const seen = {
    top: Math.max(0, box.top),
    left: Math.max(0, box.left),
    right: Math.min(innerWidth, box.right),
    bottom: Math.min(innerHeight, box.bottom),
  };
  for (let node = piece.parentElement; node && node !== document.body; node = node.parentElement) {
    if (!/auto|scroll|hidden/.test(getComputedStyle(node).overflow)) continue;
    const edge = node.getBoundingClientRect();
    seen.top = Math.max(seen.top, edge.top);
    seen.left = Math.max(seen.left, edge.left);
    seen.right = Math.min(seen.right, edge.right);
    seen.bottom = Math.min(seen.bottom, edge.bottom);
  }
  return seen.right > seen.left && seen.bottom > seen.top ? seen : null;
}

// `topics`: those to show, in order; the ones whose piece is not on the page now are left out. -> how many are shown
export function startTour(topics, { onEnd = () => {} } = {}) {
  const stops = topics.filter((topic) => !topic.target || pieceOf(topic));
  if (stops.length === 0) return 0;
  let at = 0;
  const light = el("div", { class: "tour-light", "aria-hidden": "true" });
  const title = el("h2", { id: "tour-title" });
  const text = el("p", { id: "tour-text" });
  const count = el("span", { class: "tour-count" });
  const back = el("button", { type: "button", class: "btn", onClick: () => go(-1) }, w("‹ Indietro", "‹ Back"));
  const next = el("button", { type: "button", class: "btn primary", onClick: () => go(1) });
  const bubble = el("div", { class: "tour-bubble" }, [
    el("div", { class: "tour-head" }, [
      count,
      el("button", { type: "button", class: "btn tour-end", onClick: () => dialog.close() }, w("Esci", "Exit")),
    ]),
    title,
    text,
    el("div", { class: "tour-moves" }, [back, next]),
  ]);
  const dialog = el("dialog", { class: "tour", "aria-labelledby": "tour-title", "aria-describedby": "tour-text" }, [light, bubble]);

  // the hole on the piece, and the words where there is more room: under it, over it, or at the bottom of the screen
  function place() {
    const piece = pieceOf(stops[at]);
    const { innerWidth: W, innerHeight: H } = window;
    const box = piece && visibleBox(piece);
    const top = Math.max(0, (box?.top ?? 0) - MARGIN);
    const bottom = Math.min(H, (box?.bottom ?? 0) + MARGIN);
    const left = Math.max(0, (box?.left ?? 0) - MARGIN);
    const right = Math.min(W, (box?.right ?? 0) + MARGIN);
    light.classList.toggle("nowhere", !box);
    if (box) Object.assign(light.style, { top: `${top}px`, left: `${left}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    const { offsetWidth: bw, offsetHeight: bh } = bubble;
    const under = H - bottom;
    // beside a piece that takes the whole height (the map and the clues, on a computer)
    const beside = box && under < bh + 16 && top < bh + 16;
    const side = !beside ? null : W - right >= bw + 20 ? right + 10 : left >= bw + 20 ? left - bw - 10 : null;
    const y = !box
      ? (H - bh) / 2
      : under >= bh + 16
        ? bottom + 10
        : top >= bh + 16
          ? top - bh - 10
          : side !== null
            ? (H - bh) / 2
            : H - bh - 10;
    const x = side ?? Math.min(W - bw - 8, Math.max(8, box ? (left + right) / 2 - bw / 2 : (W - bw) / 2));
    Object.assign(bubble.style, { top: `${Math.max(8, y)}px`, left: `${x}px` });
  }

  function show() {
    const topic = stops[at];
    title.textContent = topic.title;
    text.textContent = topic.text;
    count.textContent = stops.length > 1 ? w(`${at + 1} di ${stops.length}`, `${at + 1} of ${stops.length}`) : "";
    back.classList.toggle("hidden", at === 0);
    next.textContent = at === stops.length - 1 ? w("✓ Fatto", "✓ Done") : w("Avanti ›", "Next ›");
    pieceOf(topic)?.scrollIntoView({ block: "center", inline: "nearest" });
    place();
    announce(`${topic.title}. ${topic.text}`);
  }

  function go(step) {
    at += step;
    if (at >= stops.length) return dialog.close();
    at = Math.max(0, at);
    show();
  }

  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft" && at > 0) go(-1);
    else return;
    e.preventDefault();
  });
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, true);
  dialog.addEventListener("close", () => {
    window.removeEventListener("resize", place);
    window.removeEventListener("scroll", place, true);
    dialog.remove();
    onEnd();
  });
  document.body.appendChild(dialog);
  dialog.showModal();
  show();
  next.focus();
  return stops.length;
}
