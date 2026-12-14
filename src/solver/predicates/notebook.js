// The torn notebook (model/notebook.js): the pages hold if there is a way to give each one to a different suspect so that what
// it says is true of them. `pages` is, for each page, one predicate per suspect (null: that suspect cannot have written it).

// One way to give the pages (rows of booleans) each to a different suspect, or null: owner index by page.
export function matchPages(allowed) {
  const pageOf = new Array(allowed[0]?.length ?? 0).fill(-1);
  const assign = (page, tried) =>
    allowed[page].some((fits, who) => {
      if (!fits || tried.has(who)) return false;
      tried.add(who);
      if (pageOf[who] >= 0 && !assign(pageOf[who], tried)) return false;
      pageOf[who] = page;
      return true;
    });
  for (let page = 0; page < allowed.length; page++) if (!assign(page, new Set())) return null;
  const owners = new Array(allowed.length).fill(-1);
  pageOf.forEach((page, who) => page >= 0 && (owners[page] = who));
  return owners;
}

// The pages shared out: who owns each, and which one is forged (-1: no page can be). `truths` and `lies` are rows of booleans
// by page and suspect; `culprits` are the suspects who can be the murderer, null when no page is forged.
export function sharePages(truths, lies = null, culprits = null) {
  if (!culprits) {
    const owners = matchPages(truths);
    return owners && { owners, forged: -1 };
  }
  for (const who of culprits) {
    for (let page = 0; page < truths.length; page++) {
      if (!lies[page][who]) continue;
      const allowed = truths.map((row, p) => row.map((fits, s) => (p === page ? s === who : fits && s !== who)));
      const owners = matchPages(allowed);
      if (owners) return { owners, forged: page };
    }
  }
  return null;
}

// `forgery` (cases with a forged page): the page rows of the negated statements and who can be the murderer on a board.
export function notebookPredicate(pages, forgery = null) {
  return (pm, isComplete) => {
    const allowed = pages.map((row) => row.map((predicate) => !!predicate && predicate(pm, isComplete) !== false));
    const lies = forgery?.lies.map((row) => row.map((parts) => !!parts && parts.every((part) => part(pm, isComplete) !== false)));
    if (!sharePages(allowed, lies, forgery?.culprits(pm))) return false;
    return isComplete ? true : undefined;
  };
}
