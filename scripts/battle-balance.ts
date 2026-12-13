import { aiStep } from "../src/battle/ai";
import { CHAPTERS, deckOf } from "../src/battle/chapters";
import { endTurn, newBattle, type DeckEntry } from "../src/battle/engine";
import { STARTER_DECK } from "../src/battle/profile";
import { createRng } from "../src/engine/rng";

function fight(seed: number, me: DeckEntry[], mySkill: number, meHp: number, foe: DeckEntry[], foeSkill: number, foeHp: number): { win: boolean; turns: number } {
  let s = newBattle(seed, { name: "A", deck: me, hp: meHp }, { name: "B", deck: foe, hp: foeHp });
  const rng = createRng(seed ^ 0x5bd1e995);
  for (let g = 0; g < 600 && s.phase === "play"; g++) {
    const p = s.active;
    s = aiStep(s, p, p === 0 ? mySkill : foeSkill, rng);
  }
  return { win: s.winner === 0, turns: s.turn };
}

const levelOf = (ids: string[], level: number): DeckEntry[] => ids.map((id) => ({ id, level }));
const N = 400;
const mode = process.argv[2] ?? "ladder";
const ops = CHAPTERS.flatMap((c) => c.opponents);
if (mode === "ladder") {
  for (const lv of [1, 2, 3]) {
    const row: string[] = [];
    for (const o of ops) {
      let w = 0, t = 0;
      for (let i = 1; i <= N; i++) { const r = fight(i * 7919, levelOf(STARTER_DECK, lv), 0.9, 30, deckOf(o), o.skill, o.hp); if (r.win) w++; t += r.turns; }
      row.push(`${o.id}:${Math.round((w / N) * 100)}%`);
    }
    console.log(`Startdeck Stufe ${lv}:`, row.join(" "));
  }
}
// Fortgeschrittene Sammlung: stärkere Karten, gemischte Stufen
for (const lv of [1, 2, 3]) {
  const mid = ["G1", "E3", "E4", "D4", "D2", "B2", "A3", "B1", "H1", "C1", "G2", "F2"];
  const row: string[] = [];
  for (const o of ops) {
    let w = 0;
    for (let i = 1; i <= N; i++) if (fight(i * 7919, levelOf(mid, lv), 0.9, 20, deckOf(o), o.skill, o.hp).win) w++;
    row.push(`${o.id}:${Math.round((w / N) * 100)}%`);
  }
  console.log(`Mittleres Deck Stufe ${lv}:`, row.join(" "));
}
// Spiegel: gleiches Deck, gleiche Fertigkeit
{
  let w = 0, t = 0;
  for (let i = 1; i <= N; i++) { const r = fight(i * 31, levelOf(STARTER_DECK, 1), 0.9, 30, levelOf(STARTER_DECK, 1), 0.9, 30); if (r.win) w++; t += r.turns; }
  console.log("Spiegel Startdeck:", Math.round((w / N) * 100) + "%", "Ø Runden", (t / N).toFixed(1));
}
