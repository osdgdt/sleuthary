// The page one plays on (player.html, campaign.html, daily.html).   (a topic: see index.js)
import { w } from "../words.js";

export const gameTopics = ({ page, lessons = [] }) => {
  const daily = page === "daily";
  const goal = w("Lo scopo", "The goal");
  const map = w("La mappa", "The map");
  const marks = w("Segnare sulla mappa", "Marking the map");
  const tools = w("Gli strumenti", "The tools");
  const clues = w("Gli indizi", "The clues");
  const lights = w("Le caselle che si illuminano", "The cells that light up");
  const help = w("Aiuti e fine del caso", "Help, and closing the case");
  const options = w("Opzioni ⚙️", "Options ⚙️");
  const keys = w("Dalla tastiera", "From the keyboard");
  const PEOPLE = "#player-toolbar .chip-row";
  return [
    {
      group: goal,
      title: w("Chi è l'assassino?", "Who is the murderer?"),
      text: w(
        "Devi trovare la casella di ogni persona. In ogni riga e in ogni colonna c'è al massimo una persona. L'assassino è l'unica persona nella stessa stanza della vittima.",
        "You have to find everyone's cell. Each row and each column holds one person at most. The murderer is the only person in the same room as the victim."
      ),
      target: "#board",
      tour: true,
    },
    {
      group: goal,
      title: w("La storia", "The story"),
      text: w(
        "L'introduzione del caso, quando c'è. Sul telefono se ne vedono le prime righe: toccala per leggerla tutta.",
        "The introduction of the case, when there is one. On a phone you see its first lines: tap it to read it all."
      ),
      target: "#briefing-panel:not(.hidden)",
    },
    page === "campaign" && {
      group: goal,
      title: w("Rileggere l'introduzione", "Reading the introduction again"),
      text: w(
        "«📖 Rileggi l'introduzione» riapre il racconto che hai letto prima di cominciare.",
        "“📖” reopens the story you read before starting."
      ),
      target: "#story-reread-btn",
      covers: ["story-reread-btn"],
    },
    {
      group: map,
      title: w("Stanze e muri", "Rooms and walls"),
      text: w(
        "Ogni colore è una stanza e le righe spesse sono i muri. Il nome è scritto dentro la stanza oppure sotto la mappa.",
        "Each colour is a room and the thick lines are walls. The name is written inside the room or under the map."
      ),
      target: "#board",
    },
    {
      group: map,
      title: w("Gli oggetti", "The objects"),
      text: w(
        "Su sedie, letti e tappeti ci si può stare. Quelli dentro un riquadro, come tavoli e librerie, occupano la casella: lì non c'è mai nessuno, ma si può stare accanto. Porte e finestre stanno sul bordo di una casella.",
        "People can be on chairs, beds and rugs. Those inside a frame, like tables and bookcases, fill the cell: nobody is ever there, but one can be beside it. Doors and windows are on the edge of a cell."
      ),
      target: "#board",
    },
    {
      group: map,
      title: w("R1, C1 e i numeri accanto", "R1, C1 and the numbers beside them"),
      text: w(
        "R è la riga e C la colonna. Il numero dice quante caselle libere restano in quella riga o colonna; se hai scelto una persona, quante ne restano per lei. Le iniziali dicono chi può starci, secondo le tue note.",
        "R is the row and C the column. The number tells how many free cells are left on that line; with a person selected, how many are left for them. The initials tell who may be there, by your notes."
      ),
      target: ["#board .board-label:not(.board-label-corner)", "#board"],
      covers: ["setting:freeCounts", "setting:lineSummary"],
      tour: true,
    },
    {
      group: map,
      title: w("Tenere una riga o una colonna", "Keeping a row or a column"),
      text: w(
        "Scegli una persona e tocca R3 o C2: segni che sta in quella riga o colonna, senza dire dove. Tenendo premuto la riservi a lei, e nessun altro può andarci.",
        "Pick a person and tap R3 or C2: you note that they are somewhere on that line. Hold it to reserve the line for them, so nobody else can go there."
      ),
      target: "#board",
    },
    {
      group: marks,
      title: w("Scegliere una persona", "Picking a person"),
      text: w(
        "Tocca un ritratto: da quel momento i tocchi sulla mappa valgono per quella persona. La vittima ha una V e di solito non ha indizi. Chi hai già piazzato si vede sbiadito.",
        "Tap a portrait: from then on your taps on the map are for that person. The victim has a V and usually has no clues. Those already placed look faded."
      ),
      target: PEOPLE,
      covers: ["key:1", "key:0"],
      tour: true,
    },
    {
      group: marks,
      title: w("Nota, Piazza, Riserva", "Note, Place, Reserve"),
      text: w(
        "Compare quando hai scelto una persona e dice che cosa fa un tocco. Nota: «potrebbe stare qui». Piazza: «sta qui». Riserva: «questa casella è sua», e gli altri non possono usarla.",
        "It appears once you pick a person, and says what a tap does. Note: “they could be here”. Place: “they are here”. Reserve: “this cell is theirs”, and nobody else can use it."
      ),
      target: [".pen-mode:not(.hidden)", PEOPLE],
      covers: ["pen:note", "pen:place", "pen:reserve", "key:p", "key:r"],
      tour: true,
    },
    {
      group: marks,
      title: w("Le note", "Notes"),
      text: w(
        "Un tocco veloce mette o toglie il pallino della persona nella casella. Serve per ricordare dove può ancora stare. Trascinando il dito ne segni molte di seguito.",
        "A quick tap puts the person's dot in the cell, or takes it away. It helps you remember where they can still be. Drag your finger to mark many in a row."
      ),
      target: "#board",
    },
    {
      group: marks,
      title: w("Piazzare", "Placing"),
      text: w(
        "Tieni premuto su una casella per circa un secondo, oppure usa «Piazza». Le X nella sua riga e nella sua colonna si mettono da sole, e le sue note spariscono. Per toglierla, tieni premuto di nuovo.",
        "Hold a cell for about a second, or use “Place”. The crosses on their row and column appear by themselves, and their notes go away. To take them off, hold again."
      ),
      target: "#board",
      covers: ["setting:autoCross", "setting:hold"],
      tour: true,
    },
    {
      group: marks,
      title: w("Riservare", "Reserving"),
      text: w(
        "Una casella riservata è di una persona sola: le note degli altri si tolgono e non se ne possono mettere. Se la riservi anche a un'altra persona, diventa una X: non può essere di tutte e due.",
        "A reserved cell belongs to one person: the others' notes go away and no more can be added. If you reserve it for someone else too, it becomes a cross: it cannot belong to both."
      ),
      target: [".pen-mode:not(.hidden)", "#board"],
      covers: ["setting:crossConflicts"],
    },
    {
      group: tools,
      title: w("Segna (X)", "Mark (X)"),
      text: w(
        "Mette una X: qui non c'è nessuno. Trascina per metterne tante. Un altro tocco la toglie.",
        "Puts a cross: nobody is here. Drag to put many. Another tap takes it away."
      ),
      target: '[data-tool="x"]',
      covers: ["tool:x", "key:x"],
      tour: true,
    },
    {
      group: tools,
      title: w("Gomma", "Eraser"),
      text: w(
        "Cancella quello che c'è nella casella: persona, note, X, riserva. Su R o C cancella le note di tutta la riga o colonna.",
        "Clears whatever is in the cell: person, notes, cross, reservation. On R or C it clears the notes of the whole line."
      ),
      target: '[data-tool="erase"]',
      covers: ["tool:erase", "key:e"],
      tour: true,
    },
    {
      group: tools,
      title: w("Insieme", "Set"),
      text: w(
        "Colora un gruppo di caselle, per esempio «qui c'è Anna o Bruno». Puoi fare fino a sei insiemi, dare loro un nome, svuotarli o eliminarli. Sono solo un promemoria: non cambiano il gioco.",
        "Colours a group of cells, for example “Anna or Bruno is here”. You can make up to six sets, name them, empty them or delete them. They are only a reminder: they do not change the game."
      ),
      target: '[data-tool="set"]',
      covers: ["tool:set", "key:s"],
      tour: true,
    },
    {
      group: tools,
      title: w("Occupata", "Taken"),
      text: w(
        "Quando sai che in una casella c'è qualcuno ma non sai chi. La sua riga e la sua colonna si riempiono di X, e nella casella puoi ancora mettere note.",
        "For when you know somebody is in a cell but not who. Its row and column fill with crosses, and you can still put notes in the cell."
      ),
      target: '[data-tool="occupied"]',
      covers: ["tool:occupied", "key:o"],
      tour: true,
    },
    {
      group: tools,
      title: w("Scorri (la mano)", "Scroll (the hand)"),
      text: w(
        "Nessuno strumento: il dito muove la pagina e non segna niente. Utile sul telefono e sulle mappe grandi.",
        "No tool: your finger moves the page and marks nothing. Handy on a phone and on big maps."
      ),
      target: '[data-tool="scroll"]',
      covers: ["tool:scroll", "pan-btn"],
    },
    {
      group: tools,
      title: w("Annulla", "Undo"),
      text: w("Torna indietro di una mossa, quante volte vuoi.", "Goes back one move, as many times as you like."),
      target: ["#player-toolbar .undo-chip", "#undo-btn"],
      covers: ["undo-btn", "key:u"],
      tour: true,
    },
    {
      group: tools,
      title: w("Pulisci tutto", "Clear all"),
      text: w(
        "Svuota la mappa. Va tenuto premuto, così non succede per sbaglio. I tuoi appunti scritti restano.",
        "Empties the map. You have to hold it, so that it does not happen by mistake. Your written notes stay."
      ),
      target: "#clear-btn",
      covers: ["clear-btn"],
    },
    {
      group: tools,
      title: w("Metti tutte le note", "Fill in all the notes"),
      text: w(
        "Mette a ogni persona una nota in tutte le caselle dove, per i suoi indizi, può ancora stare. Risparmia tempo, e si annulla in un colpo solo.",
        "Gives each person a note in every cell where, by their own clues, they can still be. It saves time, and one undo takes it all back."
      ),
      target: ".fill-notes-button",
      covers: ["setting:fillNotes"],
    },
    {
      group: clues,
      title: w("Le schede", "The cards"),
      text: w(
        "Ogni persona ha una scheda coi suoi indizi, e sono sempre veri. Gli indizi generali parlano di tutta la scena. Quando piazzi qualcuno, la sua scheda sbiadisce.",
        "Each person has a card with their clues, and the clues are always true. General clues are about the whole scene. When you place someone, their card fades."
      ),
      target: "#clues-panel",
      tour: true,
    },
    {
      group: clues,
      title: w("Toccare un indizio", "Tapping a clue"),
      text: w(
        "Tocca un indizio per illuminare sulla mappa le caselle che lascia possibili. Resta acceso finché non lo tocchi di nuovo.",
        "Tap a clue to light up the cells it leaves possible on the map. It stays on until you tap it again."
      ),
      target: ["#clues-panel .clue-card li", "#clues-panel"],
      tour: true,
    },
    {
      group: clues,
      title: w("Che cosa vuol dire una parola", "What a word means"),
      text: w(
        "Tieni premuto su un indizio, o cliccalo col tasto destro: si apre una spiegazione breve con un esempio. Se premi su una parola in grassetto, spiega quella parola.",
        "Hold a clue, or right-click it: a short explanation opens, with an example. If you press a word in bold, it explains that word."
      ),
      target: ["#clues-panel .clue-card li", "#clues-panel"],
    },
    {
      group: clues,
      title: w("Glossario di questo caso", "Glossary of this case"),
      text: w(
        "Tutti i tipi di indizio di questo caso, spiegati con un disegno. Se un indizio ti confonde, comincia da qui.",
        "Every kind of clue in this case, explained with a picture. If a clue confuses you, start here."
      ),
      target: ".case-glossary-button",
      covers: ["case-glossary-button"],
      tour: true,
    },
    ...lessons.map((lesson) => ({
      group: clues,
      title: w(`Regola speciale: ${lesson.title}`, `Special rule: ${lesson.title}`),
      text: w(
        "Questo caso ha una regola in più. «🎓 Come funziona» la spiega passo per passo con un piccolo esempio: puoi riaprirlo quando vuoi.",
        "This case has an extra rule. The “🎓” button explains it step by step with a little example: you can open it again whenever you like."
      ),
      target: ".lesson-button",
      tour: true,
    })),
    {
      group: lights,
      title: w("Persona scelta", "Person selected"),
      text: w(
        "Con una persona scelta si illuminano le caselle dove può ancora stare, contando i suoi indizi e quello che hai segnato. Il tasto Esc le spegne.",
        "With a person selected, the cells where they can still be light up, by their clues and by what you have marked. The Esc key turns them off."
      ),
      target: "#board",
      covers: ["setting:spotlight", "key:escape"],
    },
    {
      group: lights,
      title: w("Un tipo di casella", "One kind of cell"),
      text: w(
        "Sotto la mappa, tocca una stanza, un ruolo o «Oggetti» per illuminare tutte quelle caselle. Se hai scelto una persona, vedi solo quelle dove può stare.",
        "Under the map, tap a room, a role or “Objects” to light up all those cells. With a person selected, you see only the ones where they can be."
      ),
      target: ["#board .kind-strip", "#board"],
      covers: ["setting:kinds"],
    },
    {
      group: lights,
      title: w("Pannello di stanze, ruoli e sigilli", "Panel of rooms, roles and seals"),
      text: w(
        "Per ogni stanza dice chi può esserci e quante caselle restano. Tocca una stanza per segnare che la persona scelta è lì; tieni premuto per riservarla.",
        "For each room it says who may be there and how many cells are left. Tap a room to note that the selected person is in it; hold to reserve it."
      ),
      target: ".rooms-panel:not(.hidden)",
      covers: ["setting:rooms"],
    },
    !daily && {
      group: help,
      title: w("Suggerimento", "Hint"),
      text: w(
        "Aiuta un po' alla volta: prima dice su chi ragionare, poi con quali indizi, e solo alla fine dove. Se hai sbagliato qualcosa, te lo dice. Ogni suggerimento si conta.",
        "It helps a little at a time: first who to think about, then with which clues, and only at the end where. If you made a mistake, it tells you. Every hint is counted."
      ),
      target: "#hint-btn",
      covers: ["hint-btn", "key:h", "setting:hints"],
      tour: true,
    },
    daily && {
      group: help,
      title: w("Niente suggerimenti", "No hints"),
      text: w(
        "Nella sfida del giorno il tasto dei suggerimenti è spento: è uguale per tutti.",
        "In the daily challenge the hint button is off: it is the same for everybody."
      ),
      target: "#hint-btn",
      covers: ["hint-btn"],
    },
    {
      group: help,
      title: w("Verifica soluzione", "Check solution"),
      text: w(
        "Quando hai piazzato tutti, premi qui. Dice solo se è tutto giusto oppure no: non dice quanti sono sbagliati, per non togliere il gusto. Se è giusto, scopri l'assassino.",
        "When everybody is placed, press here. It only says whether it is all right or not: it does not say how many are wrong, so as not to spoil it. If it is right, you find out who did it."
      ),
      target: "#submit-btn",
      covers: ["submit-btn"],
      tour: true,
    },
    {
      group: help,
      title: w("Soluzione passo passo", "Solution, step by step"),
      text: w(
        "Racconta come si risolve il caso, un passo alla volta e su una mappa a parte. La tua partita non cambia, ma rivela la soluzione.",
        "Tells how the case is solved, one step at a time and on a map of its own. Your game does not change, but it gives the solution away."
      ),
      target: [".solution-button", ".walkthrough-button"],
      covers: ["solution-button", "walkthrough-button"],
    },
    {
      group: help,
      title: w("I tuoi appunti", "Your notes"),
      text: w(
        "Un foglio per scrivere quello che vuoi su questo caso. Si salva da solo, resta su questo dispositivo e non lo vede nessun altro.",
        "A page to write whatever you like about this case. It saves by itself, stays on this device, and nobody else sees it."
      ),
      target: ".notes-button",
      covers: ["notes-button"],
      tour: true,
    },
    {
      group: help,
      title: w("Il cronometro", "The timer"),
      text: w(
        "Conta solo il tempo in cui la pagina è davanti a te. Si ferma quando risolvi. Se ti mette fretta, nascondilo dalle opzioni.",
        "It counts only the time the page is in front of you. It stops when you solve the case. If it rushes you, hide it from the options."
      ),
      target: "#timer",
      covers: ["setting:timer"],
    },
    {
      group: help,
      title: w("La partita si salva da sola", "Your game saves by itself"),
      text: w(
        page === "campaign"
          ? "Puoi chiudere quando vuoi. Nelle campagne ritrovi la partita anche su un altro dispositivo, entrando con lo stesso account."
          : "Puoi chiudere quando vuoi: riaprendo il caso su questo dispositivo la ritrovi com'era.",
        page === "campaign"
          ? "You can close whenever you like. In campaigns you find your game on other devices too, by signing in with the same account."
          : "You can close whenever you like: open the case again on this device and it is as you left it."
      ),
    },
    {
      group: options,
      title: w("Il tasto 💡 Aiuti", "The 💡 Aids button"),
      text: w(
        "Spegne o accende tutti gli aiuti insieme: caselle illuminate, numeri, iniziali, pannelli. Spento, giochi come sulla carta.",
        "Turns all the aids off or on together: lit cells, numbers, initials, panels. When they are off, you play as on paper."
      ),
      target: "[data-aids-toggle]",
      covers: ["aids"],
      tour: true,
    },
    {
      group: options,
      title: w("La rotella ⚙️", "The ⚙️ wheel"),
      text: w(
        "Qui scegli gli aiuti uno per uno. Puoi anche spegnere le X automatiche, nascondere il cronometro o i suggerimenti, cambiare la durata della pressione lunga, ingrandire gli indizi e, sul telefono, cambiare lingua.",
        "Here you choose the aids one by one. You can also turn off the automatic crosses, hide the timer or the hints, change how long a long press is, make the clues bigger, and on a phone change the language."
      ),
      target: "[data-settings-open]",
      covers: ["settings", "setting:clueSize", "setting:takenLines", "setting:hoverLines"],
      tour: true,
    },
    {
      group: keys,
      title: w("Persone", "People"),
      text: w(
        "I tasti da 1 a 9 e 0 scelgono le prime dieci persone. [ e ], oppure virgola e punto, passano alla persona prima o dopo.",
        "Keys 1 to 9 and 0 pick the first ten people. [ and ], or comma and period, go to the person before or after."
      ),
    },
    {
      group: keys,
      title: w("Strumenti", "Tools"),
      text: w(
        "X segna, E gomma, S insieme, O occupata, P nota o piazza, R riserva, U o Ctrl+Z annulla, H suggerimento, Esc spegne le luci, ? apre questa finestra.",
        "X mark, E eraser, S set, O taken, P note or place, R reserve, U or Ctrl+Z undo, H hint, Esc turns the lights off, ? opens this window."
      ),
    },
    {
      group: keys,
      title: w("Sulla mappa", "On the map"),
      text: w(
        "Le frecce spostano da una casella all'altra. Invio segna una nota, Maiusc+Invio piazza la persona scelta.",
        "The arrows move from cell to cell. Enter puts a note, Shift+Enter places the selected person."
      ),
    },
  ].filter(Boolean);
};
