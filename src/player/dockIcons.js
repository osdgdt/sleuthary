// The signs of the tools and buttons under the map (toolbar.js, playLayout.js): line drawings in the text's colour, one family,
// so that they read alike at any size and in every theme (the emoji in the labels are drawn differently on every phone, and
// two of them were the same broom). 24×24, stroke = currentColor.
const svg = (inner) =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

export const DOCK_ICONS = {
  // a cross: «Segna»
  x: svg(`<path d="M6 6l12 12M18 6L6 18"/>`),
  // an eraser: «Gomma»
  erase: svg(
    `<path d="M14.5 4.5l5 5a1.6 1.6 0 010 2.3L12 19.3H7.6l-3.1-3.1a1.6 1.6 0 010-2.3l7.7-7.7a1.6 1.6 0 012.3 0z"/><path d="M9.5 9.2l5.3 5.3M12 19.3h8"/>`
  ),
  // a dashed square: «Insieme» (a set of cells)
  set: svg(`<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M11 4h2M11 20h2M4 11v2M20 11v2"/>`),
  // somebody: «Occupata»
  occupied: svg(`<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.9-4 3.7-6 7.2-6s6.3 2 7.2 6"/>`),
  // an open hand: «Scorri» (the finger scrolls the page)
  scroll: svg(
    `<path d="M8 12V6.5a1.5 1.5 0 013 0V11M11 10.5V5a1.5 1.5 0 013 0v6M14 10.5V6.5a1.5 1.5 0 013 0V14a6 6 0 01-6 6h-.6a5 5 0 01-3.9-1.9L4.3 15a1.6 1.6 0 012.4-2.1L8 14"/>`
  ),
  // a turning arrow: «Annulla»
  undo: svg(`<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>`),
  // a bin: «Pulisci tutto»
  clear: svg(`<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5"/>`),
  // a bulb: «Suggerimento»
  hint: svg(`<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0012 3z"/>`),
  // a tick: «Verifica soluzione»
  check: svg(`<path d="M5 12.5l4.5 4.5L19 7.5"/>`),
  // a hand that moves the map: «Muovi» (daily challenge)
  pan: svg(
    `<path d="M12 3v18M3 12h18M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"/>`
  ),
};

// The buttons of the pages, by id.
export const BUTTON_ICONS = {
  "undo-btn": "undo",
  "clear-btn": "clear",
  "hint-btn": "hint",
  "submit-btn": "check",
  "pan-btn": "pan",
};
