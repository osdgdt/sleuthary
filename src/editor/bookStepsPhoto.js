// The photo of the page of the book beside the map (steps.html), to copy from without the book in hand. Chosen from the device, pasted
// or dropped on the page. It stays in this tab's memory: it is neither saved nor sent.
import { t } from "../i18n/i18n.js";
import { el, qs, clear } from "../util/dom.js";

const button = (label, onClick, props = {}) => el("button", { type: "button", onClick, ...props }, label);
let photoUrl = null;

export function pickPhoto() {
  const input = el("input", { type: "file", accept: "image/*" });
  input.addEventListener("change", () => open(input.files?.[0]));
  input.click();
}

export function wirePhoto() {
  const imageIn = (list) => [...(list ?? [])].find((file) => file.type.startsWith("image/"));
  document.addEventListener("paste", (e) => {
    const file = imageIn(e.clipboardData?.files);
    if (!file) return;
    e.preventDefault();
    open(file);
  });
  document.addEventListener("dragover", (e) => [...(e.dataTransfer?.types ?? [])].includes("Files") && e.preventDefault());
  document.addEventListener("drop", (e) => {
    if (!e.dataTransfer?.files.length) return;
    e.preventDefault(); // (whatever it is, the page must not leave for it)
    open(imageIn(e.dataTransfer.files));
  });
}

function open(file) {
  if (!file) return;
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = URL.createObjectURL(file);
  show();
}

function show() {
  const panel = qs("#steps-photo");
  let zoom = 100;
  let turn = 0;
  const image = el("img", { src: photoUrl, alt: t("Foto della pagina del libro"), draggable: "false" });
  const view = el("div", { class: "steps-photo-view", tabindex: "0" }, image);
  const paint = () => {
    image.style.width = `${zoom}%`;
    image.style.rotate = `${turn}deg`;
    // a photo on its side takes the other room: without these margins its top would be out of reach
    const side = turn % 180 ? (zoom * (1 - image.naturalHeight / (image.naturalWidth || 1))) / 2 : 0;
    image.style.margin = turn % 180 ? `${side}% ${-side}%` : "";
  };
  // the point in the middle stays in the middle
  const by = (step) => () => {
    const old = zoom;
    const x = view.scrollLeft + view.clientWidth / 2;
    const y = view.scrollTop + view.clientHeight / 2;
    zoom = Math.min(500, Math.max(50, zoom + step));
    paint();
    view.scrollTo((x * zoom) / old - view.clientWidth / 2, (y * zoom) / old - view.clientHeight / 2);
  };
  // with the mouse, dragging moves it
  view.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && e.buttons === 1) view.scrollBy(-e.movementX, -e.movementY);
  });
  const close = () => {
    panel.classList.add("hidden");
    document.body.classList.remove("with-photo");
    URL.revokeObjectURL(photoUrl);
    photoUrl = null;
    clear(panel);
  };
  clear(panel);
  panel.append(
    el("div", { class: "field-row" }, [
      button("−", by(-25), { "aria-label": t("Rimpicciolisci") }),
      button("+", by(25), { "aria-label": t("Ingrandisci") }),
      button("⟳", () => ((turn = (turn + 90) % 360), paint()), { "aria-label": t("Gira la foto") }),
      button(t("Chiudi la foto"), close, { "data-key": "photo-close" }),
    ]),
    view,
    el("p", { class: "muted" }, t("La foto resta solo in questa pagina: non viene salvata né inviata."))
  );
  panel.classList.remove("hidden");
  document.body.classList.add("with-photo");
  image.addEventListener("load", paint);
  paint();
}
