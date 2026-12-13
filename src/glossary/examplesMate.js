// Glossary entries of the cases that end in checkmate (see examples.js for the format of an entry).
import { t } from "../i18n/i18n.js";

const ONE_ROOM = ["AAAAA", "AAAAA", "AAAAA", "AAAAA", "AAAAA"];
const ROOM_NAMES = () => ({ A: t("Salotto") });
const CAST = { b: { at: [2, 3] }, c: { at: [4, 1] } };
const world = { map: ONE_ROOM, rooms: ROOM_NAMES, mate: true, pieces: { a: "bishop", b: "rook", c: "knight" }, cast: CAST };

export const MATE_ENTRIES = [
  {
    id: "attacks",
    type: "attacks",
    family: "mate",
    owner: "a",
    params: { targetId: "@c:b" },
    explain: () => t("Ogni personaggio è un pezzo degli scacchi e tiene sotto tiro le caselle dove potrebbe muovere."),
    world,
  },
  {
    id: "attacksCount",
    type: "attacksCount",
    family: "mate",
    owner: "a",
    params: { count: 1 },
    explain: () => t("Conta le persone che il pezzo può raggiungere: la vittima non conta."),
    world,
  },
  {
    id: "attackedBy",
    type: "attackedBy",
    family: "mate",
    owner: "a",
    params: { count: 0 },
    explain: () => t("Conta i pezzi che possono raggiungere il personaggio."),
    world,
  },
];
