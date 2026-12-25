// The rules of every case, for the guided prologue of a campaign (lessonView.js openGuide): the case itself follows.
import { t } from "../i18n/i18n.js";
import { HOME, beside, compass, inRoom, onA } from "./shared.js";

const furnished = {
  ...HOME,
  objects: [
    { type: "table", at: [0, 0] },
    { type: "plant", at: [1, 3] },
    { type: "shelf", at: [3, 2] },
    { type: "carpet", at: [1, 1] },
    { type: "chair", at: [2, 3] },
    { type: "bed", at: [3, 0] },
  ],
};

export default {
  id: "basics",
  title: () => t("Le regole di Murdoku"),
  pages: [
    {
      title: () => t("Che cosa devi fare"),
      text: () => [
        t("È successo un delitto. Hai la pianta del luogo, alcuni sospettati e una vittima, disegnata in grigio con gli occhi a croce."),
        t("Ognuno era in una casella precisa. Usa gli indizi per rimettere tutti al loro posto: non serve mai tirare a indovinare."),
        t("Righe e colonne hanno un numero: R2 C3 è la casella della riga 2 e della colonna 3. I muri dividono le stanze."),
      ],
      world: { ...HOME, cast: {} },
    },
    {
      title: () => t("Una persona per riga, una per colonna"),
      text: () => [
        t(
          "È la regola più importante. Se Anna è in R2 C2, nessun altro può stare nella riga 2 o nella colonna 2: le caselle con la croce."
        ),
        t("I muri non contano: la riga e la colonna attraversano tutta la mappa."),
        t("Ogni volta che piazzi una persona, il gioco mette queste croci da solo."),
      ],
      world: { ...HOME, objects: [], cast: { a: { at: [1, 1] } } },
      show: {
        cells: [
          {
            at: [
              [1, 0],
              [1, 2],
              [1, 3],
              [0, 1],
              [2, 1],
              [3, 1],
            ],
            as: "no",
          },
        ],
      },
    },
    {
      title: () => t("Dove si può stare"),
      text: () => [
        t("Tavoli, piante, scaffali, lampade e simili occupano la casella: lì non può stare nessuno."),
        t("Su sedie, letti e tappeti invece si può stare: nella mappa qui sotto sono le caselle verdi."),
      ],
      world: { ...furnished, cast: {} },
      show: {
        cells: [
          {
            at: [
              [1, 1],
              [2, 3],
              [3, 0],
            ],
            as: "ok",
          },
          {
            at: [
              [0, 0],
              [1, 3],
              [3, 2],
            ],
            as: "no",
          },
        ],
      },
    },
    {
      title: () => t("Gli indizi"),
      text: () => [
        t("Ogni sospettato ha i suoi indizi, e sono tutti veri. Questo è di Anna: le caselle verdi sono quelle dove l'indizio è vero."),
        t("Un indizio da solo spesso lascia più possibilità: segnale con le note e passa a un altro."),
      ],
      world: { ...furnished, cast: {} },
      clue: inRoom("a", "C"),
    },
    {
      title: () => t("«Si trova su»"),
      text: () => [t("Vuol dire sulla stessa casella dell'oggetto. Se di sedie ce n'è una sola, hai già trovato la persona.")],
      world: { ...furnished, cast: {} },
      clue: onA("a", "chair"),
    },
    {
      title: () => t("«È accanto a»"),
      text: () => [
        t("Vuol dire sopra, sotto, a destra o a sinistra, nella stessa stanza. Mai in diagonale, e mai dall'altra parte di un muro."),
        t("R4 C2 e R4 C4 sono ai lati dello scaffale, nella stessa stanza: vanno bene. R3 C3 è proprio sopra, ma è in Salotto: non vale."),
      ],
      world: { ...furnished, cast: {} },
      clue: beside("a", "shelf"),
    },
    {
      title: () => t("Nord, sud, est, ovest"),
      text: () => [
        t("«A nord di Bruno» vuol dire in una riga più in alto della sua, in qualunque colonna e a qualunque distanza. Il nord è in alto."),
        t("Le caselle grigie sono nella riga e nella colonna di Bruno: lì non può stare comunque."),
      ],
      world: { ...HOME, objects: [], cast: { b: { at: [2, 1] } } },
      clue: compass("a", "north", "b"),
    },
    {
      title: () => t("La vittima e l'assassino"),
      text: () => [
        t("La vittima non ha indizi. Il suo posto si trova alla fine, con la riga e la colonna rimaste libere."),
        t("Nella stanza della vittima c'è sempre una sola altra persona: è l'assassino."),
        t("Qui la vittima è nello Studio con Carla: l'assassina è Carla."),
      ],
      world: { ...HOME, cast: { a: { at: [0, 2] }, b: { at: [1, 1] }, c: { at: [3, 3] }, v: { at: [2, 0], victim: true } } },
    },
    {
      title: () => t("Come si gioca sulla mappa"),
      text: () => [
        t("Scegli una persona, poi tocca una casella: metti una nota, cioè «potrebbe essere qui». Toccala di nuovo per toglierla."),
        t(
          "Quando sei sicuro, tieni premuto sulla casella: la persona viene piazzata, e le croci sulla sua riga e colonna arrivano da sole."
        ),
        t("Se ti blocchi c'è il pulsante del suggerimento. E questa guida si riapre quando vuoi, con il pulsante sopra gli indizi."),
        t("Adesso risolviamo insieme questo caso, un passo alla volta."),
      ],
      world: {
        ...HOME,
        objects: [],
        cast: { a: {}, b: {}, c: { at: [0, 0] } },
      },
      show: {
        notes: {
          a: [
            [1, 1],
            [2, 1],
          ],
          b: [
            [2, 1],
            [2, 2],
            [3, 3],
          ],
        },
        crosses: [
          [0, 1],
          [0, 2],
          [0, 3],
          [1, 0],
          [2, 0],
          [3, 0],
        ],
      },
    },
  ],
};
