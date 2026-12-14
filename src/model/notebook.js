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

// The pages in the order they are shown, which says nothing about their owners.
export function pagesOf(puzzle) {
  const weight = (clue) => [...String(clue.id)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 997, 7);
  return puzzle.clues.filter(isPage).sort((a, b) => weight(a) - weight(b) || String(a.id).localeCompare(String(b.id)));
}

export const suspectsOf = (puzzle) => puzzle.characters.filter((c) => !c.isVictim).map((c) => c.id);

// Does a page name this person?
export const names = (clue, characterId) => JSON.stringify(clue.params ?? {}).includes(`"${characterId}"`);
