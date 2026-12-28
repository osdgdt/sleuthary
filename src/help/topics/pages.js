// The pages where one chooses what to play.   (a topic: see index.js)
import { w } from "../words.js";

export const homeTopics = () => {
  const group = w("Che cosa puoi fare", "What you can do");
  const card = (href) => `main a[href^="${href}"]`;
  return [
    {
      group,
      title: w("Se è la prima volta", "If it is your first time"),
      text: w(
        "«Come si gioca» ti insegna le regole in cinque minuti, risolvendo insieme un caso piccolo.",
        "“How to play” teaches you the rules in five minutes, by solving a little case together."
      ),
      target: card("tutorial.html"),
      tour: true,
    },
    {
      group,
      title: w("Riprendi", "Carry on"),
      text: w(
        "Se hai lasciato un caso a metà, qui c'è la strada più breve per tornarci.",
        "If you left a case halfway, this is the quickest way back to it."
      ),
      target: "#resume-banner:not(.hidden)",
      tour: true,
    },
    {
      group,
      title: w("Gioca", "Play"),
      text: w("I casi che hai su questo dispositivo e le tue raccolte.", "The cases you have on this device, and your collections."),
      target: card("player.html"),
      tour: true,
    },
    {
      group,
      title: w("Sfida del giorno", "Daily challenge"),
      text: w(
        "Un caso al giorno uguale per tutti, senza suggerimenti, con la classifica. Serve entrare con Google.",
        "One case a day, the same for everybody, with no hints and a leaderboard. You need to sign in with Google."
      ),
      target: card("daily.html"),
      tour: true,
    },
    {
      group,
      title: w("Casi della community", "Community cases"),
      text: w(
        "I casi pubblicati dagli altri giocatori. Per giocarli non serve registrarsi.",
        "The cases published by other players. You do not need an account to play them."
      ),
      target: card("community.html"),
      tour: true,
    },
    {
      group,
      title: w("Modalità campagna", "Campaign mode"),
      text: w(
        "Una storia divisa in casi, dal più facile al più difficile. Serve entrare con Google, così ritrovi i progressi ovunque.",
        "A story told in cases, from the easiest to the hardest. You need to sign in with Google, so you find your progress everywhere."
      ),
      target: card("campaign.html"),
      tour: true,
    },
    {
      group,
      title: w("Nuovo puzzle", "New puzzle"),
      text: w("L'editor per inventare i tuoi casi: mappa, persone, indizi.", "The editor to invent your own cases: map, people, clues."),
      target: card("editor.html"),
      tour: true,
    },
    {
      group,
      title: w("Traguardi e glossario", "Achievements and glossary"),
      text: w(
        "I traguardi mostrano quanti casi hai risolto e in quanto tempo. Il glossario spiega ogni tipo di indizio con un esempio.",
        "Achievements show how many cases you have solved and how fast. The glossary explains every kind of clue with an example."
      ),
      target: [card("glossary.html"), card("achievements.html")],
      tour: true,
    },
    {
      group: w("I tuoi puzzle", "Your puzzles"),
      title: w("L'elenco dei casi che hai creato o salvato", "The list of the cases you made or saved"),
      text: w(
        "Da qui li giochi, li modifichi, li duplichi o li elimini. Puoi ordinarli per data, titolo o difficoltà.",
        "From here you play, edit, duplicate or delete them. You can sort them by date, title or difficulty."
      ),
      target: "#saved-list:not(.hidden)",
      covers: ["sort-select"],
    },
  ];
};

