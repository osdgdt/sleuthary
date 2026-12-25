// The torn notebook (model/notebook.js), with and without the forged page, taught with little maps.
import { t } from "../i18n/i18n.js";
import { HOME, NOT, beside, both, compass, inRoom, onA } from "./shared.js";

const south = (who) => compass("a", "south", who);
const west = (who) => compass("a", "west", who);

const whoseIsIt = {
  title: () => t("Pagine senza nome"),
  text: () => [
    t("Gli indizi sono pagine strappate da un taccuino. Ogni sospettato ne ha scritta una sola, che parla di lui, ma non c'è scritto chi."),
    t("Quindi hai due cose da scoprire: dove sono le persone, e di chi è ogni pagina."),
    t(
      "La vittima non ha scritto niente. Una pagina può dire due cose insieme, unite da «e inoltre»: valgono tutte e due per la stessa persona."
    ),
  ],
  world: { ...HOME, cast: {} },
};
const notMine = {
  title: () => t("Chi NON può averla scritta"),
  text: () => [
    t("Nessuno parla di sé in terza persona: una pagina che nomina Bruno non è di Bruno."),
    t("È il primo controllo da fare su ogni pagina. Con tre sospettati, una pagina che dice «è a sud di Bruno» è di Anna o di Carla."),
  ],
  world: { ...HOME, cast: { b: { at: [0, 1] } } },
};
const twoWays = {
  title: () => t("Dal posto alla pagina, e ritorno"),
  text: () => [
    t("Se sai dov'è una persona, controlla quali pagine sarebbero vere per lei: le altre non sono sue."),
    t("Se sai di chi è una pagina, usala come un indizio normale di quella persona."),
    t("Qui Anna è in R2 C2. «È accanto a un tavolo» può essere sua. «Si trova su una sedia» no: è di Bruno o di Carla."),
  ],
  world: { ...HOME, cast: { a: { at: [1, 1] } } },
};

export const notebook = {
  id: "notebook",
  title: () => t("Il taccuino strappato"),
  pages: [whoseIsIt, notMine, twoWays],
  example: {
    notebook: "plain",
    world: HOME,
    solution: { a: [3, 3], b: [0, 2], c: [1, 1], v: [2, 0] },
    clues: [both("a", inRoom("a", "C"), south("b")), both("b", inRoom("b", "A", NOT), west("a")), both("c", inRoom("c", "A"), south("b"))],
    steps: [
      {
        uses: [],
        about: ["page:0", "page:1", "page:2"],
        text: () =>
          t(
            "Le pagine 1 e 3 nominano Bruno: non sono sue. Ognuno ne ha scritta una, quindi Bruno ha scritto la pagina 2. Le altre due sono di Anna e di Carla, ma non sappiamo ancora in che ordine."
          ),
      },
      {
        uses: [0, 2],
        about: ["b"],
        text: () =>
          t(
            "Anna e Carla sono tutte e due a sud di Bruno, e una di loro è in Cucina, che ha solo le righe 1 e 2. Quindi Bruno è nella riga 1 e quella persona è in R2 C2, accanto al tavolo: la colonna 2 è occupata. Bruno è in {b}."
          ),
      },
      {
        uses: [1],
        about: ["b", "a"],
        text: () =>
          t(
            "La pagina 2 è di Bruno: non è in Cucina, quindi è in {b}. È anche a ovest di Anna: lei è nella colonna 4. In quella colonna Anna può essere in Studio o in Cucina solo in {a}."
          ),
      },
      {
        uses: [],
        about: ["page:0", "page:2", "c"],
        text: () => t("Anna è nello Studio: la pagina 1 è sua. La pagina 3 è di Carla, che è in Cucina, a sud di Bruno: {c}."),
      },
      { uses: ["rule"], about: ["v"], text: () => t("Alla vittima resta {v}, nello Studio, con Anna: è lei l'assassina.") },
    ],
  },
};

