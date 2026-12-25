// What a clue asks, in a line or two, about THIS clue (its people, objects and numbers): the first thing the window of a clue says
// (cluePopover.js). The meaning follows the solver (solver/predicates). A kind without words of its own takes the first two
// sentences of its glossary card.
import { t } from "../i18n/i18n.js";
import { currentClue } from "../model/clueUpgrade.js";
import { countsOwner } from "../model/clueTypes.js";
import { lowerFirst, targetLabel } from "../model/clues/shared.js";
import { floorName } from "../model/clues/floors.js";
import { hasFloors } from "../model/sectors.js";
import { isObjectTypeTarget } from "../model/icons.js";

const one = (value) => (Array.isArray(value) ? (value.length === 1 ? value[0] : null) : (value ?? null));
// who gives the clue, by name (a page of a torn notebook has no name: it must not be told)
const speaker = (puzzle, clue) =>
  (!puzzle.grid.notebook && puzzle.characters.find((c) => c.id === clue.characterId)?.name) || t("chi dà l'indizio");
const numberOf = (params) => (Number.isFinite(params.count) ? params.count : 1);

const floorNote = (puzzle) => hasFloors(puzzle.grid) && t("Vale solo sullo stesso piano: chi è su un altro piano non conta.");

function direction(p, puzzle) {
  const v = targetLabel(puzzle, p.targetId);
  const n = p.distance;
  const far = {
    north: () => t("Sta più in alto di {v}, a qualunque distanza e in qualunque colonna.", { v }),
    south: () => t("Sta più in basso di {v}, a qualunque distanza e in qualunque colonna.", { v }),
    east: () => t("Sta più a destra di {v}, a qualunque distanza e in qualunque riga.", { v }),
    west: () => t("Sta più a sinistra di {v}, a qualunque distanza e in qualunque riga.", { v }),
  };
  const next = {
    north: () => t("Sta nella riga subito sopra quella di {v}, in qualunque colonna.", { v }),
    south: () => t("Sta nella riga subito sotto quella di {v}, in qualunque colonna.", { v }),
    east: () => t("Sta nella colonna subito a destra di quella di {v}, in qualunque riga.", { v }),
    west: () => t("Sta nella colonna subito a sinistra di quella di {v}, in qualunque riga.", { v }),
  };
  const steps = {
    north: () => t("Sta {n} righe più in alto di {v}, in qualunque colonna.", { n, v }),
    south: () => t("Sta {n} righe più in basso di {v}, in qualunque colonna.", { n, v }),
    east: () => t("Sta {n} colonne più a destra di {v}, in qualunque riga.", { n, v }),
    west: () => t("Sta {n} colonne più a sinistra di {v}, in qualunque riga.", { n, v }),
  };
  return [(n ? (n === 1 ? next : steps) : far)[p.direction]?.(), floorNote(puzzle)];
}

function ownRoom(p, puzzle, clue) {
  const n = numberOf(p);
  if (p.who === "count")
    return [
      n === 1
        ? t("Nella sua stanza c'è una sola persona che corrisponde, né di più né di meno.")
        : t("Nella sua stanza le persone che corrispondono sono {n} in tutto, né di più né di meno.", { n }),
      countsOwner(clue, puzzle) && t("Conta anche {name}, se corrisponde alla descrizione.", { name: speaker(puzzle, clue) }),
    ];
  if (p.who === "nobody")
    return [
      p.zoneId
        ? t("Sta in {v}, e in quella stanza non c'è nessun altro.", { v: targetLabel(puzzle, p.zoneId) })
        : t("Nella sua stanza non c'è nessun altro."),
      t("Vale anche per la vittima."),
    ];
  if (p.who === "only" && (p.property !== "oneOf" || one(p.personIds)))
    return [
      t("Nella sua stanza sono in due: {name} e {other}.", {
        name: speaker(puzzle, clue),
        other: one(p.personIds) ? targetLabel(puzzle, one(p.personIds)) : t("una persona che corrisponde"),
      }),
      t("Nessun altro, nemmeno la vittima."),
    ];
  if (p.who === "someone")
    return [
      t("Nella sua stanza c'è almeno un'altra persona che corrisponde."),
      t("Senza contare {name}.", { name: speaker(puzzle, clue) }),
    ];
  return null;
}