export const casesTopics = () => {
  const mine = w("I tuoi casi", "Your cases");
  const books = w("Le raccolte", "Collections");
  return [
    {
      group: mine,
      title: w("Hai un codice?", "Got a code?"),
      text: w(
        "Se qualcuno ti ha dato un codice di otto caratteri, scrivilo qui e premi «Apri». Se invece ti ha mandato un link, basta toccarlo.",
        "If someone gave you an eight-character code, type it here and press “Open”. If they sent you a link instead, just tap it."
      ),
      target: ".code-entry",
      tour: true,
    },
    {
      group: mine,
      title: w("L'elenco", "The list"),
      text: w(
        "✓ vuol dire risolto, ⏱ è il tuo tempo migliore. «Gioca» apre il caso, e se l'avevi cominciato lo ritrovi com'era. Puoi anche duplicarlo o eliminarlo.",
        "✓ means solved, ⏱ is your best time. “Play” opens the case, and if you had started it you find it as you left it. You can also duplicate or delete it."
      ),
      target: ["#puzzle-picker .saved-row", "#puzzle-picker"],
      tour: true,
    },
    {
      group: mine,
      title: w("Ordinare", "Sorting"),
      text: w("Dal più recente, per titolo o per difficoltà.", "Latest first, by title or by difficulty."),
      target: "#puzzle-picker .saved-list-header select",
    },
    {
      group: books,
      title: w("Che cos'è una raccolta", "What a collection is"),
      text: w(
        "Un gruppo di casi in un file solo, per esempio quelli di un libro. Resta su questo dispositivo. Aprila per vedere i casi in ordine e quanti ne hai risolti.",
        "A group of cases in one file, for example those of a book. It stays on this device. Open it to see its cases in order and how many you have solved."
      ),
      target: [".collection-section", ".collection-buttons"],
      tour: true,
    },
    {
      group: books,
      title: w("Importa raccolta e Raccolta privata", "Import collection and Private collection"),
      text: w(
        "«Importa raccolta» carica un file dal tuo dispositivo. «Raccolta privata» la scarica da GitHub con una chiave, e «Aggiorna» prende le novità.",
        "“Import collection” loads a file from your device. “Private collection” downloads it from GitHub with a key, and “Update” gets what is new."
      ),
      target: ".collection-section",
    },
    {
      group: books,
      title: w("Da capo", "Start over"),
      text: w(
        "«↺ Da capo» azzera un caso della raccolta: completamento, tempo e partita. «Tutti da capo» lo fa per tutti. Prima te lo chiede.",
        "“↺ Start over” resets a case of the collection: its completion, time and game. There is one for all of them too. It asks you first."
      ),
      target: ".collection-section",
    },
    {
      group: books,
      title: w("📖 Passaggi", "📖 Steps"),
      text: w(
        "Per copiare dal libro i passi con cui si risolve un caso. La stella ⭐ segna i casi dove servono di più.",
        "To copy from the book the steps that solve a case. The star ⭐ marks the cases where they are needed most."
      ),
      target: [".steps-link", ".collection-section"],
    },
  ];
};

export const campaignTopics = () => {
  const group = w("La campagna", "The campaign");
  return [
    {
      group,
      title: w("Entrare", "Signing in"),
      text: w(
        "Serve un account Google: così i progressi ti seguono su ogni dispositivo. Se una campagna è privata, devi entrare con l'indirizzo a cui è arrivato l'invito.",
        "You need a Google account: that way your progress follows you on every device. If a campaign is private, sign in with the address that was invited."
      ),
      target: ["#gate:not(.hidden)", "#auth-bar"],
      tour: true,
    },
    {
      group,
      title: w("Scegliere una campagna", "Choosing a campaign"),
      text: w(
        "Ogni campagna è una storia. Tocca «Gioca» per vedere i suoi casi.",
        "Each campaign is a story. Tap “Play” to see its cases."
      ),
      target: "#campaign-list-view:not(.hidden)",
      tour: true,
    },
    {
      group,
      title: w("I casi, in ordine", "The cases, in order"),
      text: w(
        "Si sbloccano uno dopo l'altro: risolvi il primo per aprire il secondo. Accanto vedi il tuo tempo e quanti giocatori lo hanno risolto.",
        "They unlock one after the other: solve the first to open the second. Beside each you see your time and how many players solved it."
      ),
      target: "#case-list-view:not(.hidden)",
      tour: true,
    },
    {
      group,
      title: w("Il prologo", "The prologue"),
      text: w(
        "Se la campagna ha un prologo, è un caso guidato: ti accompagna passo per passo e spiega le regole nuove.",
        "If the campaign has a prologue, it is a guided case: it walks you through step by step and explains the new rules."
      ),
      target: "#case-list-view:not(.hidden)",
    },
    {
      group,
      title: w("Il finale", "The finale"),
      text: w(
        "Si apre quando hai risolto tutti i casi. A volte ti chiede di scegliere come finisce la storia.",
        "It opens once you have solved every case. Sometimes it asks you to choose how the story ends."
      ),
      target: ["#finale-view:not(.hidden)", "#case-list-view:not(.hidden) .saved-row:last-child"],
      tour: true,
    },
  ];
};

