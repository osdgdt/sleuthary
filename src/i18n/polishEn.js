// English only. The clue sentences are built from pieces (a property here, a nested clue there), and a few combinations come out
// longer or stiffer than a person would say them («Was next to a boar, or was next to a horse»). This last pass rewrites those
// shapes into the way they are said; every rule matches one whole sentence, so nothing else is touched.
const OPPOSITE = { north: "south", south: "north", east: "west", west: "east" };
const be = (verb, plural) =>
  ({ was: plural ? "were" : "was", is: plural ? "are" : "is", were: "were", are: "are" })[verb.toLowerCase()] ?? verb;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const NOUN = "(?:a man|a woman)";

const RULES = [
  // «Was next to a boar, or was next to a horse» → «Was next to a boar or a horse»
  [/^(Was|Is) in the front of a car, or (?:was|is) in the back of a car$/, (m, v) => `${v} in a car`],
  [/^(Was|Is) in the back of a car, or (?:was|is) in the front of a car$/, (m, v) => `${v} in a car`],
  [
    /^(Was|Is) in the first or the last row of the map, or (?:was|is) in the first or the last column of the map$/,
    (m, v) => `${v} on the border of the grid`,
  ],
  [
    /^(Was|Is) in the first or the last column of the map, or (?:was|is) in the first or the last row of the map$/,
    (m, v) => `${v} on the border of the grid`,
  ],
  [
    /^(Was|Is) (.+?) (east|west|north|south) of (.+?), or (?:was|is) \2 (east|west|north|south) of \4$/,
    (m, v, d, a, who, b) => (OPPOSITE[a] === b ? `${v} ${d} ${a < b ? `${a} or ${b}` : `${b} or ${a}`} of ${who}` : m),
  ],
  [/^(Was|Is) (next to|on|in|at(?! least)) (.+?), or (?:was|is) \2 (.+)$/, (m, v, prep, a, b) => `${v} ${prep} ${a} or ${b}`],
  // a person with a property: «someone who was a man» → «a man»
  [new RegExp(`^(Was|Is) alone with someone who (?:was|is) (${NOUN})$`), (m, v, n) => `${v} alone with ${n}`],
  [
    new RegExp(`^Someone else in their room (is|was) (${NOUN})(?: and (.+))?$`),
    (m, v, n, rest) => `${cap(v === "is" ? "is" : "was")} with ${n}${rest ? ` who ${v} ${rest}` : ""}`,
  ],
  [/^Someone else in their room: (was|is) /, (m, v) => `Someone else in their room ${v} `],
  [/^No one in their room: (was|is) /, (m, v) => `No one in their room ${v} `],
  [
    new RegExp(`(?:there (?:was|is) )someone who (?:was|is) (${NOUN}), in (the [^,]+?),? and alone$`),
    (m, n, room) => `there was ${n} alone in ${room}`,
  ],
  [
    new RegExp(`there (?:was|is) someone who (?:was|is) (${NOUN}) and (on|next to|in|sitting on) (.+)$`),
    (m, n, prep, rest) => `there was ${n} ${prep} ${rest}`,
  ],
  // counts
  [/^At least one person (is|was|are|were) /, (m, v) => `Someone ${v} `],
  [/^In their room there (?:were|are) exactly 1 people?$/, () => "Was alone"],
  [/^In their room there (?:were|are) exactly 2 people$/, () => "Was alone with another person"],
  [/^In their room there (?:were|are) exactly (\d+) people$/, (m, n) => `Was in a room with exactly ${n} people`],
  [
    /^In their room there (?:were|are) exactly 0 people who (?:was|were|is|are) (an?) (\w+)$/,
    (m, a, role) => `In their room there were no ${role}s`,
  ],
  [
    /^It (?:was|is) not true that in their room there (?:was|were|is|are) at least one person who (was|is) (.+)$/,
    (m, v, rest) => `Nobody in their room ${v} ${rest}`,
  ],
  [/^(Everyone in their room (?:was|is) .+), them included$/, (m, a) => a],
  [
    /^Exactly (\d+) people (?:were|are) one of (.+?) and in (.+)$/,
    (m, n, names, rooms) => (splitNames(names).length === Number(n) ? `${names} were in ${rooms}` : m),
  ],
  [
    /^No one who (?:was|were|is|are) one of (.+?) and in (.+?) (?:was|is) on the map$/,
    (m, names, rooms) => `${names} were not in ${rooms}`,
  ],
  // «exactly one of A and B is at sea»: the pair is the subject, not a property of «a person»
  [
    /^Exactly one person (was|is) one of (.+?) and (.+?) and (at sea|on land|in the sea)$/,
    (m, v, a, b, where) => `Exactly one of ${a} and ${b} ${v} ${where}`,
  ],
  [
    /^It (?:was|is) not true that exactly one person (was|is) one of (.+?) and (.+?) and (at sea|on land|in the sea)$/,
    (m, v, a, b, where) =>
      where === "on land"
        ? `${a} and ${b} ${v === "was" ? "were" : "are"} either both on land or both at sea`
        : `${a} and ${b} ${v === "was" ? "were" : "are"} either both at sea or both on land`,
  ],
  [/^Exactly (\d+) people (was|is) (at sea|on land)$/, (m, n, v, where) => `Exactly ${n} people ${v === "was" ? "were" : "are"} ${where}`],
  // roles
  [
    /^In every room there (?:was|were|is|are) at most one person for whom “(?:was|is) (?:an?) (\w+)” (?:held|holds)$/,
    (m, role) => `There was at most one ${role} per area`,
  ],
  [/^(Every .+?) (?:was|is) alone in the room with someone: (was|is) /, (m, who, v) => `${who} was alone with someone who ${v} `],
  [/ in one of columns (\d+) to (\d+)$/, (m, a, b) => ` in columns ${a} to ${b}`],
  [/ in one of rows (\d+) to (\d+)$/, (m, a, b) => ` in rows ${a} to ${b}`],
  // somebody at a distance
  [
    /^There (?:was|is) someone (north|south|east|west) of them for whom this (?:held|holds): (was|is) (an?) (\w+)$/,
    (m, d, v, a, role) => `${cap(v)} ${OPPOSITE[d]} of ${a} ${role}`,
  ],
  [
    /^There (?:was|is) someone who (?:was|is) (a woman|a man) and (an?) (\w+) (north|south|east|west) of them$/,
    (m, n, a, role, d) =>
      `Was ${OPPOSITE[d]} of ${n} ${role}`.replace(/ of a (woman|man) (\w+)/, ` of $1 ${role}`).replace(/ of (woman|man)/, " of a $1"),
  ],
  [
    /^There (?:was|is) someone ((?:\d+|one) rows? (?:north|south|east|west) of them) for whom this (?:held|holds): (?:was|is) in (.+)$/,
    (m, where, place) => `Someone was in ${place} ${where}`,
  ],
  [
    /^There (?:was|is) someone ((?:\d+|one) rows? (?:north|south|east|west) of them) for whom this (?:held|holds): (?:was|is) (an?) (\w+)$/,
    (m, where, a, role) => `There was ${a} ${role} ${where}`,
  ],
  [
    /^There (was|is) someone (.+? of them) for whom this (?:held|holds): (was|is) (.+)$/,
    (m, v, where, v2, rest) => `There ${v} someone ${where} who ${v2} ${rest}`,
  ],
  [
    /^Exactly (\d+) people (.+? of them) satisfy: (was|is) (.+)$/,
    (m, n, where, v, rest) => {
      const plural = rest.replace(/^(an?) (.+)$/, (x, a, noun) => (/^(on|in|at|next|sitting|standing)\b/.test(noun) ? x : `${noun}s`));
      const verb = v === "was" ? "were" : "are";
      const one = n === "1";
      return one
        ? `Exactly one person ${where} ${v} ${rest}`
        : /s$/.test(plural) && plural !== rest
          ? `Exactly ${n} people ${where} ${verb} ${plural}`
          : `Exactly ${n} people ${where} ${verb} ${rest}`;
    },
  ],
  [
    /^Everyone in their room (was|is) people for whom this (?:held|holds): (?:was|is) (.+)$/,
    (m, v, rest) => `Everyone in their room ${v} ${rest}`,
  ],
  [/^(.* alone with someone): (was|is) (.+)$/, (m, a, v, rest) => `${a} who ${v} ${rest}`],
  // the person herself
  [
    /^In all (?:at least|exactly) one person (was|is) (.+?), but it (?:was|is) not them$/,
    (m, v, rest) => `They ${be(v, true)} not ${rest}, but someone ${v}`,
  ],
];

function splitNames(list) {
  return list.split(/,\s*(?:and\s+)?|\s+and\s+/).filter(Boolean);
}

export function polishEn(sentence) {
  const hadPeriod = /\.$/.test(sentence);
  let text = hadPeriod ? sentence.slice(0, -1) : sentence;
  for (const [pattern, replace] of RULES) {
    const m = pattern.exec(text);
    if (!m) continue;
    const out = replace(...m);
    if (out !== m[0]) text = text.replace(pattern, () => out);
  }
  text = cap(text);
  return hadPeriod ? `${text}.` : text;
}
