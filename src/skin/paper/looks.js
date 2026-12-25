// Portraits made to measure: a character may carry a `look` (hair, colours, accessory) and is then drawn from it instead of from a
// stock icon, so a face travels inside the case itself. Every value is looked up in a table or checked: nothing of the case is
// ever pasted into the drawing as it is.
import { characterIcon } from "../../model/icons.js";
import { isSafeColor } from "../../util/safe.js";
import { frame } from "./characters.js";
import { HEADS, MORE_ACCESSORIES, MORE_HAIR } from "./looksParts.js";

const HAIR = {
  bald: () => ["", ""],
  short: (c) => ["", `<path d="M19.5 25C19 13 27 9 32 9s13 4 12.5 16c-2-6-6-8-12.5-8s-10.5 2-12.5 8Z" fill="${c}"/>`],
  fringe: (c) => ["", `<path d="M19 28C17 12 26 9 32 9s15 3 13 19l-3-7-3 3-3-4-4 4-4-4-3 4-2-3Z" fill="${c}"/>`],
  parted: (c) => ["", `<path d="M19 28C18 13 26 9 32 10c6-1 14 3 13 18-2-8-7-14-13-13-6-1-11 5-13 13Z" fill="${c}"/>`],
  side: (c) => ["", `<path d="M19.5 25C18 13 27 8 34 9s12 6 10.5 16c-3-9-9-10-12-9-2 5-8 8-13 9Z" fill="${c}"/>`],
  fluffy: (c) => [
    "",
    `<path d="M18 27c-3-4-1-8 2-9-1-5 3-8 7-7 2-4 8-4 11-1 5-1 8 3 7 7 3 2 3 7 0 10-1-6-4-8-6-7-2-3-6-3-8-1-3-2-7-1-8 2-2 0-4 2-5 6Z" fill="${c}"/>`,
  ],
  ...MORE_HAIR,
  long: (c) => [
    `<path d="M17 27C15 12 24 8 32 8s17 4 15 19c0 10 2 18 5 24H12c3-6 5-14 5-24Z" fill="${c}"/>`,
    `<path d="M19.5 25C22 13 42 13 44.5 25 40 19 36 17 33 15c-3 5-8 9-13.5 10Z" fill="${c}"/>`,
  ],
};