export const dailyTopics = () => {
  const group = w("La sfida del giorno", "The daily challenge");
  return [
    {
      group,
      title: w("Un caso al giorno", "One case a day"),
      text: w(
        "È lo stesso per tutti e cambia ogni giorno. Non ci sono suggerimenti e vale una partita sola: torna domani per la prossima.",
        "It is the same for everybody and changes every day. There are no hints and only one game counts: come back tomorrow for the next."
      ),
      target: ["#daily-intro:not(.hidden)", "#gate:not(.hidden)"],
      tour: true,
    },
    {
      group,
      title: w("Il nickname", "Your nickname"),
      text: w(
        "È il nome che gli altri vedono in classifica. La tua email non si vede mai. Puoi cambiarlo o cancellarlo dalla pagina Privacy.",
        "It is the name others see on the leaderboard. Your email is never shown. You can change or delete it from the Privacy page."
      ),
      target: "#nickname-panel:not(.hidden)",
      tour: true,
    },
    {
      group,
      title: w("Classifica", "Leaderboard"),
      text: w(
        "Vince chi ci mette meno; a parità di tempo, chi ha sbagliato meno verifiche. Conta solo il tempo con la pagina aperta davanti. Puoi vedere anche quella di ieri.",
        "The fastest wins; with the same time, whoever made fewer wrong checks. Only the time with the page open in front of you counts. You can see yesterday's too."
      ),
      target: "#leaderboard:not(.hidden)",
      tour: true,
    },
  ];
};

export const communityTopics = () => {
  const find = w("Trovare un caso", "Finding a case");
  const each = w("Ogni caso", "Each case");
  return [
    {
      group: find,
      title: w("Giocare senza registrarsi", "Playing without an account"),
      text: w(
        "Per giocare basta «Gioca». Entrare con Google serve per mettere «Mi piace», seguire un autore o pubblicare i tuoi casi.",
        "To play, just press “Play”. Signing in with Google is for liking, following an author or publishing your own cases."
      ),
      target: ".community-intro",
      tour: true,
    },
    {
      group: find,
      title: w("Quali casi vedere", "Which cases to see"),
      text: w("Tutti, solo quelli degli autori che segui, oppure i tuoi.", "All of them, only those of the authors you follow, or yours."),
      target: ".community-tabs",
      tour: true,
    },
    {
      group: find,
      title: w("Cercare e filtrare", "Searching and filtering"),
      text: w(
        "Cerca per titolo o autore, e filtra per difficoltà, dimensione, lingua e tag. «Azzera i filtri» torna a mostrare tutto.",
        "Search by title or author, and filter by difficulty, size, language and tag. There is a button to clear the filters and see everything again."
      ),
      target: ".community-filters",
      tour: true,
    },
    {
      group: each,
      title: w("La scheda", "The card"),
      text: w(
        "Mostra la mappa, quante persone e indizi ci sono, quanti l'hanno provato e risolto. Il codice serve per passarlo a qualcuno.",
        "It shows the map, how many people and clues there are, how many tried it and solved it. The code is for passing it on to someone."
      ),
      target: ".case-card",
      tour: true,
    },
    {
      group: each,
      title: w("Rielaborare", "Remixing"),
      text: w(
        "Con «Remix consentito» puoi aprire il caso nell'editor e farne una tua versione. Con «Solo da giocare», no.",
        "With “Remix allowed” you can open the case in the editor and make your own version. With “Play only” you cannot."
      ),
      target: ".case-badges",
    },
    {
      group: each,
      title: w("Segnalare", "Reporting"),
      text: w(
        "Se un caso ha qualcosa che non va, «Segnala» avvisa chi gestisce il sito.",
        "If something is wrong with a case, “Report” tells those who run the site."
      ),
      target: ".case-actions",
    },
  ];
};

