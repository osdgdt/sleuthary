// Cases with a torn notebook: the clues are pages with no name on them. Each suspect wrote exactly one; whose is whose is
// deduced together with the positions, and nobody wrote a page that names themselves. The author's case keeps the true owner
// on each clue (`characterId`), which is never shown before the end. `grid.notebook = true`; without the field nothing changes.
export const hasNotebook = (grid) => grid?.notebook === true;

export function setNotebook(grid, on) {
  if (on) grid.notebook = true;
  else delete grid.notebook;
}

// `grid.forged = true` on top: the murderer wrote their page anew and everything it says is false; the other pages hold.
export const hasForged = (grid) => hasNotebook(grid) && grid.forged === true;

export function setForged(grid, on) {
  if (on) grid.forged = true;
  else delete grid.forged;
}

// «A, e inoltre B» is two statements about the same author: each can be checked on its own.
export const partsOf = (spec) =>
  spec.type === "orClue" && spec.params?.joiner === "and" && !spec.negate ? [...partsOf(spec.params.a), ...partsOf(spec.params.b)] : [spec];

export const isPage = (clue) => !!clue.characterId;

// Whose a clue may be shown to be while the case is open: nobody for a page, so that hints and highlights never give it away.
export const shownOwnerId = (puzzle, clue) => (hasNotebook(puzzle.grid) && isPage(clue) ? null : clue.characterId);

// The pages in the order they are shown, which says nothing about their owners: mixed by what they say, so that every device (and
// the printed sheet) shows the same order. A mix that by chance follows the people, forwards or backwards, is thrown away: a player
// who saw the pages in the order of the people did not have to work out whose they are. `grid.pagesInOrder`: as the author wrote
// them (the lessons, whose words name the pages by number).
export function pagesOf(puzzle) {
  const pages = puzzle.clues.filter(isPage);
  if (puzzle.grid.pagesInOrder || pages.length < 2) return pages;
  const owners = suspectsOf(puzzle);
  const said = new Map(pages.map((clue) => [clue, `${clue.id} ${clue.type} ${!!clue.negate} ${JSON.stringify(clue.params ?? {})}`]));
  let order = pages;
  for (let salt = 0; salt < 50; salt++) {
    const weight = new Map(pages.map((clue) => [clue, mixed(`${salt} ${said.get(clue)}`)]));
    order = [...pages].sort((a, b) => weight.get(a) - weight.get(b) || String(a.id).localeCompare(String(b.id)));
    if (!followsPeople(order, owners)) break;
  }
  return order;
}

// More than one page in the place of its author, counting from the first or from the last (with two or three people some always is).
function followsPeople(pages, owners) {
  const places = pages.map((clue) => owners.indexOf(clue.characterId));
  const inPlace = (list) => list.filter((place, i) => place === i).length;
  const neighbours = places.filter((place, i) => i > 0 && Math.abs(place - places[i - 1]) === 1).length;
  return inPlace(places) > 1 || inPlace([...places].reverse()) > 1 || (pages.length > 4 && neighbours > 2);
}

// A number from a text in which one different letter changes everything (FNV-1a, then stirred).
function mixed(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 13), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

export const suspectsOf = (puzzle) => puzzle.characters.filter((c) => !c.isVictim).map((c) => c.id);

// Does a page name this person?
export const names = (clue, characterId) => JSON.stringify(clue.params ?? {}).includes(`"${characterId}"`);
