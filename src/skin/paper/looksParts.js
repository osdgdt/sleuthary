// More pieces for the portraits made to measure (looks.js): hair with a silhouette of its own, heads that are not a person's,
// hats and things held. Same grid as characters.js: viewBox 64, the head is the circle 32,26 of radius 12.5, eyes at y 27.
const LINE = `stroke="rgba(0,0,0,.3)"`;
const EYES = `<circle cx="27.500" cy="27" r="1.900" fill="#3b3028"/><circle cx="36.500" cy="27" r="1.900" fill="#3b3028"/>`;
const SMILE = `<path d="M28.500 32Q32 35 35.500 32" stroke="#3b3028" stroke-width="1.700" fill="none" stroke-linecap="round"/>`;

// colour -> [behind the head, over the head]
export const MORE_HAIR = {
  bob: (c) => [
    `<path d="M16 25C14 11 25 7 32 7s18 4 16 18c-.5 5 0 9 1 12H15c1-3 1.500-7 1-12Z" fill="${c}" ${LINE} stroke-width=".6"/>`,
    `<path d="M19 26C20 14 44 14 45 26l-4-5-3 3-3-4-3 4-3-4-3 4-3-3Z" fill="${c}"/>`,
  ],
  spiky: (c) => ["", `<path d="M19 24l-3-8 6 1-1-9 7 4 4-10 5 10 7-4-2 9 6-1-3 8c-4-6-22-6-26 0Z" fill="${c}"/>`],
  // two bunches, tied high
  pigtails: (c) => [
    `<g fill="${c}" ${LINE} stroke-width=".6"><path d="M20 20C10 10 4 18 5 26s4 10 6 12c0-5 6-8 10-10Z"/><path d="M44 20c10-10 16-2 15 6s-4 10-6 12c0-5-6-8-10-10Z"/></g>`,
    `<path d="M19.500 25C20 13 27 10 32 10s12 3 12.500 15c-3-6-7-8-12.500-8s-9.500 2-12.500 8Z" fill="${c}"/>`,
  ],
  // one long plait over the shoulder
  braid: (c) => [
    `<path d="M17 26C15 12 24 7 32 7s17 5 15 19l-3 8H20Z" fill="${c}"/>`,
    `<path d="M19.500 25C21 13 41 12 44.500 25 40 18 34 17 29 15c-1 5-5 8-9.500 10Z" fill="${c}"/><g fill="${c}" ${LINE} stroke-width=".8"><ellipse cx="46.500" cy="34" rx="4.500" ry="4"/><ellipse cx="47.500" cy="40" rx="4.200" ry="3.800"/><ellipse cx="47" cy="46" rx="3.800" ry="3.500"/><path d="M44.500 49h5l1 7-3.500-2-3.500 2Z"/></g>`,
  ],
  // big soft curls falling on both shoulders
  curls: (c) => [
    `<g fill="${c}" ${LINE} stroke-width=".6"><circle cx="17" cy="35" r="5.500"/><circle cx="47" cy="35" r="5.500"/><circle cx="16.500" cy="27" r="6"/><circle cx="47.500" cy="27" r="6"/><circle cx="18" cy="18" r="6.500"/><circle cx="46" cy="18" r="6.500"/><circle cx="32" cy="12" r="8"/></g>`,
    `<path d="M19 25C18 12 30 9 36 11s9 6 9 14c-5-1-10-4-12-8-3 4-8 7-14 8Z" fill="${c}"/>`,
  ],
};