export const achievementsTopics = () => {
  const group = w("I traguardi", "Achievements");
  return [
    {
      group,
      title: w("I tuoi numeri", "Your numbers"),
      text: w(
        "Casi risolti, tempo migliore, giorni di fila in cui hai giocato.",
        "Cases solved, best time, days in a row you have played."
      ),
      target: "#achievements-root",
      tour: true,
    },
    {
      group,
      title: w("I traguardi e lo storico", "The achievements and your history"),
      text: w(
        "Quelli sbiaditi sono ancora da sbloccare. Lo storico, coi tempi e gli aiuti usati, resta solo su questo dispositivo.",
        "The faded ones are still to be unlocked. Your history, with times and hints used, stays on this device only."
      ),
      target: "#achievements-root",
    },
    {
      group,
      title: w("Ritrovarli altrove", "Finding them elsewhere"),
      text: w(
        "Entrando con Google i traguardi si salvano anche online.",
        "If you sign in with Google your achievements are saved online too."
      ),
      target: "#auth-bar",
      tour: true,
    },
  ];
};

export const glossaryTopics = () => {
  const group = w("Il glossario", "The glossary");
  return [
    {
      group,
      title: w("Ogni tipo di indizio", "Every kind of clue"),
      text: w(
        "Ogni voce ha una spiegazione e una piccola mappa. Le caselle verdi sono quelle dove la persona può stare perché l'indizio sia vero.",
        "Each entry has an explanation and a little map. The green cells are where the person can be for the clue to be true."
      ),
      target: "#glossary-root",
      tour: true,
    },
    {
      group,
      title: w("Cercare", "Searching"),
      text: w("Scrivi una parola dell'indizio, per esempio «accanto» o «riga».", "Type a word of the clue, for example “beside” or “row”."),
      target: "#glossary-root input",
      tour: true,
    },
    {
      group,
      title: w("Ruoli e ragionamenti", "Roles and reasonings"),
      text: w(
        "Più in basso trovi i ruoli nascosti e i ragionamenti usati per risolvere, dal più facile al più difficile.",
        "Further down are the hidden roles and the reasonings used to solve cases, from the easiest to the hardest."
      ),
      target: "#glossary-root nav, #glossary-root",
    },
  ];
};

export const tutorialTopics = () => [
  {
    group: w("Come si gioca", "How to play"),
    title: w("Le regole in cinque minuti", "The rules in five minutes"),
    text: w(
      "Leggi dall'alto verso il basso: prima le regole, poi un caso piccolo risolto un passo alla volta, e alla fine qualche trucco.",
      "Read from top to bottom: first the rules, then a little case solved one step at a time, and some tricks at the end."
    ),
    target: "#tutorial-root",
    tour: true,
  },
];

export const privacyTopics = () => {
  const group = w("I tuoi dati", "Your data");
  return [
    {
      group,
      title: w("Che cosa resta dove", "What stays where"),
      text: w(
        "La pagina dice che cosa si salva sul tuo dispositivo e che cosa online quando entri con Google.",
        "The page says what is kept on your device and what is kept online when you sign in with Google."
      ),
      target: "main",
      tour: true,
    },
    {
      group,
      title: w("Cancellare i dati di questo dispositivo", "Deleting the data on this device"),
      text: w(
        "Toglie casi, partite, tempi, opzioni e anche gli appunti. Non si può annullare.",
        "Removes cases, games, times, options and your notes too. It cannot be undone."
      ),
      target: "#clear-local-btn",
      covers: ["clear-local-btn"],
      tour: true,
    },
    {
      group,
      title: w("Cancellare i dati online", "Deleting the online data"),
      text: w("Toglie quello che è salvato col tuo account Google.", "Removes what is saved with your Google account."),
      target: "#clear-cloud-btn",
      covers: ["clear-cloud-btn"],
      tour: true,
    },
  ];
};
