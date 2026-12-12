import { describe, expect, it } from "vitest";
import { CARDS, getCard } from "./cards";
import { applyAction, newGame } from "./game";
import { bestStat, chooseStat } from "./ai";
import { createRng } from "./rng";
import { STAT_KEYS, type GameState } from "./types";

const players = [
  { id: "p", name: "Du", kind: "human" as const },
  { id: "c", name: "Computer", kind: "ai" as const, aiLevel: "held" as const },
] as [any, any];

function stateWith(s0: string[], s1: string[], extra: Partial<GameState> = {}): GameState {
  const g = newGame({ seed: 1, cardIds: CARDS.map((c) => c.id), players });
  return {
    ...g,
    chooser: 0,
    players: [
      { ...g.players[0], stack: s0 },
      { ...g.players[1], stack: s1 },
    ],
    ...extra,
  };
}

describe("Kartendaten", () => {
  it("hat 32 Karten mit 6 Werten von 1 bis 100", () => {
    expect(CARDS).toHaveLength(32);
    for (const c of CARDS) for (const k of STAT_KEYS) {
      expect(c.stats[k]).toBeGreaterThanOrEqual(1);
      expect(c.stats[k]).toBeLessThanOrEqual(100);
    }
  });
});

describe("newGame", () => {
  it("verteilt 16 Karten pro Spieler, reproduzierbar per Seed", () => {
    const ids = CARDS.map((c) => c.id);
    const a = newGame({ seed: 42, cardIds: ids, players });
    const b = newGame({ seed: 42, cardIds: ids, players });
    expect(a.players[0].stack).toHaveLength(16);
    expect(a.players[1].stack).toHaveLength(16);
    expect(new Set([...a.players[0].stack, ...a.players[1].stack]).size).toBe(32);
    expect(a).toEqual(b);
  });
});

describe("Runde", () => {
  it("Gewinner legt eigene Karte, dann die des Verlierers unter seinen Stapel und wählt als Nächster", () => {
    // Atlas (F2) Stärke 100 gegen Hermes (C1) Stärke 25
    const s = applyAction(stateWith(["F2", "A1"], ["C1", "A2"]), { type: "choose", stat: "strength" });
    expect(s.players[0].stack).toEqual(["A1", "F2", "C1"]);
    expect(s.players[1].stack).toEqual(["A2"]);
    expect(s.chooser).toBe(0);
    expect(s.round).toBe(2);
  });

  it("Verlierer der Runde gibt das Wahlrecht ab", () => {
    const s = applyAction(stateWith(["C1", "A1"], ["F2", "A2"]), { type: "choose", stat: "strength" });
    expect(s.chooser).toBe(1);
    expect(s.players[1].stack).toEqual(["A2", "F2", "C1"]);
  });

  it("Gleichstand legt beide Karten in den Topf, derselbe Spieler wählt erneut, Topf geht an den nächsten Sieger", () => {
    // Zeus Magie 97 vs. ... suche ein Paar mit gleichem Wert: Hera (A4) und Ares (B4) haben beide Ruhm 72
    expect(getCard("A4").stats.fame).toBe(getCard("B4").stats.fame);
    let s = stateWith(["A4", "F2", "A1"], ["B4", "C1", "A2"]);
    s = applyAction(s, { type: "choose", stat: "fame" });
    expect(s.pot).toEqual(["A4", "B4"]);
    expect(s.chooser).toBe(0);
    s = applyAction(s, { type: "choose", stat: "strength" });
    expect(s.pot).toEqual([]);
    expect(s.players[0].stack).toEqual(["A1", "F2", "C1", "A4", "B4"]);
  });

  it("Wer nach einem Gleichstand keine Karte mehr hat, verliert sofort", () => {
    const s = applyAction(stateWith(["A4"], ["B4", "C1"]), { type: "choose", stat: "fame" });
    expect(s.phase).toBe("gameOver");
    expect(s.result).toBe(1);
    expect(s.endReason).toBe("allCards");
  });

  it("Wer alle Karten gewinnt, gewinnt das Spiel", () => {
    const s = applyAction(stateWith(["F2"], ["C1"]), { type: "choose", stat: "strength" });
    expect(s.phase).toBe("gameOver");
    expect(s.result).toBe(0);
  });

  it("Rundenlimit: mehr Karten gewinnt, Topf zählt nicht, gleich viele = Unentschieden", () => {
    let s = stateWith(["F2", "A1"], ["C1", "A2"], { round: 60 });
    s = applyAction(s, { type: "choose", stat: "strength" });
    expect(s.phase).toBe("gameOver");
    expect(s.endReason).toBe("roundLimit");
    expect(s.result).toBe(0);

    let d = stateWith(["A4", "A1"], ["B4", "A2"], { round: 60 });
    d = applyAction(d, { type: "choose", stat: "fame" });
    expect(d.result).toBe("draw");
  });

  it("ohne Rundenlimit läuft das Spiel weiter", () => {
    const s = applyAction(stateWith(["F2", "A1"], ["C1", "A2"], { round: 60, options: { roundLimit: null } }), {
      type: "choose",
      stat: "strength",
    });
    expect(s.phase).toBe("choice");
  });

  it("wirft einen Fehler nach Spielende", () => {
    const s = applyAction(stateWith(["F2"], ["C1"]), { type: "choose", stat: "strength" });
    expect(() => applyAction(s, { type: "choose", stat: "magic" })).toThrow();
  });
});

describe("KI", () => {
  it("Held wählt den höchsten Wert", () => {
    expect(bestStat("F2")).toBe("strength");
    expect(bestStat("D3")).toBe("cunning");
    expect(chooseStat("held", "C1", createRng(1))).toBe("speed");
  });

  it("Lehrling wählt zufällig, aber gültig", () => {
    const rng = createRng(3);
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(chooseStat("lehrling", "A1", rng));
    expect(seen.size).toBe(6);
  });
});
