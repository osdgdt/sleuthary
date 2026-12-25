// The faces and the colours of the stock cast of the examples (the stock portraits are professions: here a face says who is who,
// and everybody keeps the same colour from one map to the next).
import { CHARACTER_COLORS } from "../model/puzzle.js";

const FACES = {
  a: { hair: "long", hairColor: "#6b4128", skin: "#fbd9b8", accessories: [] },
  b: { hair: "side", hairColor: "#2f2420", skin: "#e8b98f", accessories: [] },
  c: { hair: "long", hairColor: "#b5672c", skin: "#f0c39a", accessories: ["glasses"], accessoryColor: "#2f6b8a" },
  d: { hair: "short", hairColor: "#c98a3a", skin: "#fbd9b8", accessories: ["cap"], accessoryColor: "#4a6b3a" },
};

export function withFaces(built) {
  Object.entries(FACES).forEach(([key, look], i) => {
    const character = built.characters[key];
    if (!character || character.isVictim) return;
    character.look = look;
    character.color = CHARACTER_COLORS[i];
  });
  return built;
}