// A head that is not a person's, drawn over the plain one with its own face. The skin colour is the head's.
export const HEADS = {
  shrimp: (c) =>
    `<path d="M27 17C18 6 9 8 6 14M37 17c9-11 18-9 21-3" fill="none" stroke="${c}" stroke-width="1.800" stroke-linecap="round"/><path d="M19 24C19 12 45 12 45 24c0 6-3 12-13 15-10-3-13-9-13-15Z" fill="${c}" ${LINE}/><path d="M22 34q10 4 20 0M25 37q7 3 14 0" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1.200"/><circle cx="24" cy="25" r="4.200" fill="#fff" ${LINE}/><circle cx="40" cy="25" r="4.200" fill="#fff" ${LINE}/><circle cx="25" cy="25.500" r="1.900" fill="#3b3028"/><circle cx="39" cy="25.500" r="1.900" fill="#3b3028"/><path d="M19 20.500l9 2.500M45 20.500L36 23" stroke="#3b3028" stroke-width="2" stroke-linecap="round"/><path d="M26 32q6-4 12 0" stroke="#3b3028" stroke-width="1.700" fill="none" stroke-linecap="round"/>`,
  cactus: (c) =>
    `<path d="M20 20C20 6 44 6 44 20v12c0 9-24 9-24 0Z" fill="${c}" ${LINE}/><path d="M27 11v5m10-5v5M22.500 20v4M41.500 20v4M24 33v3m16-3v3M32 9v4" stroke="rgba(0,0,0,.35)" stroke-width="1.300" stroke-linecap="round"/><g fill="#26301f"><ellipse cx="27" cy="25" rx="2.600" ry="3.200"/><ellipse cx="37" cy="25" rx="2.600" ry="3.200"/><path d="M27 31h10c0 6-10 6-10 0Z"/></g>`,
  robot: (c) =>
    `<rect x="19" y="16" width="26" height="22" rx="7" fill="${c}" ${LINE}/><rect x="22" y="21" width="20" height="13" rx="5" fill="#28405c"/><g fill="#8fe6ff"><circle cx="27.500" cy="26" r="2"/><circle cx="36.500" cy="26" r="2"/></g><path d="M28.500 30Q32 32.500 35.500 30" stroke="#8fe6ff" stroke-width="1.500" fill="none" stroke-linecap="round"/>`,
  skull: (c) =>
    `<path d="M19 25C19 9 45 9 45 25c0 5-2 7-4 8v5H23v-5c-2-1-4-3-4-8Z" fill="${c}" ${LINE}/><g fill="#33272f"><circle cx="26.500" cy="26" r="3.600"/><circle cx="37.500" cy="26" r="3.600"/><path d="M32 29l1.800 3h-3.600Z"/></g><path d="M25 35.500h14M28.500 34v3.500m3.500-3.500v3.500m3.500-3.500v3.500" stroke="#33272f" stroke-width="1"/>`,
  // a bird: a beak instead of the mouth
  bird: (c) =>
    `<path d="M20 28C18 12 28 8 34 9l7-4-2 6c5 3 6 9 5 17-1 8-23 8-24 0Z" fill="${c}" ${LINE}/><path d="M27 29h10l-5 8Z" fill="#f0a63a" ${LINE}/><circle cx="26.500" cy="24.500" r="3" fill="#fff"/><circle cx="37.500" cy="24.500" r="3" fill="#fff"/><circle cx="27" cy="25" r="1.500" fill="#3b3028"/><circle cx="37" cy="25" r="1.500" fill="#3b3028"/>`,
  // a dog in uniform: long ears, a muzzle
  dog: (c) =>
    `<path d="M20 17C12 15 11 26 14 33c4 0 6-5 7-9Zm24 0c8-2 9 9 6 16-4 0-6-5-7-9Z" fill="${c}" ${LINE}/><path d="M20 25C20 10 44 10 44 25c0 9-5 13-12 13S20 34 20 25Z" fill="${c}" ${LINE}/>${EYES}<ellipse cx="32" cy="33" rx="6" ry="4.500" fill="#fffaf0"/><ellipse cx="32" cy="31" rx="2.400" ry="1.700" fill="#3b3028"/><path d="M32 32.500v2m-3 .500q3 2 6 0" stroke="#3b3028" stroke-width="1.200" fill="none" stroke-linecap="round"/>`,
  // a barrel with a slit for the eyes
  barrel: (c) =>
    `<path d="M20 11q12-5 24 0 4 14 0 28-12 5-24 0-4-14 0-28Z" fill="${c}" ${LINE}/><path d="M19 17q13 4 26 0M19 34q13 4 26 0" fill="none" stroke="#5b5f6b" stroke-width="2.600"/><rect x="21" y="22" width="22" height="8" rx="2" fill="#26262e"/><circle cx="27.500" cy="26" r="2" fill="#ffd35c"/><circle cx="36.500" cy="26" r="2" fill="#ffd35c"/>`,
  // a white ghost
  ghost: (c) =>
    `<path d="M20 38C18 10 26 9 32 9s14 1 12 29l-4-3-4 3-4-3-4 3-4-3Z" fill="${c}" ${LINE}/>${EYES}<ellipse cx="32" cy="32" rx="2" ry="2.500" fill="#3b3028"/>`,
  // a barman made of tin
  tin: (c) =>
    `<rect x="20" y="13" width="24" height="26" rx="10" fill="${c}" ${LINE}/>${EYES}${SMILE}<path d="M24 31.500q4-3 8-.500 4-2.500 8 .500-4 2.500-8 .500-4 2-8-.500Z" fill="#4a3324"/>`,
};

