// The hidden idol (model/idol.js), taught with little maps.
import { t } from "../i18n/i18n.js";
import { HOME, beside, compass, inRoom, onA } from "./shared.js";

const bare = { ...HOME, objects: [] };

export default {
  id: "idol",
  title: () => t("Follia"),
  pages: [
    {
      title: () => t("C'è un Idolo nascosto"),
      text: () => [
        t("In una casella dove non sta nessuno c'è un Idolo. Sulla mappa non si vede: dov'è, lo scopri tu."),
        t("Chi è nella sua riga o nella sua colonna lo vede e impazzisce. Le stanze e i muri non contano."),
        t("Qui l'Idolo è in R2 C3. Anna è nella sua riga e Bruno nella sua colonna: sono folli. Carla e la vittima no."),
      ],
      world: { ...bare, cast: { a: { at: [1, 0] }, b: { at: [3, 2] }, c: { at: [0, 1] }, v: { at: [2, 3], victim: true } } },
      show: { idol: [1, 2], mad: ["a", "b"] },
    },
    {
      title: () => t("Chi è folle dice solo il falso"),
      text: () => [
        t("Se una persona è folle, TUTTI i suoi indizi sono falsi. Se è sana, sono tutti veri. Non esistono vie di mezzo."),
        t("Se Anna è folle, questo indizio va letto al contrario: NON è accanto a un tavolo. Le caselle giuste diventano tutte le altre."),
      ],
      world: { ...HOME, cast: {} },
      clue: beside("a", "table"),
      lie: true,
    },
    {
      title: () => t("Al massimo due folli fra chi parla"),
      text: () => [
        t(
          "In una riga sta una sola persona, e in una colonna pure. Quindi l'Idolo lo vedono al massimo in due: uno nella riga, uno nella colonna."
        ),
        t("Se ne hai già trovati due, tutti gli altri sono sani: i loro indizi sono veri."),
        t("Attenzione: può vederlo anche la vittima, che non ha indizi. In quel caso fra gli altri c'è al massimo un folle."),
      ],
      world: { ...bare, cast: { a: { at: [0, 0] }, b: { at: [2, 1] }, v: { at: [3, 2], victim: true } } },
      show: { idol: [2, 2], mad: ["b", "v"] },
    },
    {
      title: () => t("Come si riconosce un folle"),
      text: () => [
        t("Cerca una persona con due indizi che non possono essere veri insieme."),
        t(
          'Per esempio «si trova su una sedia» e «si trova nella stanza "Cucina"»: l\'unica sedia è nello Studio. Impossibile, quindi chi lo dice è folle e le due frasi sono false tutte e due.'
        ),
        t("Anche un indizio solo può bastare, se contraddice quello che sai già."),
      ],
      world: { ...HOME, cast: {} },
      show: { cells: [{ at: [[3, 1]], as: "target" }] },
    },
  ],
  example: {
    idol: true,
    world: HOME,
    solution: { a: [1, 1], b: [2, 0], c: [0, 2], v: [3, 3] },
    idolAt: [0, 0],
    clues: [
      beside("a", "table"),
      compass("a", "south", "c"),
      inRoom("b", "B"),
      { of: "b", type: "inCorner", params: {} },
      onA("c", "chair"),
      inRoom("c", "A"),
    ],
    steps: [
      {
        uses: [2, 3],
        lies: [2, 3],
        about: ["b"],
        text: () =>
          t(
            "Bruno dice di essere in Salotto e in un angolo. L'unico angolo del Salotto è R1 C4, e c'è la pianta. Impossibile: Bruno è folle, e le due frasi sono false. Quindi NON è in Salotto e NON è in un angolo."
          ),
      },
      {
        uses: [4, 5],
        lies: [4, 5],
        about: ["c"],
        text: () =>
          t(
            "Carla dice di essere su una sedia e in Cucina, ma la sedia è nello Studio. Folle anche lei: NON è sulla sedia e NON è in Cucina."
          ),
      },
      {
        uses: [0],
        about: ["a"],
        text: () =>
          t(
            "I folli sono al massimo due, e li abbiamo trovati: Anna è sana e dice il vero. È accanto al tavolo, e «accanto» vale solo nella stessa stanza: può essere in {a}."
          ),
      },
      {
        uses: [1],
        about: ["a", "c"],
        text: () =>
          t(
            "Anna è a sud di Carla: non può essere nella prima riga, quindi è in {a}. Carla è più in alto, cioè nella riga 1; non in Cucina, e in R1 C4 c'è la pianta: è in {c}."
          ),
      },
      {
        uses: [],
        about: ["b"],
        text: () => t("Per Bruno restano le righe 3 e 4 e le colonne 1 e 4. Non in Salotto e non in un angolo: {b}."),
      },
      {
        uses: [],
        about: ["idol"],
        text: () =>
          t(
            "L'Idolo deve essere visto da Bruno (riga 3, colonna 1) e da Carla (riga 1, colonna 3), ma non da Anna. Riga di uno e colonna dell'altra: R1 C1 oppure R3 C3, dove c'è la lampada. È in {idol}."
          ),
      },
      {
        uses: ["rule"],
        about: ["v"],
        text: () => t("Alla vittima resta {v}, nello Studio. Con lei c'è solo Bruno: è lui l'assassino."),
      },
    ],
  },
};
