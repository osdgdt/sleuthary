// What is the same on every page: the buttons at the top.   (a topic: see index.js)
import { w } from "../words.js";

export const commonTopics = () => {
  const group = w("In alto, in ogni pagina", "At the top of every page");
  return [
    {
      group,
      title: w("Torna all'inizio", "Back to the start"),
      text: w(
        "Il nome Sleuthary, in alto a sinistra, porta alla pagina iniziale. La partita in corso è già salvata: la ritrovi com'era.",
        "The name Sleuthary, top left, takes you to the home page. The game you are playing is already saved: you find it as you left it."
      ),
      target: ".topbar .brand",
    },
    {
      group,
      title: w("Lingua", "Language"),
      text: w(
        "Passa dall'italiano all'inglese e viceversa. Cambiano anche gli indizi; i nomi e le storie scritti da un autore restano come li ha scritti.",
        "Switches between Italian and English. The clues change too; the names and stories written by an author stay as they are."
      ),
      target: "[data-lang-toggle]",
      covers: ["lang"],
    },
    {
      group,
      title: w("Chiaro, scuro, contrasto alto", "Light, dark, high contrast"),
      text: w(
        "Ogni tocco passa al tema dopo: chiaro, scuro, e uno a contrasto alto per leggere meglio.",
        "Each tap goes to the next theme: light, dark, and a high contrast one that is easier to read."
      ),
      target: "[data-theme-toggle]",
      covers: ["theme"],
    },
    {
      group,
      title: w("Questa finestra", "This window"),
      text: w(
        "Il «?» spiega la pagina in cui sei. Nella stessa finestra ci sono i tuoi appunti sul caso e le osservazioni sul sito. Da tastiera: il tasto ?.",
        "The “?” explains the page you are on. The same window has your notes on the case and your remarks about the site. On the keyboard: the ? key."
      ),
      target: "[data-help-open]",
      covers: ["help", "key:?"],
      tour: true,
    },
  ];
};
