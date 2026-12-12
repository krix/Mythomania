import { aiPlay } from "./ai";
import { STARTER_DECKS } from "./data";
import { mulligan, newDuel, playRound, type DuelState } from "./engine";
import type { AiLevel } from "../engine/types";

export function playAiDuel(seed: number, deckA: string[], deckB: string[], a: AiLevel, b: AiLevel, noReshuffle = true, items = 0): DuelState {
  let s = newDuel({
    seed,
    noReshuffle,
    itemsPerPlayer: items || undefined,
    players: [
      { name: "A", kind: "ai", aiLevel: a, deck: deckA },
      { name: "B", kind: "ai", aiLevel: b, deck: deckB },
    ],
  });
  if (s.phase === "mulligan") {
    s = mulligan(s, 0, []);
    s = mulligan(s, 1, []);
  }
  let guard = 0;
  while (s.phase !== "gameOver") {
    if (++guard > 100) throw new Error("Endlosschleife");
    s = playRound(s, [aiPlay(s, 0, a), aiPlay(s, 1, b)]);
  }
  return s;
}

export interface DuelSimResult {
  winsA: number;
  games: number;
  avgRounds: number;
}

export function simulateDuel(deckA: string[], deckB: string[], a: AiLevel, b: AiLevel, games = 1000): DuelSimResult {
  let winsA = 0;
  let rounds = 0;
  for (let i = 0; i < games; i++) {
    // Seiten tauschen, damit Reihenfolge-Effekte sich ausgleichen
    const swap = i % 2 === 1;
    const s = swap ? playAiDuel(i + 1, deckB, deckA, b, a) : playAiDuel(i + 1, deckA, deckB, a, b);
    const aWon = swap ? s.result === 1 : s.result === 0;
    if (aWon) winsA++;
    rounds += s.round;
  }
  return { winsA, games, avgRounds: rounds / games };
}

export function deckById(id: string): string[] {
  const d = STARTER_DECKS.find((x) => x.id === id);
  if (!d) throw new Error(`Unbekanntes Deck ${id}`);
  return d.cards;
}
