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

export function notebookPredicate(pages) {
  return (pm, isComplete) => {
    const allowed = pages.map((row) => row.map((predicate) => !!predicate && predicate(pm, isComplete) !== false));
    if (!matchPages(allowed)) return false;
    return isComplete ? true : undefined;
  };
}