function howMany(p, puzzle) {
  const n = numberOf(p);
  const here = p.axis && p.axis !== "anywhere";
  if (n === 0)
    return [
      p.property
        ? here
          ? t("In quel posto non c'è nessuna persona che corrisponde.")
          : t("In tutta la mappa non c'è nessuna persona che corrisponde.")
        : t("Quel posto è vuoto: non c'è nessuno."),
      p.property && here && t("Ci può essere qualcun altro."),
    ];
  if (n === 1)
    return [
      here
        ? t("In quel posto c'è una sola persona che corrisponde, né di più né di meno.")
        : t("In tutta la mappa c'è una sola persona che corrisponde."),
      p.axis === "row" || p.axis === "col" ? lineNote(puzzle) || t("Non dice chi è.") : t("Non dice chi è."),
    ];
  return [
    !p.property
      ? t("In quel posto le persone sono {n} in tutto, né di più né di meno.", { n })
      : here
        ? t("In quel posto le persone che corrispondono sono {n} in tutto, né di più né di meno.", { n })
        : t("In tutta la mappa le persone che corrispondono sono {n}, né di più né di meno.", { n }),
    t("Non dice chi sono."),
  ];
}

const lineNote = (puzzle) => hasFloors(puzzle.grid) && t("Conta tutti i piani insieme.");

function sharing(p, puzzle) {
  if (p.relation && p.relation !== "same") return null;
  const v = targetLabel(puzzle, p.targetId);
  if (p.axis === "floor") return [t("Sta sullo stesso piano di {v}, in una stanza qualsiasi.", { v })];
  if (p.axis === "room") return [t("Nella sua stanza, in una casella qualsiasi, c'è {v}.", { v })];
  const main = {
    row: () => t("Sulla sua stessa riga, vicino o lontano, c'è {v}.", { v }),
    col: () => t("Sulla sua stessa colonna, vicino o lontano, c'è {v}.", { v }),
  }[p.axis]?.();
  return [main, whereNote(p, puzzle)];
}

const whereNote = (p, puzzle) =>
  p.where === "ownRoom"
    ? t("Conta solo ciò che è nella sua stessa stanza.")
    : p.where === "otherRoom"
      ? t("Conta solo ciò che è in un'altra stanza.")
      : floorNote(puzzle) || t("I muri in mezzo non contano.");

const RING_NOTE = () => t("Gli strati sono gli anelli della mappa: il primo è il bordo, l'ultimo il centro.");
const LIGHT_NOTE = () => t("Ogni luce illumina le caselle vicine, anche in diagonale, ma non passa i muri.");
const GEM_NOTE = () => t("Ogni gemma va a chi è a meno passi, fra la persona della sua riga e quella della sua colonna.");
const TRAIL_NOTE = () => t("La scia è la strada fatta dal bordo della mappa fino alla sua casella.");

const relation = (table, p, puzzle) => table[p.relation]?.(targetLabel(puzzle, p.targetId));

