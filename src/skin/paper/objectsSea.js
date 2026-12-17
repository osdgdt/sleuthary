// Paper-cut artwork for the sea and the islands (Pirates), plus the crate (viewBox 0 0 64 64, same recipe as
// objectsNature.js). The raft and the sand are low enough to stand on; every other piece here blocks its cell.
import { SHADOW_FILTER_ID } from "./defs.js";

const L = (shape, fill, dy = 2) =>
  `<g><g transform="translate(0 ${dy})" fill="rgba(40,25,10,.3)" filter="url(#${SHADOW_FILTER_ID})">${shape}</g><g fill="${fill}">${shape}</g></g>`;

export const SEA_OBJECT_ART = {
  // ---- low / flat: a person can stand here
  hammock:
    // a hammock slung between two posts
    L(`<path d="M6 22C16 46 48 46 58 22C48 36 16 36 6 22Z"/>`, "#e6d3a0", 1.6) +
    `<path d="M6 22C16 46 48 46 58 22" stroke="#9a7a3c" stroke-width="2.4" stroke-linecap="round" fill="none"/>` +
    `<rect x="3" y="14" width="5" height="22" rx="2" fill="#7a5230"/><rect x="56" y="14" width="5" height="22" rx="2" fill="#7a5230"/>` +
    `<path d="M14 32C24 40 40 40 50 32" stroke="rgba(255,255,255,.5)" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  raft:
    // three logs tied together
    L(`<rect x="6" y="14" width="52" height="11" rx="5"/>`, "#8a5a32", 1) +
    L(`<rect x="6" y="26" width="52" height="11" rx="5"/>`, "#a06a3a", 1) +
    L(`<rect x="6" y="38" width="52" height="11" rx="5"/>`, "#8a5a32", 1) +
    `<path d="M20 12V52M44 12V52" stroke="#d9c79a" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  sand:
    L(`<rect x="4" y="8" width="56" height="48" rx="7"/>`, "#ecd698", 1) +
    `<circle cx="16" cy="20" r="1.6" fill="#c9ad66"/><circle cx="34" cy="16" r="1.4" fill="#c9ad66"/><circle cx="48" cy="30" r="1.8" fill="#c9ad66"/>` +
    `<circle cx="24" cy="38" r="1.6" fill="#c9ad66"/><circle cx="42" cy="46" r="1.4" fill="#c9ad66"/><circle cx="12" cy="46" r="1.2" fill="#c9ad66"/>`,

  water:
    L(`<rect x="4" y="8" width="56" height="48" rx="7"/>`, "#8fd3e6", 1) +
    `<path d="M10 22C16 16 22 28 28 22S40 16 46 22 54 28 56 24M8 38C14 32 20 44 26 38S38 32 44 38 52 44 56 40" stroke="#e8fafc" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  lion:
    L(`<circle cx="30" cy="30" r="20"/>`, "#b8741f", 1.4) +
    L(`<circle cx="30" cy="30" r="12"/>`, "#e8b24a", 1.4) +
    `<circle cx="26" cy="27" r="1.8" fill="#231610"/><circle cx="34" cy="27" r="1.8" fill="#231610"/><path d="M27 34Q30 37 33 34" stroke="#231610" stroke-width="1.8" fill="none"/>`,
  penguin:
    L(`<ellipse cx="32" cy="34" rx="15" ry="21"/>`, "#2c3a4a", 1.4) +
    L(`<ellipse cx="32" cy="38" rx="9" ry="15"/>`, "#f4f4ef", 1) +
    `<circle cx="27" cy="22" r="2" fill="#fff"/><circle cx="37" cy="22" r="2" fill="#fff"/><path d="M28 27L32 31L36 27Z" fill="#e8a020"/>`,
  elephant:
    L(`<rect x="14" y="42" width="9" height="14" rx="3"/><rect x="38" y="42" width="9" height="14" rx="3"/>`, "#6f8fa0", 1) +
    L(`<path d="M6 36C6 18 22 10 36 14C48 12 58 22 56 36C50 46 20 50 6 36Z"/>`, "#8fb0c0") +
    L(`<path d="M46 30C56 30 56 44 54 56C50 58 47 57 47 54C49 46 46 42 42 40Z"/>`, "#8fb0c0", 1.4) +
    `<circle cx="46" cy="24" r="2" fill="#231610"/>`,
  cone:
    L(`<rect x="10" y="48" width="44" height="8" rx="2"/>`, "#e07a3a", 1.4) +
    L(`<path d="M32 8L46 48H18Z"/>`, "#f08a3c", 1.4) +
    `<path d="M26 28H38L40 36H24Z" fill="#fff"/>`,
  trash_can:
    L(`<path d="M16 20H48L44 54H20Z"/>`, "#6f9fb3", 1.5) +
    L(`<rect x="12" y="14" width="40" height="8" rx="3"/>`, "#8fbbcc", 1) +
    `<path d="M24 28V48M32 28V48M40 28V48" stroke="#4d7a8c" stroke-width="2.4" stroke-linecap="round"/>`,
  pond:
    L(`<rect x="4" y="8" width="56" height="48" rx="14"/>`, "#8fd3e6", 1) +
    `<path d="M12 24C18 18 24 30 30 24S42 18 48 24M12 40C18 34 24 46 30 40S42 34 48 40" stroke="#e8fafc" stroke-width="3" stroke-linecap="round" fill="none"/>` +
    `<rect x="4" y="8" width="56" height="48" rx="14" fill="none" stroke="#5a9fb4" stroke-width="2"/>`,
  flag:
    L(`<rect x="29" y="8" width="4" height="44" rx="2"/>`, "#e8e0d0", 1) +
    L(`<path d="M33 10L54 18 33 26Z"/>`, "#d24a3a", 1.4) +
    L(`<ellipse cx="31" cy="52" rx="12" ry="5"/>`, "#7fb77a", 1),
  tee:
    L(`<ellipse cx="32" cy="44" rx="24" ry="14"/>`, "#7fb77a", 1.4) +
    L(`<ellipse cx="32" cy="34" rx="6" ry="5"/>`, "#ffffff", 1) +
    `<rect x="31" y="38" width="2" height="8" fill="#e8b84a"/>`,
  bus:
    L(`<rect x="3" y="14" width="58" height="36" rx="8"/>`, "#b9c4ee") +
    `<rect x="9" y="20" width="12" height="10" rx="2" fill="#f4f8ff"/><rect x="26" y="20" width="12" height="10" rx="2" fill="#f4f8ff"/><rect x="43" y="20" width="12" height="10" rx="2" fill="#f4f8ff"/>` +
    `<circle cx="16" cy="50" r="5" fill="#3b4256"/><circle cx="48" cy="50" r="5" fill="#3b4256"/>`,

  // ---- they block the cell
  crate:
    L(`<rect x="8" y="10" width="48" height="44" rx="3"/>`, "#b98550") +
    L(`<rect x="13" y="15" width="38" height="34" rx="1.5"/>`, "#d7a768", 1.2) +
    `<path d="M14 16L50 48M50 16L14 48" stroke="#8a5a32" stroke-width="4" stroke-linecap="round"/>` +
    `<rect x="8" y="10" width="48" height="44" rx="3" fill="none" stroke="#8a5a32" stroke-width="2"/>`,
  pig:
    L(
      `<rect x="14" y="44" width="5" height="11" rx="2"/><rect x="23" y="44" width="5" height="11" rx="2"/><rect x="38" y="44" width="5" height="11" rx="2"/><rect x="46" y="44" width="5" height="11" rx="2"/>`,
      "#c9847f",
      1
    ) +
    L(`<ellipse cx="30" cy="36" rx="22" ry="14"/>`, "#f0a9a4") +
    L(`<ellipse cx="52" cy="35" rx="9" ry="8"/>`, "#f0a9a4", 1.4) +
    L(`<ellipse cx="59" cy="38" rx="3.6" ry="3.2"/>`, "#e58a85", 1) +
    L(`<path d="M46 26L52 20 55 28Z"/>`, "#d98c87", 1) +
    `<path d="M9 32C4 30 4 36 8 36" stroke="#d98c87" stroke-width="2.4" stroke-linecap="round" fill="none"/><circle cx="53" cy="33" r="1.3" fill="#3a2a22"/>`,
  shark:
    // a dorsal fin cutting the water
    `<path d="M6 46C16 42 26 44 32 46C40 44 52 42 58 46" stroke="#9fc4d4" stroke-width="3" stroke-linecap="round" fill="none"/>` +
    L(`<path d="M20 46C24 30 32 18 40 10C40 24 44 36 48 46Z"/>`, "#59656f", 1.6) +
    `<path d="M28 44C30 36 34 28 38 22" stroke="rgba(255,255,255,.28)" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  rock:
    L(`<path d="M6 46C4 34 12 22 24 20C32 12 46 14 52 24C60 30 60 42 54 48C40 54 18 54 6 46Z"/>`, "#8f979c") +
    L(`<path d="M16 42C14 34 20 28 28 28C32 24 40 26 42 32C48 34 48 42 42 44C34 48 22 48 16 42Z"/>`, "#aab2b6", 1.2) +
    `<path d="M22 34C26 30 32 30 36 32" stroke="rgba(255,255,255,.4)" stroke-width="2" stroke-linecap="round" fill="none"/>`,
  cannon:
    // a cannon on its carriage
    L(`<circle cx="20" cy="46" r="9"/><circle cx="44" cy="46" r="9"/>`, "#6b4a2f", 1) +
    L(`<path d="M8 34L52 20 58 30 14 44Z"/>`, "#3f464d") +
    L(`<ellipse cx="55" cy="25" rx="5" ry="6" transform="rotate(-18 55 25)"/>`, "#2b3036", 1) +
    `<circle cx="20" cy="46" r="3" fill="#cfa86a"/><circle cx="44" cy="46" r="3" fill="#cfa86a"/>`,
  rope:
    L(`<circle cx="32" cy="34" r="22"/>`, "#c8ad76") +
    L(`<circle cx="32" cy="34" r="15"/>`, "#b0935a", 1.2) +
    L(`<circle cx="32" cy="34" r="8"/>`, "#8b7340", 1) +
    `<path d="M14 24C26 18 44 20 52 30M16 40C26 48 42 48 50 40" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-linecap="round" fill="none"/>`,
};