const ACCESSORY = {
  ...MORE_ACCESSORIES,
  // the two little trumpet ears of an ogre, in the colour of the accessory (the skin's, usually)
  trumpetEars: (c) =>
    `<g fill="${c}" stroke="rgba(0,0,0,.3)"><path d="M20 19l-8-7 1.5-4 5 3 6 4Z"/><ellipse cx="13" cy="9.5" rx="4" ry="2.6" transform="rotate(35 13 9.5)"/><path d="M44 19l8-7-1.5-4-5 3-6 4Z"/><ellipse cx="51" cy="9.5" rx="4" ry="2.6" transform="rotate(-35 51 9.5)"/></g>`,
  longEars: (c) =>
    `<g fill="${c}" stroke="rgba(0,0,0,.3)"><path d="M22 18C14 14 12 4 14 1c6 1 11 8 12 15Z"/><path d="M42 18c8-4 10-14 8-17-6 1-11 8-12 15Z"/></g>`,
  catEars: (c) => `<g fill="${c}" stroke="rgba(0,0,0,.3)"><path d="M20 20l-1-13 10 7Z"/><path d="M44 20l1-13-10 7Z"/></g>`,
  // a mouse: two big round ears in the colour of the accessory (the fur's, usually), whiskers and a pink nose
  mouseEars: (c) =>
    `<g fill="${c}" stroke="rgba(0,0,0,.3)"><circle cx="18" cy="13" r="8"/><circle cx="46" cy="13" r="8"/></g><g fill="#f0b3ad"><circle cx="18" cy="13" r="4.600"/><circle cx="46" cy="13" r="4.600"/><ellipse cx="32" cy="30" rx="2.200" ry="1.600"/></g><path d="M24 30l-9-2m9 4l-9 2m25-4l9-2m-9 4l9 2" fill="none" stroke="rgba(0,0,0,.4)" stroke-width=".9" stroke-linecap="round"/>`,
  crown: (c) => `<path d="M21 16l-2-12 7 6 6-8 6 8 7-6-2 12Z" fill="${c}" stroke="rgba(0,0,0,.3)"/>`,
  featherHat: (c) =>
    `<path d="M22 16C23 8 27 5 32 5s10 3 10 11Z" fill="${c}"/><ellipse cx="32" cy="17" rx="19" ry="3.5" fill="${c}" stroke="rgba(0,0,0,.25)"/><path d="M38 13C42 3 52 3 55 6c-6 0-11 4-13 10Z" fill="#f2c14e" stroke="rgba(0,0,0,.2)"/>`,
  longNose: (c) => `<path d="M31 27.5L48 29.5 31 31.5Z" fill="${c}" stroke="rgba(0,0,0,.35)"/>`,
  icing: (c) =>
    `<g fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"><path d="M22 20q2.5-4 5 0t5 0t5 0t5 0"/></g><g fill="${c}"><circle cx="32" cy="46" r="2"/><circle cx="32" cy="53" r="2"/></g>`,
  glasses: () =>
    `<g fill="none" stroke="#3b3028" stroke-width="1.5"><circle cx="27.5" cy="27" r="4.4"/><circle cx="36.5" cy="27" r="4.4"/></g>`,
  beanie: (c) =>
    `<path d="M19 21C19 10 25 6 32 6s13 4 13 15Z" fill="${c}"/><rect x="18.500" y="19" width="27" height="5" rx="2.500" fill="${c}" stroke="rgba(0,0,0,.2)"/>`,
  cap: (c) =>
    `<path d="M19 20C19 11 25 8 32 8s13 3 13 12Z" fill="${c}"/><path d="M19 19h26c8 0 9 4 4 4H19Z" fill="${c}" stroke="rgba(0,0,0,.2)"/>`,
  earring: (c) =>
    `<circle cx="19.5" cy="31.5" r="2" fill="none" stroke="${c}" stroke-width="1.4"/><circle cx="44.5" cy="31.5" r="2" fill="none" stroke="${c}" stroke-width="1.4"/>`,
  bow: (c) => `<path d="M40 13l8-4v10Zm0 0l-8-4v10Z" fill="${c}"/><circle cx="40" cy="13.500" r="2.500" fill="${c}"/>`,
  headset: (c) =>
    `<path d="M18 27C16 6 48 6 46 27" fill="none" stroke="${c}" stroke-width="2.6"/><rect x="15" y="24" width="6" height="9" rx="2.500" fill="${c}"/><rect x="43" y="24" width="6" height="9" rx="2.500" fill="${c}"/>`,
};

const colour = (value, fallback) => (isSafeColor(value) ? value : fallback);

// `look`: { hair, hairColor, skin, outfit?, head?, accessoryColor?, accessories: [name | [name, colour]] }.
function drawLook(look) {
  const style = Object.hasOwn(HAIR, look.hair) ? look.hair : "short";
  const [back, front] = HAIR[style](colour(look.hairColor, "#2f2420"));
  const skin = colour(look.skin, "#fbd9b8");
  const head = Object.hasOwn(HEADS, look.head) ? HEADS[look.head](skin) : "";
  const extra = (Array.isArray(look.accessories) ? look.accessories : [])
    .map((item) => (Array.isArray(item) ? item : [item, look.accessoryColor]))
    .filter(([name]) => Object.hasOwn(ACCESSORY, name))
    .map(([name, own]) => ACCESSORY[name](colour(own, "#5b4a8a")))
    .join("");
  return frame(extra, { skin, back, front: head || front, face: !head, body: colour(look.outfit, "currentColor") });
}

export function portraitOf(character) {
  if (character.look && typeof character.look === "object") return drawLook(character.look);
  return characterIcon(character.isVictim ? "victim" : character.iconId).icon;
}
