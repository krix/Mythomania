import { CARDS } from "./cards";
import { chooseStat } from "./ai";
import { applyAction, newGame } from "./game";
import { createRng } from "./rng";
import type { AiLevel, GameState } from "./types";

export interface SimResult {
  games: number;
  winsA: number;
  winsB: number;
  draws: number;
  medianRounds: number;
  endedBeforeLimit: number;
}

/** Spielt eine Partie KI gegen KI durch. */
export function playAiGame(seed: number, a: AiLevel, b: AiLevel, roundLimit: number | null = 60): GameState {
  const rng = createRng(seed ^ 0x9e3779b9);
  let s = newGame({
    seed,
    cardIds: CARDS.map((c) => c.id),
    players: [
      { id: "a", name: a, kind: "ai", aiLevel: a },
      { id: "b", name: b, kind: "ai", aiLevel: b },
    ],
    options: { roundLimit },
  });
  let guard = 0;
  while (s.phase !== "gameOver") {
    if (++guard > 100_000) throw new Error("Endlosschleife");
    const p = s.players[s.chooser];
    s = applyAction(s, { type: "choose", stat: chooseStat(p.aiLevel!, p.stack[0], rng) });
  }
  return s;
}

export function simulate(a: AiLevel, b: AiLevel, games = 1000, roundLimit: number | null = 60): SimResult {
  let winsA = 0, winsB = 0, draws = 0, endedBeforeLimit = 0;
  const rounds: number[] = [];
  for (let i = 0; i < games; i++) {
    const s = playAiGame(i + 1, a, b, roundLimit);
    if (s.result === 0) winsA++;
    else if (s.result === 1) winsB++;
    else draws++;
    if (s.endReason === "allCards") endedBeforeLimit++;
    rounds.push(s.round);
  }
  rounds.sort((x, y) => x - y);
  return { games, winsA, winsB, draws, medianRounds: rounds[Math.floor(games / 2)], endedBeforeLimit };
}
