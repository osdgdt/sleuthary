// Il nome che chi gioca crede abbia una stanza «???»: scelta, scambio, annulla, salvataggio.
import { createBoardState, setNameGuess, undo, serializeBoardState, deserializeBoardState } from "../src/player/board.js";
import { assertEqual } from "./assert.js";

export const tests = [
  {
    name: "nomi ipotizzati: un nome va a una stanza sola, si annulla e si salva",
    fn() {
      const state = createBoardState();
      setNameGuess(state, "z1", "Cocco");
      setNameGuess(state, "z2", "Cocco"); // lo stesso nome passa alla seconda stanza
      assertEqual(state.nameGuesses.has("z1"), false);
      assertEqual(state.nameGuesses.get("z2"), "Cocco");
      const back = deserializeBoardState(JSON.parse(JSON.stringify(serializeBoardState(state))));
      assertEqual(back.nameGuesses.get("z2"), "Cocco");
      undo(state);
      assertEqual(state.nameGuesses.get("z1"), "Cocco");
      assertEqual(state.nameGuesses.has("z2"), false);
      undo(state);
      assertEqual(state.nameGuesses.size, 0);
      assertEqual(deserializeBoardState({}).nameGuesses.size, 0); // salvataggio vecchio
    },
  },
];