// colour -> what is drawn over everything
export const MORE_ACCESSORIES = {
  headband: (c) =>
    `<path d="M19.500 21.500Q32 15 44.500 21.500l.3 3.500Q32 18.500 19.200 25Z" fill="${c}"/><path d="M44 22l8-3-2 5 3 3-9-1Z" fill="${c}" ${LINE} stroke-width=".7"/>`,
  shades: () =>
    `<path d="M20 25h24" stroke="#26262e" stroke-width="1.600"/><rect x="21.500" y="24" width="9.500" height="6" rx="2.500" fill="#26262e"/><rect x="33" y="24" width="9.500" height="6" rx="2.500" fill="#26262e"/><path d="M23.500 28l2.500-3m9 3l2.500-3" stroke="#fff" stroke-width="1" opacity=".7"/>`,
  heartPin: (c) => `<path d="M41 16.500c-4-3-3-7 0-5.500 3-1.500 4 2.500 0 5.500Z" fill="${c}" ${LINE} stroke-width=".6"/>`,
  bandage: (c) =>
    `<path d="M19.300 20Q32 14 44.700 20l.3 4Q32 18 19 24Z" fill="${c}" ${LINE} stroke-width=".7"/><path d="M26 17.500l3 4m5-5l3 4" stroke="rgba(0,0,0,.25)" stroke-width=".9"/>`,
  phone: (c) =>
    `<g transform="rotate(12 53 45)"><rect x="47.500" y="35" width="11" height="18" rx="2" fill="${c}"/><rect x="49" y="37" width="8" height="13" rx=".8" fill="#a9e4f5"/><path d="M53 46.500c-4-3-3-6 0-4.500 3-1.500 4 1.500 0 4.500Z" fill="#ea558a"/></g>`,
  torch: (c) =>
    `<path d="M11 58l2.500-19" stroke="${c}" stroke-width="3" stroke-linecap="round"/><path d="M14 42C5 38 8 30 12 27c0 3 2 4 3 1 5 5 6 12-1 14Z" fill="#ef6a2b"/><path d="M14 41c-4-2-3-6-1-8 0 2 2 2 2 1 2 3 2 6-1 7Z" fill="#ffd35c"/>`,
  parasol: (c) =>
    `<path d="M52 60V26" stroke="#7a5a3c" stroke-width="2" stroke-linecap="round"/><path d="M39 28C40 14 64 14 63 28q-3-3-6 0-2.500-3-6 0-3-3-6 0-3-3-6 0Z" fill="${c}" ${LINE} stroke-width=".8"/><path d="M51 17.500q-4 5-6 10.500m6-10.500q4 5 6 10.500" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1"/>`,
  armyHelmet: (c) =>
    `<path d="M17 21C17 7 47 7 47 21l2 2H15Z" fill="${c}" ${LINE}/><path d="M32 11l1.200 2.700 2.900.300-2.200 1.900.7 2.900-2.600-1.500-2.600 1.500.7-2.900-2.200-1.900 2.900-.300Z" fill="#f2c14e"/>`,
  fishbowl: (c) =>
    `<circle cx="32" cy="27" r="19.500" fill="${c}" opacity=".13"/><circle cx="32" cy="27" r="19.500" fill="none" stroke="${c}" stroke-width="1.800"/><path d="M18 19q3-6 8-8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><g fill="#fff" opacity=".8"><circle cx="47" cy="35" r="1.500"/><circle cx="45" cy="40" r="1"/></g>`,
  shavedIce: (c) =>
    `<path d="M20 17C16 9 25 10 25 6c3 2 5-4 8-3 2 4 6 0 7 4 5 0 7 6 4 10Z" fill="${c}" ${LINE} stroke-width=".8"/><path d="M25 12l2-2m5-1l2-2m4 6l2-2" stroke="#fff" stroke-width="1.500" stroke-linecap="round" opacity=".8"/><path d="M18 17h28l-2 4H20Z" fill="#fffaf0" ${LINE} stroke-width=".8"/>`,
  flower: (c) =>
    `<g fill="${c}" ${LINE} stroke-width=".5"><circle cx="39" cy="7" r="2.800"/><circle cx="43" cy="9.500" r="2.800"/><circle cx="41.500" cy="13.500" r="2.800"/><circle cx="37" cy="13.500" r="2.800"/><circle cx="35.500" cy="9.500" r="2.800"/></g><circle cx="39.300" cy="10.700" r="2.200" fill="#ffd35c"/>`,
  // a wrestler's mask, with the holes for eyes and mouth
  wrestlerMask: (c) =>
    `<path d="M19.500 26C19 11 45 11 44.500 26c0 9-5 12.500-12.500 12.500S19.500 35 19.500 26Z" fill="${c}" ${LINE}/><path d="M32 13l3 7-3 3-3-3Z" fill="#f2c14e"/><g fill="#fffaf0"><ellipse cx="27" cy="27" rx="3.800" ry="3"/><ellipse cx="37" cy="27" rx="3.800" ry="3"/><ellipse cx="32" cy="34" rx="4" ry="2.200"/></g>${EYES}<path d="M29.500 34h5" stroke="#3b3028" stroke-width="1.300"/>`,
  // the hood of a bear: two round ears and a snout over the forehead
  bearHood: (c) =>
    `<g fill="${c}" ${LINE} stroke-width=".8"><circle cx="20" cy="10" r="4.500"/><circle cx="44" cy="10" r="4.500"/><path d="M17 32C14 10 25 5 32 5s18 5 15 27l-3.500 2c2-14-3-17-11.500-17s-13.500 3-11.500 17Z"/></g><ellipse cx="32" cy="13" rx="4.500" ry="3" fill="#fffaf0" opacity=".85"/><ellipse cx="32" cy="12" rx="1.800" ry="1.200" fill="#3b3028"/><circle cx="25.500" cy="10.500" r="1.200" fill="#3b3028"/><circle cx="38.500" cy="10.500" r="1.200" fill="#3b3028"/>`,
  hood: (c) => `<path d="M16 36C13 12 24 6 32 6s19 6 16 30l-4 2c4-15-1-22-12-22S16 23 20 38Z" fill="${c}" ${LINE}/>`,
  scarf: (c) =>
    `<path d="M20 35q12 8 24 0l1 7q-13 7-26 0Z" fill="${c}" ${LINE} stroke-width=".8"/><path d="M39 41l6 1 1 14-6-1Z" fill="${c}" ${LINE} stroke-width=".8"/>`,
  moustache: (c) =>
    `<path d="M32 30.500c-4-2-8 0-9 4 4 1.500 7 0 9-2 2 2 5 3.500 9 2-1-4-5-6-9-4Z" fill="${c}" ${LINE} stroke-width=".5"/>`,
  beard: (c) =>
    `<path d="M20 29c0 14 5 17 12 17s12-3 12-17c-3 3-6 3-12 3s-9 0-12-3Z" fill="${c}" ${LINE} stroke-width=".6"/><path d="M29 35q3 2 6 0" stroke="#3b3028" stroke-width="1.500" fill="none" stroke-linecap="round"/>`,
  miningHelmet: (c) =>
    `<path d="M19 20C19 6 45 6 45 20Z" fill="${c}" ${LINE}/><rect x="16" y="18.500" width="32" height="3.600" rx="1.800" fill="${c}" ${LINE} stroke-width=".8"/><circle cx="32" cy="13" r="3.600" fill="#fff3b0" ${LINE}/>`,
  bandana: (c) =>
    `<path d="M19.500 22C20 10 44 10 44.500 22q-12.500-6-25 0Z" fill="${c}" ${LINE} stroke-width=".7"/><g fill="#fffaf0" opacity=".85"><circle cx="26" cy="15.500" r="1.200"/><circle cx="32" cy="13.500" r="1.200"/><circle cx="38" cy="15.500" r="1.200"/></g>`,
  cowboyHat: (c) =>
    `<path d="M10 15c4 6 10 5 22 5s18 1 22-5c-3 1-6 1-9 0C43 4 39 3 35 6c-2 1-4 1-6 0-4-3-8-2-10 9-3 1-6 1-9 0Z" fill="${c}" ${LINE} stroke-width=".8"/><path d="M19.500 14.500q12.500 4 25 0" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.800"/>`,
  veil: (c) => `<path d="M20 28.500h24q0 10-12 12.500-12-2.500-12-12.500Z" fill="${c}" ${LINE} stroke-width=".7"/>`,
  antennae: (c) =>
    `<path d="M27 15C25 8 22 6 19 5m18 10c2-7 5-9 8-10" fill="none" stroke="#3b3028" stroke-width="1.500"/><circle cx="19" cy="5" r="2.600" fill="${c}" ${LINE} stroke-width=".6"/><circle cx="45" cy="5" r="2.600" fill="${c}" ${LINE} stroke-width=".6"/>`,
  balloon: (c) =>
    `<path d="M52 27q-3 14 0 32" fill="none" stroke="#3b3028" stroke-width="1"/><ellipse cx="52" cy="18" rx="7.500" ry="9.500" fill="${c}" ${LINE} stroke-width=".8"/><path d="M48.500 14q1-3 3-3.500" stroke="#fff" stroke-width="1.500" fill="none" stroke-linecap="round" opacity=".8"/>`,
  vial: (c) =>
    `<path d="M48 36h8M50 36v6l-4 11q0 4 4 4h4q4 0 4-4l-4-11v-6" fill="rgba(255,255,255,.75)" stroke="#3b3028" stroke-width="1.200"/><path d="M48 48h8l2 5q0 3-4 3h-4q-4 0-4-3Z" fill="${c}"/>`,
  oneLens: (c) =>
    `<circle cx="36.500" cy="27" r="4.600" fill="rgba(255,255,255,.45)" stroke="${c}" stroke-width="1.600"/><path d="M40 30l3 6" stroke="${c}" stroke-width="1.100"/>`,
  bubble: (c) =>
    `<circle cx="37" cy="34" r="5.500" fill="${c}" opacity=".88" ${LINE} stroke-width=".7"/><circle cx="35" cy="32" r="1.200" fill="#fff" opacity=".8"/>`,
  topHat: (c) =>
    `<ellipse cx="32" cy="16.500" rx="17" ry="3.300" fill="${c}"/><path d="M23 16L22 3q10-3 20 0l-1 13Z" fill="${c}"/><path d="M22.700 12.500h18.600" stroke="rgba(255,255,255,.55)" stroke-width="2"/>`,
  sombrero: (c) =>
    `<ellipse cx="32" cy="15.500" rx="24" ry="4.500" fill="${c}" ${LINE} stroke-width=".8"/><path d="M23 15C24 4 28 2 32 2s8 2 9 13Z" fill="${c}"/><path d="M12 15.500q20 6 40 0" fill="none" stroke="#fffaf0" stroke-width="1.200" stroke-dasharray="2 2"/>`,
  star: (c) =>
    `<path d="M22 12l1.700 3.700 4 .400-3 2.700.900 4-3.600-2.100-3.600 2.100.900-4-3-2.700 4-.400Z" fill="${c}" ${LINE} stroke-width=".6"/>`,
};
