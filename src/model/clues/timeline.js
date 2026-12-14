import { t } from "../../i18n/i18n.js";
import { targetLabel } from "./shared.js";

// Clues of a case told backwards (model/timeline.js), about the step a person has just made. Only offered when the case has
// several moments (`timeline: true`). The moment they speak of is that of their owner (see describeClue).

const WAYS = ["north", "south", "east", "west", "diagonal"];
const wayLabels = () => ({
  north: t("dritto verso nord"),
  south: t("dritto verso sud"),
  east: t("dritto verso est"),
  west: t("dritto verso ovest"),
  diagonal: t("in diagonale"),
});
const wayName = (way) => wayLabels()[way] ?? wayLabels().north;

export const TIMELINE_CLUES = {
  timeSectorRule: {
    internal: true,
    label: t("Ogni momento sulla sua mappa"),
    params: [],
    describe: () => t("Ogni momento ha la sua mappa."),
  },
  timeStepRule: {
    internal: true,
    label: t("Un passo al minuto"),
    params: [],
    describe: () => t("Da un minuto all'altro ognuno si muove di esattamente un passo, anche in diagonale."),
  },
  stepWay: {
    timeline: true,
    label: t("L'ultimo passo va in una direzione"),
    params: [{ name: "way", kind: "enum", values: WAYS, labels: wayLabels(), default: "north", label: t("Come si è mosso") }],
    describe: (params) => t("L'ultimo passo per arrivare lì è {way}.", { way: wayName(params.way) }),
    negatedDescribe: (params) => t("L'ultimo passo per arrivare lì non è {way}.", { way: wayName(params.way) }),
  },
  stepRoom: {
    timeline: true,
    label: t("Ha appena cambiato stanza"),
    params: [],
    describe: () => t("Ha appena cambiato stanza."),
    negatedDescribe: () => t("È ancora nella stessa stanza del minuto precedente."),
  },
  stepTrace: {
    timeline: true,
    label: t("È nella casella appena lasciata da"),
    params: [{ name: "targetId", kind: "character", label: t("Personaggio") }],
    describe: (params, puzzle) => t("È nella casella appena lasciata da {v}.", { v: targetLabel(puzzle, params.targetId) }),
    negatedDescribe: (params, puzzle) => t("Non è nella casella appena lasciata da {v}.", { v: targetLabel(puzzle, params.targetId) }),
  },
};
