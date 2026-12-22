import { describe, expect, it } from "vitest";
import { createRng } from "../engine/rng";
import { aiStep } from "./ai";
import { canPlay, endTurn, playCard } from "./engine";
import { LEHRLING, guideStep, newGuidedBattle } from "./lehrkampf";
import { finishLehrkampf, newProfile } from "./profile";

describe("Lehrkampf", () => {
  it("der Spieler beginnt immer mit der festen Hand", () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = newGuidedBattle(seed);
      expect(s.active).toBe(0);
      expect(s.sides[0].hand).toEqual(["G3", "B2", "C3", "E3"]);
      expect(s.sides[0].deck).toHaveLength(8);
      expect(s.sides[1].hp).toBe(LEHRLING.hp);
    }
  });

  it("die Hinweise führen vom Kämpfer über den Schild bis zum Zugende", () => {
    let s = newGuidedBattle(5);
    expect(guideStep(s, false)?.pulse).toBe("kaempfer");
    s = playCard(s, 0, s.sides[0].hand.indexOf("G3"));
    expect(guideStep(s, false)?.pulse).toBe("verteidigung");
    s = playCard(s, 0, s.sides[0].hand.indexOf("C3"));
    expect(s.sides[0].hand.every((_, i) => !canPlay(s, 0, i)) || guideStep(s, false)?.pulse !== null).toBe(true);
    expect(guideStep(s, true)?.pulse).toBeNull();
  });

  it("ein Spieler, der einfach gute Karten spielt, gewinnt fast immer", () => {
    let wins = 0;
    const runs = 100;
    for (let seed = 1; seed <= runs; seed++) {
      let s = newGuidedBattle(seed);
      const roll = createRng(seed * 7);
      for (let i = 0; i < 400 && s.phase === "play"; i++) s = aiStep(s, s.active, s.active === 0 ? 0.8 : LEHRLING.skill, roll);
      if (s.winner === 0) wins++;
    }
    expect(wins / runs).toBeGreaterThanOrEqual(0.9);
  });

  it("der Lehrkampf gibt die Belohnung nur einmal", () => {
    const p = newProfile(1);
    const a = finishLehrkampf(p, true, 20);
    expect(a.drachmen).toBe(p.drachmen + 20);
    expect(finishLehrkampf(a, true, 20).drachmen).toBe(a.drachmen);
    expect(finishLehrkampf(p, false, 0).lehrkampf).toBe(true);
  });
});
