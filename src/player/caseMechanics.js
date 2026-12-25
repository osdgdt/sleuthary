// The unusual rules of one case, for its glossary: only the ones this map really uses (seals, several maps in one, rooms with
// no name, a ship to find, the sea, objects on a crossing).
import { t } from "../i18n/i18n.js";
import { sealedCells } from "../model/grid.js";
import { hasLights } from "../model/lights.js";
import { hasGems } from "../model/gems.js";
import { hasRings } from "../model/rings.js";
import { hasTides } from "../model/tides.js";
import { hasMate } from "../model/mate.js";
import { hasClay } from "../model/clay.js";
import { hasIdol } from "../model/idol.js";
import { hasTimeline } from "../model/timeline.js";
import { hasNotebook, hasForged } from "../model/notebook.js";
import { hasSectors, hasFloors } from "../model/sectors.js";
import { hiddenNameZones } from "../model/placeNames.js";
import { floatingShipZones, isSeaZone } from "../model/terrain.js";

export function caseMechanics(puzzle) {
  const { grid } = puzzle;
  const found = [];
  if (puzzle.story === "theft")
    found.push({
      id: "theft",
      title: t("Un furto"),
      lines: [t("Nessun delitto: chi resta nella stanza con la persona derubata, da sola con lei, ha preso quello che manca.")],
    });
  if (hasNotebook(grid))
    found.push({
      id: "notebook",
      title: t("Il taccuino strappato"),
      lines: [
        t("Gli indizi sono pagine senza nome: di chi è ognuna, lo devi scoprire tu."),
        ...(hasForged(grid)
          ? [
              t("Ogni sospettato ha scritto una sola pagina. La vittima non ne ha."),
              t("L'assassino ha riscritto la sua: in quella pagina è TUTTO FALSO. Le altre dicono il vero di chi le ha scritte."),
              t("Quale pagina mente, lo devi scoprire tu."),
              t(
                "Chi ha scritto la pagina falsa è l'assassino, cioè l'unica persona nella stanza della vittima: trovi l'uno e hai trovato l'altro."
              ),
            ]
          : [t("Ogni sospettato ha scritto una sola pagina, e quello che dice è vero di chi l'ha scritta. La vittima non ne ha.")]),
        t("Nessuno parla di sé in terza persona: una pagina che nomina qualcuno non è sua."),
      ],
    });
  if (hasTimeline(grid))
    found.push({
      id: "timeline",
      title: t("Riavvolgere il tempo"),
      lines: [
        t("La stessa mappa in più momenti: con i tasti sotto la mappa torni indietro di un minuto alla volta."),
        t("In ogni momento c'è una sola persona per riga e una sola per colonna."),
        t("Da un minuto all'altro ognuno si muove di esattamente un passo, anche in diagonale: nessuno resta fermo."),
        t("Ogni indizio dice di quale momento parla. L'assassino è chi è nella stanza con la vittima al momento del delitto."),
      ],
    });
  if (hasIdol(grid))
    found.push({
      id: "idol",
      title: t("Follia"),
      lines: [
        t("Da qualche parte, in una casella dove non sta nessuno, c'è un Idolo. Dove, lo devi scoprire tu."),
        t("Chi è nella sua stessa riga o colonna lo vede e impazzisce: TUTTI i suoi indizi sono FALSI. Gli altri dicono il vero."),
        t("La vittima non ha indizi, ma può vedere l'Idolo anche lei."),
      ],
    });
  if (hasMate(grid))
    found.push({
      id: "mate",
      title: t("Scacco matto"),
      lines: [
        t("La vittima è il re, e gli altri sono pezzi degli scacchi: chi dà scacco è l'assassino, ed è uno solo."),
        t("È matto: ogni casella attorno al re è occupata da un mobile o è sotto il tiro di qualcuno. Anche chi gli sta accanto è difeso."),
        t(
          "Torre in riga e colonna, alfiere in diagonale, regina in entrambi i modi: la vista si ferma al primo ostacolo. Il cavallo salta a L. Il pedone guarda le due caselle in diagonale sopra di lui."
        ),
      ],
    });
  if (hasClay(grid))
    found.push({
      id: "clay",
      title: t("Le orme"),
      lines: [
        t("Restano solo le orme. Ogni sospettato è entrato da un bordo e si è fermato: sta in fondo alla sua scia, una scia a testa."),
        t(
          "Una scia asciutta finisce sul cerchio. Sul bagnato le orme sono sparite: chi ci è entrato ha tirato dritto e sta più avanti, nella stessa fila."
        ),
        t("Dove due corsie bagnate si incrociano c'è una pozzanghera: lì non si ferma nessuno."),
        t("Due scie si incrociano in ogni casella che hanno in comune, anche sul bagnato."),
        t("La vittima non ha scia: chi è passato sopra la sua casella è l'assassino, ed è uno solo. Non conta chi è nella sua stanza."),
      ],
    });
  if (hasTides(grid))
    found.push({
      id: "tides",
      title: t("Le maree"),
      lines: [
        t("Il mare sale due volte: con i tasti sotto la mappa vedi quali zone finiscono sott'acqua. Nessuno si muove."),
        t("Un isolotto è un gruppo di caselle asciutte che si toccano di lato, anche di zone diverse."),
      ],
    });
  if (hasRings(grid))
    found.push({
      id: "rings",
      title: t("A strati, come una cipolla"),
      lines: [
        t("La mappa è fatta di anelli, uno dentro l'altro: lo strato più esterno è il bordo, il cuore sta al centro."),
        t("«Più dentro» vuol dire più vicino al cuore. Gli strati non sono le stanze: li attraversano."),
      ],
    });
  if (hasGems(grid))
    found.push({
      id: "gems",
      title: t("Corsa alle gemme"),
      lines: [
        t("Ogni gemma se la contendono in due: chi è nella sua riga e chi è nella sua colonna."),
        t("La arraffa chi è a meno passi. I muri e i mobili non contano."),
        t("A pari passi la gemma resta a terra."),
      ],
    });
  if (hasLights(grid))
    found.push({
      id: "lights",
      title: t("Al buio: le luci"),
      lines: [
        t("Ognuno ha una luce che illumina le caselle vicine, fino a {n} passi, anche in diagonale.", { n: grid.lights.radius }),
        t("La luce non passa i muri: resta nella sua stanza."),
        t("La vittima non ha la luce."),
        t("Dove due luci si toccano diventa viola: chi vede la luce di un altro sta nel viola."),
      ],
    });
  const seals = new Set(sealedCells(grid).map((s) => s.seal));
  if (seals.size) {
    const lines = [];
    if (seals.has("anubis")) lines.push(t("Sigillo di Anubi: chi ci sta sopra è da solo nella sua stanza."));
    if (seals.has("ra")) lines.push(t("Sigillo di Ra: chi ci sta sopra non è da solo nella sua stanza."));
    lines.push(t("Un sigillo può anche restare vuoto."));
    found.push({ id: "seals", title: t("Sigilli"), lines });
  }
  if (hasFloors(grid))
    found.push({
      id: "floors",
      title: t("Grattacielo: più piani"),
      lines: [
        t("Ogni piano è una mappa a sé: righe e colonne si contano dentro il piano."),
        t("«A nord», «a sud», «a est» e «a ovest» di qualcuno valgono solo se le due persone sono sullo stesso piano."),
        t("In ogni piano c'è al massimo una persona per riga e una per colonna."),
        t("La stessa posizione (stessa riga del piano e stessa colonna) può avere una sola persona in tutto il palazzo."),
      ],
    });
  else if (hasSectors(grid) && !hasTimeline(grid))
    found.push({
      id: "train",
      title: t("Treno: più vagoni"),
      lines: [
        t("Le colonne continuano da un vagone all'altro: una sola persona per colonna in tutto il treno."),
        t("Le righe si ripetono in ogni vagone: una persona per riga in ciascun vagone."),
      ],
    });
  if (hiddenNameZones(grid).length)
    found.push({
      id: "names",
      title: t("Luoghi senza nome"),
      lines: [t("I luoghi segnati «???» hanno un nome da scoprire: gli indizi aiutano a capire quale è quale.")],
    });
  if (floatingShipZones(grid).length)
    found.push({
      id: "ship",
      title: t("Nave di posizione ignota"),
      lines: [t("La nave è tutta in acqua, non copre gli scogli e non ruota: va scoperto dov'è."), t("Sulla mappa si vede come acqua.")],
    });
  if (grid.zones.some(isSeaZone))
    found.push({
      id: "sea",
      title: t("Il mare"),
      lines: [t("Chi è «in mare» sta in acqua o su una nave; chi è «su una nave» sta solo su una nave.")],
    });
  if (grid.objects.some((o) => o.corner))
    found.push({
      id: "crossing",
      title: t("Oggetti sugli incroci"),
      lines: [
        t("Un oggetto sull'incrocio di quattro caselle non ne occupa nessuna."),
        t("Gli è «accanto» chi sta in una di quelle quattro caselle."),
      ],
    });
  return found;
}
