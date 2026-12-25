// Glossary entries of the trains and skyscrapers (see examples.js for the format of an entry). Kept apart so that examples.js
// stays small.
import { t } from "../i18n/i18n.js";

// A skyscraper of three floors of two rows each (the highest first); the map is the 6 rows of the three floors one under the other.
const THREE_FLOORS = ["...", "...", "...", "...", "...", "..."];
const FLOOR_NAMES = () => [t("Attico"), t("Primo piano"), t("Pianterreno")];
// A train of two wagons of three columns (the map is 4 rows by 6 columns, the wagons side by side).
const TWO_WAGONS = ["......", "......", "......", "......"];
const WAGON_NAMES = () => [t("Merci"), t("Passeggeri")];
export const FLOOR_ENTRIES = [
  {
    id: "wagons-rule",
    family: "floors",
    title: () => t("Il treno: vagoni affiancati"),
    owner: "a",
    type: null,
    params: {},
    explain: () =>
      t(
        "In un caso a treno la mappa è divisa in vagoni, uno accanto all'altro. Le colonne sono numerate da un vagone all'altro (C1…C6) e ognuna ha una sola persona; le righe si ripetono in ogni vagone (R1…R4) e in ciascun vagone c'è al massimo una persona per riga."
      ),
    tip: () =>
      t(
        "La riga R3 del primo vagone resta libera anche se un'altra persona sta nella R3 del secondo: sono due righe diverse. Un ruolo può valere «uno solo per vagone o piano»."
      ),
    world: { map: TWO_WAGONS, labels: true, wagons: { names: WAGON_NAMES, sizes: [3, 3] }, cast: { b: { at: [0, 1] }, c: { at: [2, 4] } } },
  },
  {
    id: "floors-rule",
    family: "floors",
    title: () => t("Il grattacielo: piani impilati"),
    owner: "a",
    type: null,
    params: {},
    explain: () =>
      t(
        "Ogni piano è una mappa con le sue righe e colonne (R1, R2… e C1, C2… in ciascun piano). Le persone si dispongono come in un cubo: al massimo una per riga, una per colonna di ogni piano e una per «pilastro», cioè la stessa casella (stessa riga e colonna) su tutti i piani."
      ),
    tip: () => t("Le caselle sopra e sotto una persona, nella stessa posizione degli altri piani, sono escluse per tutti."),
    world: { map: THREE_FLOORS, floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] }, cast: { b: { at: [0, 1] }, c: { at: [3, 2] } } },
  },
  {
    id: "sameFloor",
    type: "sharesWith",
    family: "floors",
    owner: "a",
    params: { relation: "same", axis: "floor", targetId: "@c:b" },
    explain: () =>
      t(
        "Il caso è un grattacielo: più piani impilati. Questo indizio dice che le due persone sono sullo stesso piano (dove, in quel piano, non importa)."
      ),
    tip: () =>
      t("In un grattacielo c'è al massimo una persona per riga, per colonna e anche in verticale: stessa casella di piani diversi."),
    world: { map: THREE_FLOORS, floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] }, cast: { b: { at: [0, 1] } } },
  },
  {
    id: "floorOrder",
    type: "floorOrder",
    family: "floors",
    owner: "a",
    params: { relation: "higher", targetId: "@c:b" },
    explain: () =>
      t(
        "Confronta il piano di due persone: più in alto, più in basso, oppure subito sopra o subito sotto (il piano vicino). Il piano più in alto è il primo della lista."
      ),
    world: { map: THREE_FLOORS, floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] }, cast: { b: { at: [2, 1] } } },
  },
  {
    id: "onFloor",
    type: "onFloor",
    family: "floors",
    owner: "a",
    params: { floorId: "@f:2" },
    explain: () => t("La persona è in un piano preciso, scelto per nome."),
    world: { map: THREE_FLOORS, floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] }, cast: { b: { at: [0, 0] }, c: { at: [3, 2] } } },
  },
  {
    id: "floors-lift",
    type: "adjacent",
    family: "floors",
    title: () => t("Accanto all'ascensore"),
    owner: "a",
    params: { targetId: "@t:elevator" },
    explain: () =>
      t(
        "L'ascensore è un pozzo che attraversa tutti i piani, sempre nella stessa casella (stessa riga e stessa colonna di ciascun piano). Chi sta sull'ascensore di un piano è accanto all'ascensore di tutti gli altri piani; su ogni piano è accanto all'ascensore anche chi sta in una casella vicina."
      ),
    tip: () => t("In un pozzo c'è al massimo una persona, e fra piani diversi non si è mai vicini senza ascensore o scale."),
    world: { map: THREE_FLOORS, floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] }, ways: { lift: [1, 2] }, cast: { b: { at: [0, 0] } } },
  },
  {
    id: "floors-stairs",
    type: "adjacent",
    family: "floors",
    title: () => t("Accanto alle scale"),
    owner: "a",
    params: { targetId: "@t:stairs" },
    explain: () =>
      t(
        "Le scale collegano una casella di un piano a una casella del piano sopra o sotto. Chi sta su un'estremità è accanto all'altra estremità; in ogni piano è accanto alle scale anche chi sta in una casella vicina."
      ),
    world: {
      map: THREE_FLOORS,
      floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] },
      ways: {
        stairs: [
          [1, 0],
          [2, 2],
        ],
      },
      cast: { b: { at: [4, 1] } },
    },
  },
  {
    id: "floors-extreme-all",
    type: "extremeInDirection",
    family: "floors",
    title: () => t("Il più a nord di tutti i piani"),
    owner: "a",
    params: { direction: "north", scope: "map" },
    explain: () =>
      t(
        "Con «su tutta la mappa» si confrontano tutti i piani: la riga di ciascun piano (la prima è la più a nord) e le colonne. Chi ha la stessa riga in un altro piano è pari: l'indizio è falso. Lo stesso confronto vale per «a nord di tutti i…» di un ruolo."
      ),
    world: {
      map: THREE_FLOORS,
      labels: true,
      floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] },
      cast: { b: { at: [3, 1] }, c: { at: [5, 0] } },
    },
  },
  {
    id: "floors-extreme-own",
    type: "extremeInDirection",
    family: "floors",
    title: () => t("Il più a nord del suo piano"),
    owner: "a",
    params: { direction: "north", scope: "floor" },
    explain: () => t("Con «nel suo piano» si guardano solo le persone dello stesso piano: negli altri piani nessuno conta."),
    world: {
      map: THREE_FLOORS,
      labels: true,
      floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] },
      cast: { b: { at: [3, 1] }, c: { at: [4, 0] } },
    },
  },
  {
    id: "floors-row",
    type: "inRowOrCol",
    family: "floors",
    title: () => t("Riga e colonna in ogni piano"),
    owner: "a",
    params: { axis: "row", index: 2 },
    explain: () =>
      t(
        "In un grattacielo ogni piano ha le sue righe e colonne: «riga 2» è la seconda riga di ciascun piano, «colonna 3» la terza colonna di ciascun piano. Lo stesso vale per pari e dispari."
      ),
    world: { map: THREE_FLOORS, labels: true, floors: { names: FLOOR_NAMES, sizes: [2, 2, 2] }, cast: { b: { at: [0, 0] } } },
  },
];
