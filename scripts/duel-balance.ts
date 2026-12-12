import { STARTER_DECKS } from "../src/duel/data";
import { simulateDuel } from "../src/duel/simulate";
const D = STARTER_DECKS;
for (let i = 0; i < 3; i++)
  for (let j = i + 1; j < 3; j++) {
    const r = simulateDuel(D[i].cards, D[j].cards, "held", "held", 2000);
    console.log(D[i].id, "vs", D[j].id, (r.winsA / r.games).toFixed(3), "Runden", r.avgRounds.toFixed(1));
  }
for (const d of D) {
  const r = simulateDuel(d.cards, d.cards, "held", "lehrling", 1000);
  console.log("Held vs Lehrling", d.id, (r.winsA / r.games).toFixed(3));
}