// type -> (params, puzzle, clue) => [what it asks, a remark or nothing], or null for the words of the glossary
const SHORT = {
  adjacent: (p, puzzle) => {
    if (p.side || p.withOther) return null;
    const v = targetLabel(puzzle, p.targetId);
    if (puzzle.grid.zones.some((z) => z.id === p.targetId))
      return [t("Sta fuori da {v}, in una casella attaccata alla sua parete.", { v }), t("In diagonale non conta.")];
    return [
      t("Sta in una casella attaccata a {v}: sopra, sotto, a destra o a sinistra.", { v }),
      isObjectTypeTarget(p.targetId) && t("In diagonale o attraverso un muro non conta."),
    ];
  },
  inRoom: (p, puzzle) => (p.count ? null : [t("Sta in una casella qualsiasi di {v}.", { v: targetLabel(puzzle, p.zoneId) })]),
  onObjectType: (p) => {
    const id = one(p.objectTypeId);
    if (!id) return null;
    if (id === "anySeat") return [t("Sta nella stessa casella di un posto a sedere.")];
    return [t("Sta nella stessa casella di {v}.", { v: targetLabel(null, `objtype:${id}`) }), t("Stare nella casella accanto non basta.")];
  },
  directionDistance: direction,
  inRowOrCol: (p, puzzle) => {
    if (p.parity && p.parity !== "index") return null;
    const n = p.index;
    return p.axis === "row"
      ? [
          t("Sta nella riga {n}, quella con la scritta R{n}.", { n }),
          hasFloors(puzzle.grid) ? t("Ogni piano ha la sua: vale su qualunque piano.") : t("Le righe si contano dall'alto."),
        ]
      : [t("Sta nella colonna {n}, quella con la scritta C{n}.", { n }), t("Le colonne si contano da sinistra.")];
  },
  inOwnRoom: ownRoom,
  onlyOneWithProperty: (p, puzzle, clue) => [t("Vale per {name} e per nessun altro, in tutta la mappa.", { name: speaker(puzzle, clue) })],
  peopleCount: howMany,
  sharesWith: sharing,
  someoneAtOffset: (p, puzzle, clue) =>
    (p.colDirection || p.cols) && (p.rowDirection || p.rows)
      ? [
          p.property
            ? t("Partendo dalla casella di {name}, da quella parte c'è almeno una persona che corrisponde.", {
                name: speaker(puzzle, clue),
              })
            : t("Partendo dalla casella di {name}, da quella parte c'è almeno una persona.", { name: speaker(puzzle, clue) }),
          floorNote(puzzle) || t("Le due indicazioni devono valere tutte e due per la stessa persona."),
        ]
      : null,
  inCorner: (p) =>
    p.scope === "room"
      ? [t("Sta in una casella che ha il muro della sua stanza su due lati che si toccano.")]
      : [t("Sta in una delle quattro caselle agli angoli della mappa.")],
  nextToWall: () => [t("Almeno un lato della sua casella è un muro o il bordo della mappa.")],
  sameRoomTogether: () => [t("Le due persone sono nella stessa stanza."), t("Con loro può esserci qualcun altro.")],
  peoplePerRoom: () => [t("Vale per ogni stanza della mappa, una per una.")],
  floorOrder: (p, puzzle) => [
    relation(
      {
        higher: (v) => t("Il suo piano è più in alto di quello di {v}, di uno o più piani.", { v }),
        lower: (v) => t("Il suo piano è più in basso di quello di {v}, di uno o più piani.", { v }),
        justAbove: (v) => t("Sta un piano esatto sopra {v}.", { v }),
        justBelow: (v) => t("Sta un piano esatto sotto {v}.", { v }),
      },
      p,
      puzzle
    ),
    t("Il piano disegnato per primo è il più alto."),
  ],
  onFloor: (p, puzzle) =>
    one(p.floorId) ? [t("Sta al piano {v}, in una stanza qualsiasi.", { v: floorName(puzzle, one(p.floorId)) })] : null,
  ringOrder: (p, puzzle) => [
    relation(
      {
        inner: (v) => t("Il suo strato è più vicino al centro di quello di {v}, di uno o più strati.", { v }),
        outer: (v) => t("Il suo strato è più vicino al bordo di quello di {v}, di uno o più strati.", { v }),
        justInside: (v) => t("Sta uno strato esatto più dentro di {v}.", { v }),
        justOutside: (v) => t("Sta uno strato esatto più fuori di {v}.", { v }),
        same: (v) => t("Sta nello stesso strato di {v}, in un punto qualsiasi.", { v }),
      },
      p,
      puzzle
    ),
    RING_NOTE(),
  ],
  onRing: (p) => [
    p.ring === 1
      ? t("Sta in una casella lungo il bordo della mappa.")
      : p.ring
        ? t("Sta nello strato {n}, contando dal bordo.", { n: p.ring })
        : null,
    RING_NOTE(),
  ],
  ringMates: (p, puzzle, clue) => [
    t("Nel suo strato, senza contare {name}, il numero di persone è {n}.", { n: numberOf(p), name: speaker(puzzle, clue) }),
    RING_NOTE(),
  ],
  gemsTaken: (p) => [
    numberOf(p) === 0
      ? t("Ogni gemma della sua riga e della sua colonna è finita a un altro, o è rimasta a terra.")
      : t("Il numero di gemme che ha preso, fra quelle della sua riga e della sua colonna, è {n}.", { n: numberOf(p) }),
    GEM_NOTE(),
  ],
  gemsMore: (p, puzzle) => [
    t("Conta le sue gemme e quelle di {v}: le sue sono di più, anche di una sola.", { v: targetLabel(puzzle, p.targetId) }),
    GEM_NOTE(),
  ],
  gemsFrom: (p, puzzle) => [
    t("Una gemma era contesa fra loro due, una persona nella riga e l'altra nella colonna: {v} era a più passi e l'ha persa.", {
      v: targetLabel(puzzle, p.targetId),
    }),
  ],
  gemsLeft: (p) => [
    t("Il numero di gemme rimaste a terra è {n}: le due persone che se le contendevano erano a pari passi.", { n: numberOf(p) }),
  ],
  lightsSeen: (p) => [
    numberOf(p) === 0
      ? t("Sulla sua casella non arriva la luce di nessun altro.")
      : t("Il numero di luci degli altri che arrivano sulla sua casella è {n}.", { n: numberOf(p) }),
    LIGHT_NOTE(),
  ],
  litBy: (p, puzzle) => [t("La luce di {v} arriva sulla sua casella.", { v: targetLabel(puzzle, p.targetId) }), LIGHT_NOTE()],
  inPurple: () => [t("Sulla sua casella arriva anche la luce di almeno un'altra persona."), LIGHT_NOTE()],
  attacks: (p, puzzle) => [
    t("Il suo pezzo degli scacchi, con una mossa, può arrivare sulla casella di {v}.", { v: targetLabel(puzzle, p.targetId) }),
  ],
  attacksCount: (p) => [
    t("Il numero di persone che il suo pezzo degli scacchi può raggiungere è {n}.", { n: numberOf(p) }),
    t("La vittima non conta."),
  ],
  attackedBy: (p) => [
    p.count === 0
      ? t("Nessun pezzo può arrivare sulla sua casella.")
      : t("Il numero di pezzi che possono arrivare sulla sua casella è {n}.", { n: numberOf(p) }),
  ],
  sameIslet: (p, puzzle) => [
    t("Con quella marea la sua casella e quella di {v} sono all'asciutto e collegate, senza acqua in mezzo.", {
      v: targetLabel(puzzle, p.targetId),
    }),
    t("Le caselle si collegano di lato, anche tra stanze diverse."),
  ],
  isletMates: (p) => [
    p.count === 0
      ? t("Con quella marea è all'asciutto, e sul suo pezzo di terra non c'è nessun altro.")
      : t("Il numero di altre persone sul suo pezzo di terra asciutta, con quella marea, è {n}.", { n: numberOf(p) }),
  ],
  underAt: () => [t("Con quella marea la sua casella è sott'acqua."), t("Nessuno si sposta: è l'acqua che sale e scende.")],
  trailMeets: (p) => {
    if (!Number.isFinite(p.count)) return null;
    const main =
      p.count === 0
        ? t("Le due scie non hanno nessuna casella in comune.")
        : p.count === 1
          ? t("Le due scie hanno una sola casella in comune.")
          : t("Le due scie hanno {n} caselle in comune, né di più né di meno.", { n: p.count });
    return [main, TRAIL_NOTE()];
  },
  trailMeetsCount: (p) => {
    const n = numberOf(p);
    return [
      n === 0
        ? t("La sua scia non ha caselle in comune con quella di nessun altro.")
        : t("Il numero di persone con una scia che tocca la sua è {n}.", { n }),
      TRAIL_NOTE(),
    ];
  },
  trailLonger: (p, puzzle) => [
    t("La sua scia passa su più caselle di quella di {v}.", { v: targetLabel(puzzle, p.targetId) }),
    TRAIL_NOTE(),
  ],
  trailSide: (p) => [
    {
      north: () => t("La sua scia comincia dal lato in alto della mappa."),
      south: () => t("La sua scia comincia dal lato in basso della mappa."),
      east: () => t("La sua scia comincia dal lato destro della mappa."),
      west: () => t("La sua scia comincia dal lato sinistro della mappa."),
    }[p.direction]?.(),
    TRAIL_NOTE(),
  ],
};

