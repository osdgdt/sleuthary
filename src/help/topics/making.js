// The pages where one makes cases, and the administrators' ones.   (a topic: see index.js)
import { w } from "../words.js";

export const editorTopics = () => {
  const order = w("Da dove si comincia", "Where to start");
  const map = w("Costruire", "Building");
  const check = w("Controllare", "Checking");
  const share = w("Salvare e condividere", "Saving and sharing");
  return [
    {
      group: order,
      title: w("Un caso in cinque passi", "A case in five steps"),
      text: w(
        "Disegna la mappa, aggiungi le persone, metti ognuna al suo posto nella scheda «Soluzione», scrivi gli indizi, e controlla che la soluzione sia una sola.",
        "Draw the map, add the people, put each in their place in the “Solution” tab, write the clues, and check that there is only one solution."
      ),
      target: ".editor-toolstrip .tab-group",
      tour: true,
    },
    {
      group: order,
      title: w("Titolo, autore, difficoltà, tempo verbale", "Title, author, difficulty, tense"),
      text: w(
        "La difficoltà la scegli tu: l'editor ti dice però quella che ha misurato. Il tempo verbale decide se gli indizi dicono «era» oppure «è».",
        "You choose the difficulty, but the editor tells you the one it measured. The tense decides whether the clues say “was” or “is”."
      ),
      target: ".title-fields",
    },
    {
      group: map,
      title: w("Scheda Mappa", "Map tab"),
      text: w(
        "Scegli quante righe e colonne, crea le stanze e dipingile, poi metti gli oggetti. Clicca o trascina sulla mappa. Qui ci sono anche piani, vagoni, mare e sigilli.",
        "Choose how many rows and columns, create the rooms and paint them, then put the objects. Click or drag on the map. Floors, train cars, sea and seals are here too."
      ),
      target: ["#tab-map"],
      covers: ["tab-map"],
      tour: true,
    },
    {
      group: map,
      title: w("Le persone", "The people"),
      text: w(
        "Nome, genere, colore, aspetto e una nota facoltativa. Una sola è la vittima. Si possono dare anche dei ruoli nascosti.",
        "Name, gender, colour, look and an optional note. Only one is the victim. You can also give hidden roles."
      ),
      target: "#right-panel-top",
      tour: true,
    },
    {
      group: map,
      title: w("Gli indizi", "The clues"),
      text: w(
        "«Aggiungi indizio» ti guida nella scelta e dice subito se è vero nella tua soluzione. Puoi anche farti suggerire degli indizi, o far comporre tutto il gruppo del livello che vuoi.",
        "“Add clue” guides you through the choice and tells you at once whether it is true in your solution. You can also ask for suggestions, or have a whole set made at the level you want."
      ),
      target: "#clue-panel",
      tour: true,
    },
    {
      group: map,
      title: w("Scheda Soluzione", "Solution tab"),
      text: w(
        "Scegli una persona e clicca la sua casella: è il posto vero, quello che il giocatore deve trovare.",
        "Pick a person and click their cell: it is their true place, the one the player has to find."
      ),
      target: "#tab-solution",
      covers: ["tab-solution"],
      tour: true,
    },
    {
      group: map,
      title: w("Scheda Suggerimenti", "Hints tab"),
      text: w(
        "Facoltativa. Se scrivi dei suggerimenti tuoi, il giocatore vede quelli al posto di quelli automatici.",
        "Optional. If you write hints of your own, the player sees those instead of the automatic ones."
      ),
      target: "#tab-hints",
      covers: ["tab-hints"],
    },
    {
      group: map,
      title: w("Scheda Percorso", "Path tab"),
      text: w(
        "Facoltativa. I passi con cui si risolve il caso, controllati uno per uno. Puoi scriverli tu o farli scrivere al solver.",
        "Optional. The steps that solve the case, checked one by one. You can write them or have the solver write them."
      ),
      target: "#tab-path",
      covers: ["tab-path"],
    },
    {
      group: map,
      title: w("Dossier del caso", "Case file"),
      text: w(
        "L'introduzione che il giocatore legge all'inizio e la nota che vede alla fine.",
        "The introduction the player reads at the start and the note they see at the end."
      ),
      target: ".dossier-panel",
    },
    {
      group: map,
      title: w("Annulla e Ripeti", "Undo and Redo"),
      text: w("Tornano indietro o avanti di una modifica.", "They go back or forward one change."),
      target: "#editor-undo-btn",
      covers: ["editor-undo-btn", "editor-redo-btn"],
    },
    {
      group: check,
      title: w("Valida soluzione", "Validate solution"),
      text: w(
        "Controlla che i posti che hai scelto rispettino le regole e tutti gli indizi.",
        "Checks that the places you chose follow the rules and every clue."
      ),
      target: "#validate-btn",
      covers: ["validate-btn"],
      tour: true,
    },
    {
      group: check,
      title: w("Verifica unicità", "Check uniqueness"),
      text: w(
        "Dice se la soluzione è una sola. Se ce ne sono di più servono altri indizi; se non ce n'è nessuna, due indizi si contraddicono.",
        "Tells whether there is only one solution. If there are more, you need more clues; if there is none, two clues contradict each other."
      ),
      target: "#unique-btn",
      covers: ["unique-btn"],
      tour: true,
    },
    {
      group: check,
      title: w("Indizi superflui", "Needless clues"),
      text: w(
        "Trova gli indizi che puoi togliere lasciando la soluzione unica.",
        "Finds the clues you can remove while the solution stays unique."
      ),
      target: "#redundant-btn",
      covers: ["redundant-btn"],
    },
    {
      group: check,
      title: w("Calcola soluzione", "Work out the solution"),
      text: w(
        "Se gli indizi bastano, trova la soluzione e la scrive nella sua scheda.",
        "If the clues are enough, it finds the solution and writes it in its tab."
      ),
      target: "#calc-solution-btn",
      covers: ["calc-solution-btn"],
    },
    {
      group: check,
      title: w("La difficoltà misurata", "The measured difficulty"),
      text: w(
        "Mentre lavori, qui vedi quanto è difficile il caso e quale ragionamento chiede.",
        "As you work, here you see how hard the case is and which reasoning it takes."
      ),
      target: "#difficulty-preview",
      tour: true,
    },
    {
      group: share,
      title: w("Salva", "Save"),
      text: w(
        "Salva su questo dispositivo: ritrovi il caso nella pagina iniziale.",
        "Saves on this device: you find the case on the home page."
      ),
      target: "#save-btn",
      covers: ["save-btn"],
      tour: true,
    },
    {
      group: share,
      title: w("Condividi, Pubblica, Esporta", "Share, Publish, Export"),
      text: w(
        "«Condividi» copia un link con dentro tutto il caso: chi lo apre gioca subito. «Pubblica» lo mette fra i casi di tutti e gli dà un codice. «Esporta» lo salva in un file, e «Importa» lo rilegge.",
        "“Share” copies a link with the whole case inside: whoever opens it can play at once. “Publish” puts it among everybody's cases and gives it a code. “Export” saves it to a file, and “Import” reads it back."
      ),
      target: "#share-btn",
      covers: ["share-btn", "publish-btn", "export-btn", "import-input"],
      tour: true,
    },
    {
      group: share,
      title: w("Gioca, Stampa, Duplica, Elimina", "Play, Print, Duplicate, Delete"),
      text: w(
        "«Gioca» apre il caso come lo vedrà un giocatore. «Stampa» prepara un foglio A4. «Duplica» ne fa una copia da cambiare. «Elimina» lo toglie da questo dispositivo.",
        "“Play” opens the case as a player will see it. “Print” makes an A4 sheet. “Duplicate” makes a copy to change. “Delete” removes it from this device."
      ),
      target: "#play-btn",
      covers: ["play-btn", "print-btn", "duplicate-btn", "delete-btn"],
    },
  ];
};

