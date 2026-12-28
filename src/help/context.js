// What the help and the notes need to know about where one is: which page, which part of it, and the case being played.
import { qs } from "../util/dom.js";

let current = null; // { key, title, lessons } : the case on the board (set by player/gameScreen.js)

export const setCurrentCase = (value) => (current = value);
export const currentCase = () => current;

export const pageName = (pathname = location.pathname) => /([a-z-]+)\.html$/.exec(pathname)?.[1] ?? "index";

const shown = (selector) => {
  const node = qs(selector);
  return !!node && !node.classList.contains("hidden");
};

// The part of the page on the screen: the key of topics/index.js.
export function currentView(page = pageName()) {
  const playing = document.body.classList.contains("playing") && shown("#game");
  if (page === "player") return playing ? "game" : "cases";
  if (page === "daily") return playing ? "game" : "daily";
  if (page === "campaign") return playing ? "game" : "campaign";
  return page;
}
