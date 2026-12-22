/**
 * Götterschlacht: Gewinnquoten typischer Spielerdecks gegen jeden Gegner.
 *   npx vite-node scripts/battle-balance.ts            alle Gegner
 *   npx vite-node scripts/battle-balance.ts unterwelt   nur ein Kapitel (Kapitel-ID)
 *   N=200 ...                                            Kämpfe je Zelle (Standard 200)
 *   TRIAL=1 ...                                          mit den Zusatzregeln der Götterprüfung
 * Der Spieler wird von der KI gesteuert (Geschick 0,9), die klug spielende Bosse-KI zählt als „geübter Mensch“.
 */
import { aiStep } from "../src/battle/ai";
import { CHAPTERS, deckOf, type Opponent } from "../src/battle/chapters";
import { newBattle, type DeckEntry } from "../src/battle/engine";
import { STARTER_DECK } from "../src/battle/profile";
import { applyTrial, trialFor } from "../src/battle/trials";
import { createRng } from "../src/engine/rng";

const N = Number(process.env.N ?? 200);
const trialOn = !!process.env.TRIAL;
const ONLY = process.argv[2];

const levelOf = (ids: string[], level: number): DeckEntry[] => ids.map((id) => ({ id, level }));
const MID = ["G1", "E3", "E4", "D4", "D2", "B2", "A3", "B1", "H1", "C1", "G2", "F2"];
const STRONG = ["D1", "F1", "F4", "A1", "D2", "E1", "E4", "B1", "A4", "H1", "D4", "D3"];

interface Hero { name: string; deck: DeckEntry[]; hp: number; smart: boolean }
const HEROES: Hero[] = [
  { name: "Start L1", deck: levelOf(STARTER_DECK, 1), hp: 20, smart: false },
  { name: "Start L3", deck: levelOf(STARTER_DECK, 3), hp: 20, smart: false },
  { name: "Mitte L3", deck: levelOf(MID, 3), hp: 20, smart: false },
  { name: "Mitte L4", deck: levelOf(MID, 4), hp: 20, smart: true },
  { name: "Stark L4", deck: levelOf(STRONG, 4), hp: 20, smart: true },
  { name: "Stark L5", deck: levelOf(STRONG, 5), hp: 20, smart: true },
];

function fight(seed: number, h: Hero, o: Opponent): { win: boolean; turns: number } {
  const trial = trialOn ? trialFor(o) : null;
  const eo = trial ? applyTrial(o, trial) : { opponent: o, bonus: {} };
  const foe = eo.opponent;
  let s = newBattle(seed, { name: "A", deck: h.deck, hp: h.hp }, { name: "B", deck: deckOf(foe), hp: foe.hp, ...eo.bonus });
  const rng = createRng(seed ^ 0x5bd1e995);
  for (let g = 0; g < 600 && s.phase === "play"; g++) {
    const p = s.active;
    s = p === 0 ? aiStep(s, 0, 0.9, rng, h.smart) : aiStep(s, 1, foe.skill, rng, !!foe.smart);
  }
  return { win: s.winner === 0, turns: s.turn };
}

for (const ch of CHAPTERS) {
  if (ONLY && ch.id !== ONLY) continue;
  console.log(`\n${ch.name}${trialOn ? " (Prüfung)" : ""}`);
  console.log("Gegner".padEnd(30) + HEROES.map((h) => h.name.padStart(10)).join("") + "   Ø Runden");
  for (const o of ch.opponents) {
    let turns = 0, fights = 0;
    const row = HEROES.map((h) => {
      let w = 0;
      for (let i = 1; i <= N; i++) {
        const r = fight(i * 7919, h, o);
        if (r.win) w++;
        turns += r.turns;
        fights++;
      }
      return (Math.round((w / N) * 100) + "%").padStart(10);
    });
    console.log(`${o.id} ${o.name}`.slice(0, 29).padEnd(30) + row.join("") + "   " + (turns / fights).toFixed(1));
  }
}