export const forged = {
  id: "forged",
  title: () => t("Il taccuino con la pagina falsa"),
  pages: [
    whoseIsIt,
    notMine,
    twoWays,
    {
      title: () => t("Una pagina è falsa"),
      text: () => [
        t("L'assassino ha riscritto la sua pagina: quello che c'è scritto è TUTTO FALSO. Le altre pagine dicono il vero."),
        t(
          'Se la pagina falsa dice due cose, sono false tutte e due. «Si trova nella stanza "Cucina", e inoltre è accanto a un tavolo» vuol dire: non è in Cucina, e non è accanto a un tavolo.'
        ),
        t("Se l'avesse scritta Anna, per lei andrebbero bene solo le caselle verdi."),
      ],
      world: { ...HOME, cast: {} },
      clue: both("a", inRoom("a", "A"), beside("a", "table")),
      lie: true,
    },
    {
      title: () => t("Pagina falsa e assassino: la stessa persona"),
      text: () => [
        t("L'assassino è l'unica persona nella stanza della vittima, e la pagina falsa è la sua."),
        t(
          "Vale nei due sensi: se scopri chi è con la vittima, sai di chi è la pagina falsa. Se scopri di chi è la pagina falsa, sai chi è con la vittima."
        ),
        t("Per trovarla, cerca una pagina che non può essere vera per nessuno, o che contraddice le altre."),
      ],
      world: { ...HOME, cast: { b: { at: [3, 0] }, v: { at: [2, 1], victim: true } } },
    },
  ],
  example: {
    notebook: "forged",
    world: HOME,
    solution: { a: [0, 2], b: [1, 1], c: [3, 3], v: [2, 0] },
    clues: [
      both("a", inRoom("a", "C", NOT), west("c")),
      both("b", inRoom("b", "A"), south("a")),
      both("c", inRoom("c", "A"), onA("c", "chair")),
    ],
    steps: [
      {
        uses: [],
        about: ["page:0", "page:1", "page:2"],
        text: () =>
          t(
            "La pagina 1 nomina Carla: è di Anna o di Bruno. La pagina 2 nomina Anna: è di Bruno o di Carla. La pagina 3 può essere di chiunque."
          ),
      },
      {
        uses: ["rule", 2],
        lies: [2],
        about: [],
        text: () =>
          t(
            "La pagina 3 dice «in Cucina» e «su una sedia», ma l'unica sedia è nello Studio: non può essere vera per nessuno. È quella falsa. Chi l'ha scritta è l'assassino, NON è in Cucina e NON è sulla sedia. Le pagine 1 e 2 sono vere."
          ),
      },
      {
        uses: [1],
        about: ["a"],
        text: () =>
          t(
            "Pagina 2, vera: chi l'ha scritta è in Cucina, a sud di Anna. La Cucina ha due righe, quindi lui è nella riga 2, in R2 C2 (in R2 C1 c'è il tavolo), e Anna è nella riga 1. In R1 C4 c'è la pianta. In R1 C1 non va: gli altri due finirebbero in R3 C4 e R4 C3, stanze diverse, e la vittima sarebbe sola. Anna è in {a}."
          ),
      },
      {
        uses: [0],
        about: ["page:0", "page:1", "page:2"],
        text: () =>
          t(
            "Pagina 1, vera: chi l'ha scritta non è nello Studio. Di Bruno non può essere: la pagina 2 sarebbe di Carla, in R2 C2, e a ovest di lei c'è solo lo Studio. È di Anna. Allora la pagina 2 è di Bruno e la 3, falsa, è di Carla."
          ),
      },
      {
        uses: [],
        about: ["b", "c"],
        text: () =>
          t(
            "Bruno è in {b}. Anna è a ovest di Carla, quindi Carla è nella colonna 4. Con la vittima dev'esserci lei, l'assassina: nella riga 3 la vittima finirebbe in R4 C1, da sola. Carla è in {c}."
          ),
      },
      {
        uses: [],
        about: ["v"],
        text: () => t("Alla vittima resta {v}, nello Studio, con Carla. La pagina falsa era la sua: tutto torna."),
      },
    ],
  },
};

export default notebook;