// The same for a clue that is denied, where «Non è vero che…» in front of the words above would be hard to read.
const DENIED = {
  attackedBy: (p) => (p.count === 0 ? [t("Almeno un pezzo può arrivare sulla sua casella.")] : null),
  adjacent: (p, puzzle) =>
    p.side || p.withOther || !isObjectTypeTarget(p.targetId)
      ? null
      : [
          t("Nelle caselle attaccate alla sua, sopra, sotto, a destra e a sinistra, non c'è {v}.", { v: targetLabel(puzzle, p.targetId) }),
          t("In diagonale o oltre un muro ci può essere."),
        ],
  inRoom: (p, puzzle) =>
    p.count || !one(p.zoneId) ? null : [t("Sta in una stanza qualsiasi, ma non in {v}.", { v: targetLabel(puzzle, p.zoneId) })],
  onObjectType: (p) =>
    one(p.objectTypeId) && p.objectTypeId !== "anySeat"
      ? [
          t("Nella sua casella non c'è {v}.", { v: targetLabel(null, `objtype:${one(p.objectTypeId)}`) }),
          t("Può essere in una casella accanto."),
        ]
      : null,
  inRowOrCol: (p) =>
    p.parity && p.parity !== "index"
      ? null
      : [
          p.axis === "row"
            ? t("Sta in una riga qualsiasi, ma non nella {n}.", { n: p.index })
            : t("Sta in una colonna qualsiasi, ma non nella {n}.", { n: p.index }),
        ],
  directionDistance: (p, puzzle) => {
    if (p.distance) return null;
    const v = targetLabel(puzzle, p.targetId);
    const main = {
      north: () => t("Sta sulla stessa riga di {v} o più in basso.", { v }),
      south: () => t("Sta sulla stessa riga di {v} o più in alto.", { v }),
      east: () => t("Sta sulla stessa colonna di {v} o più a sinistra.", { v }),
      west: () => t("Sta sulla stessa colonna di {v} o più a destra.", { v }),
    }[p.direction]?.();
    return [main, hasFloors(puzzle.grid) && t("Oppure è su un altro piano, in un punto qualsiasi.")];
  },
  inOwnRoom: (p, puzzle, clue) => {
    if (p.who === "count")
      return [
        t("Nella sua stanza il numero di persone che corrispondono non è {n}: può essere qualunque altro, anche zero.", { n: numberOf(p) }),
        countsOwner(clue, puzzle) && t("Conta anche {name}, se corrisponde alla descrizione.", { name: speaker(puzzle, clue) }),
      ];
    if (p.who === "nobody")
      return [
        p.zoneId
          ? t("O non sta in {v}, oppure è lì ma con qualcun altro.", { v: targetLabel(puzzle, p.zoneId) })
          : t("Nella sua stanza c'è almeno un'altra persona."),
        t("Può essere anche la vittima."),
      ];
    if (p.who === "someone")
      return [t("Nella sua stanza nessun'altra persona corrisponde."), t("Senza contare {name}.", { name: speaker(puzzle, clue) })];
    return null;
  },
  onlyOneWithProperty: (p, puzzle, clue) => [
    t("O non vale per {name}, oppure vale anche per qualcun altro.", { name: speaker(puzzle, clue) }),
  ],
  sharesWith: (p, puzzle) => {
    if (p.relation && p.relation !== "same") return null;
    const v = targetLabel(puzzle, p.targetId);
    if (p.axis === "room") return [t("In nessuna casella della sua stanza c'è {v}.", { v })];
    if (p.axis !== "row" && p.axis !== "col") return null;
    return [
      p.axis === "row"
        ? t("Sulla sua stessa riga non c'è {v}, né vicino né lontano.", { v })
        : t("Sulla sua stessa colonna non c'è {v}, né vicino né lontano.", { v }),
      whereNote(p, puzzle),
    ];
  },
  someoneAtOffset: (p, puzzle, clue) =>
    (p.colDirection || p.cols) && (p.rowDirection || p.rows)
      ? [
          p.property
            ? t("Partendo dalla casella di {name}, da quella parte non c'è nessuna persona che corrisponde.", {
                name: speaker(puzzle, clue),
              })
            : t("Partendo dalla casella di {name}, da quella parte non c'è nessuno.", { name: speaker(puzzle, clue) }),
          floorNote(puzzle),
        ]
      : null,
  litBy: (p, puzzle) => [t("La luce di {v} non arriva sulla sua casella.", { v: targetLabel(puzzle, p.targetId) }), LIGHT_NOTE()],
  inPurple: () => [t("Sulla sua casella non arriva la luce di nessun altro."), LIGHT_NOTE()],
  attacks: (p, puzzle) => [
    t("Il suo pezzo degli scacchi, con una mossa, non può arrivare sulla casella di {v}.", { v: targetLabel(puzzle, p.targetId) }),
  ],
  underAt: () => [t("Con quella marea la sua casella è all'asciutto.")],
};

