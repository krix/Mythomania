import { describe, expect, it } from "vitest";
import { STARTER_DECKS } from "../duel/data";
import { FIGHTS, TOTAL_PLAYS, aiPick, newChain, nextFight, play, whoseTurn, type ChainState } from "./engine";

const [A, B] = [STARTER_DECKS[0].cards, STARTER_DECKS[1].cards];

function playFight(s: ChainState): ChainState {
  while (s.phase === "play") {
    const p = whoseTurn(s);
    s = play(s, aiPick(s, p, "held"));
  }
  return s;
}

describe("Kampfkette", () => {
  it("ein Kampf besteht aus sechs abwechselnd gespielten Karten und fünf Vergleichen", () => {
    let s = newChain(5, A, B);
    expect(s.hands[0]).toHaveLength(5);
    expect(s.arenas).toHaveLength(5);
    const first = whoseTurn(s);
    s = play(s, s.hands[first][0]);
    expect(whoseTurn(s)).toBe(1 - first);
    expect(s.comparisons).toHaveLength(0);
    s = play(s, s.hands[1 - first][0]);
    expect(s.comparisons).toHaveLength(1);
    s = playFight(s);
    expect(s.plays).toHaveLength(TOTAL_PLAYS);
    expect(s.comparisons).toHaveLength(5);
    expect(["fightEnd", "gameOver"]).toContain(s.phase);
  });

  it("das Spiel endet nach höchstens drei Kämpfen mit Sieger oder Unentschieden", () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = newChain(seed, A, B);
      for (let g = 0; g < FIGHTS + 1; g++) {
        s = playFight(s);
        if (s.phase === "gameOver") break;
        s = nextFight(s);
      }
      expect(s.phase).toBe("gameOver");
      expect(s.fights.length).toBeLessThanOrEqual(FIGHTS);
    }
  });

  it("Karten werden nicht doppelt gegeben und der Beginner wechselt", () => {
    let s = newChain(9, A, B);
    const starter = s.starter;
    const seen = new Set(s.hands[0]);
    s = playFight(s);
    if (s.phase === "fightEnd") {
      s = nextFight(s);
      expect(s.starter).toBe(1 - starter);
      for (const c of s.hands[0]) expect(seen.has(c)).toBe(false);
    }
  });

  it("ungültige Züge werden abgelehnt", () => {
    const s = newChain(3, A, B);
    expect(() => play(s, "ZZ")).toThrow();
  });
});