export const stepsTopics = () => {
  const group = w("Copiare i passi del libro", "Copying the steps of the book");
  return [
    {
      group,
      title: w("A che cosa serve", "What it is for"),
      text: w(
        "Copi, un passo alla volta, come il libro risolve il caso. In gioco diventa la «Soluzione del libro», e insegna a ragionare come un libro.",
        "You copy, one step at a time, how the book solves the case. In the game it becomes the “Book's solution”, and it teaches how a book reasons."
      ),
      target: "#steps-layout",
      tour: true,
    },
    {
      group,
      title: w("1. Di chi parla", "1. Who it is about"),
      text: w(
        "Scegli la persona di cui parla il passo. Coi numeri da 1 a 9 fai prima.",
        "Pick the person the step is about. The keys 1 to 9 are quicker."
      ),
      target: ".steps-people",
      tour: true,
    },
    {
      group,
      title: w("2. Che cosa dice", "2. What it says"),
      text: w(
        "È qui: sta in quella casella. Solo qui: può stare solo lì. Non è qui: quelle sono escluse. Nessuno qui: lì non c'è nessuno. «Altro fatto» è per le cose dette a parole.",
        "Is here: they are in that cell. Only here: they can only be there. Not here: those are ruled out. Nobody here: nobody is there. “Another fact” is for things said in words."
      ),
      target: ".steps-modes",
      tour: true,
    },
    {
      group,
      title: w("3. Dove", "3. Where"),
      text: w(
        "Tocca le caselle sulla mappa, o una riga, una colonna o una stanza intera, poi «✓ Aggiungi».",
        "Tap the cells on the map, or a whole row, column or room, then “✓ Add”."
      ),
      target: ["#board", ".steps-rooms"],
      tour: true,
    },
    {
      group,
      title: w("4. Con quale indizio", "4. With which clue"),
      text: w(
        "Se il libro lo nomina, tocca l'indizio. Se non lo dice, lascia stare.",
        "If the book names it, tap the clue. If it does not say, leave it."
      ),
      target: [".steps-clues", "#steps-layout"],
    },
    {
      group,
      title: w("5. Fine del passo", "5. End of the step"),
      text: w(
        "Chiude il passo e ne comincia uno nuovo. La frase puoi lasciarla vuota: la scrive il sito. Accanto a ogni fatto vedi se torna con gli indizi.",
        "Closes the step and starts a new one. You can leave the sentence empty: the site writes it. Beside each fact you see whether it follows from the clues."
      ),
      target: ["[data-key=close]", ".steps-close-here", "#steps-layout"],
      tour: true,
    },
    {
      group,
      title: w("Salvare e andare avanti", "Saving and moving on"),
      text: w(
        "I passi si salvano su questo dispositivo e, con una chiave, nel repository privato su GitHub. «Prossimo da scrivere» porta al caso dopo, prima quelli con la ⭐.",
        "The steps are saved on this device and, with a key, in the private repository on GitHub. “Next to write” takes you to the next case, those with a ⭐ first."
      ),
      target: ".steps-bar",
      tour: true,
    },
    {
      group,
      title: w("La foto della pagina", "The photo of the page"),
      text: w(
        "Puoi aprire la foto del libro accanto alla mappa, girarla e ingrandirla. Non si salva e non parte da qui.",
        "You can open the photo of the book beside the map, turn it and enlarge it. It is not saved and does not leave this page."
      ),
      target: "[data-key=photo]",
    },
  ];
};