export const SHORT_TYPES = Object.keys(SHORT);

// -> { text, note } (note may be null), or null when the kind has no words of its own
export function shortMeaning(original, puzzle) {
  const clue = currentClue(original) || original;
  const params = clue.params ?? {};
  // an exact number only: with «almeno», «al massimo» or «un numero qualsiasi» the glossary speaks
  const loose = Object.keys(params).some((key) => key.endsWith("Compare") && params[key] !== "exactly");
  if (loose && clue.type !== "peoplePerRoom") return null;
  const denied = clue.negate && DENIED[clue.type]?.(params, puzzle, clue);
  if (denied?.[0]) return { text: denied[0], note: denied[1] || null };
  const [text, note] = SHORT[clue.type]?.(params, puzzle, clue) ?? [];
  if (!text) return null;
  return { text: clue.negate ? t("Non è vero che {what}", { what: lowerFirst(text) }) : text, note: note || null };
}

// The sentences of a page of a torn notebook («…, e inoltre …»): each clue on its own; any other clue is alone.
export function partsOf(clue) {
  const now = currentClue(clue) || clue;
  if (now.type !== "orClue" || now.negate || now.params?.joiner !== "and") return [clue];
  return [now.params.a, now.params.b]
    .filter(Boolean)
    .flatMap((part) => partsOf({ ...part, params: part.params ?? {}, characterId: clue.characterId }));
}