export const campaignEditorTopics = () => {
  const group = w("Le campagne", "Campaigns");
  return [
    {
      group,
      title: w("Solo per chi gestisce il sito", "Only for those who run the site"),
      text: w("Bisogna entrare con un account amministratore.", "You have to sign in with an administrator account."),
      target: ["#gate:not(.hidden)", "#auth-bar"],
      tour: true,
    },
    {
      group,
      title: w("Le tue campagne", "Your campaigns"),
      text: w("Crea una campagna nuova, oppure aprine una per cambiarla.", "Create a new campaign, or open one to change it."),
      target: "#campaign-list",
      covers: ["new-campaign-btn"],
      tour: true,
    },
    {
      group,
      title: w("Importare un pacchetto", "Importing a pack"),
      text: w(
        "Carica una campagna intera da un file. L'email è facoltativa: se la scrivi, quella persona può aprirla. La campagna resta privata e ti dà il link da mandare.",
        "Loads a whole campaign from a file. The email is optional: if you write one, that person can open it. The campaign stays private and gives you the link to send."
      ),
      target: "#pack-file",
      covers: ["pack-file", "pack-email", "pack-import-btn"],
      tour: true,
    },
    {
      group,
      title: w("Dentro una campagna", "Inside a campaign"),
      text: w(
        "Titolo, descrizione, casi in ordine, storia di ogni caso, invitati e finale. Le modifiche si salvano da sole.",
        "Title, description, cases in order, the story of each case, guests and finale. Changes are saved by themselves."
      ),
      target: "#detail-view:not(.hidden)",
      covers: ["add-case-btn", "add-case-url"],
      tour: true,
    },
  ];
};

export const moderationTopics = () => [
  {
    group: w("Moderazione", "Moderation"),
    title: w("Le segnalazioni", "The reports"),
    text: w(
      "Solo per gli amministratori. Per ogni caso segnalato puoi leggere i motivi, nasconderlo, ripristinarlo, eliminarlo o respingere le segnalazioni.",
      "Administrators only. For each reported case you can read why, hide it, restore it, delete it or dismiss the reports."
    ),
    target: "#moderation-app",
    tour: true,
  },
];
