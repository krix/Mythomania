import { describe, expect, it } from "vitest";
import { aiPlay } from "./ai";
import { STARTER_DECKS } from "./data";
import {
  ambrosiaFor,
  cost,
  mulligan,
  newDuel,
  playRound,
  validatePlay,
  type DuelState,
  type Play,
} from "./engine";
import { simulateDuel } from "./simulate";

const FILL = ["G2", "G3", "H4", "C2", "B3", "H1", "G4", "C3", "C4", "E3"];

/** Baut einen Zustand mit festen Händen, Arena und Runde. */
function setup(opts: {
  hands: [string[], string[]];
  arena: string;
  round?: number;
  laurels?: [number, number];
  arenaDeck?: string[];
}): DuelState {
  const s = newDuel({
    seed: 7,
    players: [
      { name: "A", kind: "ai", deck: FILL.slice() },
      { name: "B", kind: "ai", deck: FILL.slice() },
    ],
  });
  s.arena = opts.arena;
  s.round = opts.round ?? 4;
  if (opts.arenaDeck) s.arenaDeck = opts.arenaDeck;
  for (const p of [0, 1] as const) {
    s.players[p].hand = opts.hands[p].slice();
    s.players[p].deck = FILL.filter((c) => !opts.hands[0].includes(c) && !opts.hands[1].includes(c));
    s.players[p].laurels = opts.laurels?.[p] ?? 0;
  }
  return s;
}

const play = (s: DuelState, a: Play, b: Play) => playRound(s, [a, b]);
const last = (s: DuelState) => s.log[s.log.length - 1];

describe("Grundregeln", () => {
  it("startet mit 5 Handkarten und der Mulligan-Phase für Menschen", () => {
    const s = newDuel({
      seed: 1,
      players: [
        { name: "Du", kind: "human", deck: STARTER_DECKS[0].cards },
        { name: "KI", kind: "ai", deck: STARTER_DECKS[1].cards },
      ],
    });
    expect(s.players[0].hand).toHaveLength(5);
    expect(s.players[1].hand).toHaveLength(5);
    expect(s.phase).toBe("mulligan");
    const m = mulligan(s, 0, s.players[0].hand.slice(0, 2));
    expect(m.players[0].hand).toHaveLength(5);
    expect(m.phase).toBe("play");
    expect(() => mulligan(m, 0, [])).toThrow();
  });

  it("Ambrosia ist Runde + 1, höchstens 5", () => {
    const s = setup({ hands: [["C3"], ["C4"]], arena: "wagenrennen", round: 1 });
    expect(ambrosiaFor(s, 0)).toBe(2);
    s.round = 4;
    expect(ambrosiaFor(s, 0)).toBe(5);
    s.round = 7;
    expect(ambrosiaFor(s, 0)).toBe(5);
  });

  it("prüft Kosten und Verstärkung", () => {
    const s = setup({ hands: [["F4", "C3", "E3"], ["C4"]], arena: "wagenrennen", round: 2 });
    // Runde 2: 3 Ambrosia, Typhon kostet 4
    expect(validatePlay(s, 0, { champion: "F4" })).toMatch(/Ambrosia/);
    // Pan (Gott, Erde) + Minotauros (Monster, Erde): gleiches Reich
    expect(validatePlay(s, 0, { champion: "C3", support: "E3" })).toBeNull();
    // Eros (Himmel, Gott) kann Pan (Erde, Gott) verstärken; aber Pegasus (Himmel, Kreatur) nicht Pan
    const t = setup({ hands: [["C3", "G1"], ["C4"]], arena: "wagenrennen" });
    expect(validatePlay(t, 0, { champion: "C3", support: "G1" })).toMatch(/Reich/);
  });

  it("höherer Wert gewinnt die Arena, Verstärkung gibt +10", () => {
    // Wagenrennen = Tempo. Pan 85 + Minotauros-Verstärkung 10 = 95 gegen Pegasus 97
    const s = play(setup({ hands: [["C3", "E3"], ["G1"]], arena: "wagenrennen" }), { champion: "C3", support: "E3" }, { champion: "G1" });
    expect(last(s).sides[0].value).toBe(95);
    expect(last(s).sides[1].value).toBe(97);
    expect(last(s).winner).toBe(1);
    expect(s.players[1].laurels).toBe(1);
    expect(s.players[0].discard).toEqual(expect.arrayContaining(["C3", "E3"]));
  });

  it("Gleichstand erhöht den Einsatz der nächsten Arena", () => {
    // Pan und Eros haben Tempo 85
    let s = setup({ hands: [["C3", "G1"], ["C4", "E3"]], arena: "wagenrennen", arenaDeck: ["wagenrennen"] });
    s = play(s, { champion: "C3" }, { champion: "C4" });
    expect(last(s).winner).toBeNull();
    expect(s.stake).toBe(2);
    s = play(s, { champion: "G1" }, { champion: "E3" });
    expect(last(s).winner).toBe(0);
    expect(s.players[0].laurels).toBe(2);
    expect(s.stake).toBe(1);
  });

  it("zieht nach jeder Runde auf 5 Karten nach", () => {
    const s = play(setup({ hands: [["C3", "G1", "E3", "H2", "G2"], ["C4", "B3", "G3", "H1", "G4"]], arena: "wagenrennen" }), { champion: "C3" }, { champion: "C4" });
    expect(s.players[0].hand).toHaveLength(5);
    expect(s.players[1].hand).toHaveLength(5);
  });

  it("4 Lorbeeren beenden das Spiel", () => {
    const s = play(setup({ hands: [["G1"], ["C3"]], arena: "wagenrennen", laurels: [3, 0] }), { champion: "G1" }, { champion: "C3" });
    expect(s.phase).toBe("gameOver");
    expect(s.result).toBe(0);
  });

  it("nach Runde 7 mit Gleichstand folgt die Entscheidungsrunde in den Olympischen Spielen", () => {
    const s = play(setup({ hands: [["C3", "G1"], ["C4", "E3"]], arena: "wagenrennen", round: 7, laurels: [2, 2] }), { champion: "C3" }, { champion: "C4" });
    expect(s.phase).toBe("play");
    expect(s.suddenDeath).toBe(true);
    expect(s.arena).toBe("olympische-spiele");
  });

  it("ohne bezahlbare Karte wird die billigste mit halbem Wert gespielt", () => {
    const s = setup({ hands: [["F4", "A1"], ["C3"]], arena: "wagenrennen", round: 1 });
    // Runde 1: 2 Ambrosia, beide kosten 4
    expect(validatePlay(s, 0, { champion: "F4" })).toBeNull();
    const r = play(s, { champion: "F4" }, { champion: "C3" });
    // Typhon Tempo 70 / 2 = 35 + Urgewalt 10
    expect(last(r).sides[0].value).toBe(45);
  });
});

describe("Fähigkeiten", () => {
  it("Zeus: Blitz gewinnt ohne Vergleich, nicht gegen Legendäre, einmal pro Partie", () => {
    let s = setup({ hands: [["A1", "C3"], ["G1", "F4"]], arena: "wagenrennen", arenaDeck: ["wagenrennen", "wagenrennen"] });
    s = play(s, { champion: "A1" }, { champion: "G1" });
    expect(last(s).winner).toBe(0);
    expect(last(s).events.join()).toMatch(/Blitz/);
    const t = play(setup({ hands: [["A1"], ["F4"]], arena: "olymp" }), { champion: "A1" }, { champion: "F4" });
    expect(last(t).events.join()).not.toMatch(/Blitz/);
  });

  it("Typhon +10, Herakles +5 je gegnerischem Lorbeer", () => {
    const s = play(setup({ hands: [["F4"], ["D1"]], arena: "troja", laurels: [2, 0] }), { champion: "F4" }, { champion: "D1" });
    expect(last(s).sides[0].value).toBe(94 + 10);
    expect(last(s).sides[1].value).toBe(99 + 5 + 10);
  });

  it("Poseidon: gegnerische Verstärkung zählt nicht", () => {
    const s = play(setup({ hands: [["A2"], ["C3", "E3"]], arena: "wagenrennen" }), { champion: "A2" }, { champion: "C3", support: "E3" });
    expect(last(s).sides[1].value).toBe(85);
    expect(last(s).sides[1].breakdown.some((b) => b.label.includes("Erdbeben") && b.amount === 0)).toBe(true);
  });

  it("Verstärkung zählt +10 und steht in der Wertrechnung", () => {
    const s = play(setup({ hands: [["C3", "B3"], ["E3"]], arena: "wagenrennen" }), { champion: "C3", support: "B3" }, { champion: "E3" });
    expect(last(s).sides[0].value).toBe(85 + 10);
    expect(last(s).sides[0].breakdown.map((b) => b.label)).toContain("Verstärkung Artemis");
  });

  it("Hades holt die teuerste Karte aus dem Ablagestapel", () => {
    const st = setup({ hands: [["A3"], ["C3"]], arena: "tartaros" });
    st.players[0].discard = ["C4", "F4"];
    const s = play(st, { champion: "A3" }, { champion: "C3" });
    expect(s.players[0].hand).toContain("F4");
  });

  it("Achilles +20 in Stärke-Arenen, verliert immer gegen Apollon", () => {
    const s = play(setup({ hands: [["D2"], ["F2"]], arena: "troja" }), { champion: "D2" }, { champion: "F2" });
    expect(last(s).sides[0].value).toBe(94 + 5 + 20);
    expect(last(s).winner).toBe(0);
    const t = play(setup({ hands: [["D2"], ["B2"]], arena: "troja" }), { champion: "D2" }, { champion: "B2" });
    expect(last(t).winner).toBe(1);
  });

  it("Odysseus tauscht gegen eine bessere Handkarte", () => {
    // Wagenrennen: Odysseus Tempo 60, Pegasus 97 (kostet 1)
    const s = play(setup({ hands: [["D3", "G1"], ["C3"]], arena: "wagenrennen" }), { champion: "D3" }, { champion: "C3" });
    expect(last(s).sides[0].champion).toBe("G1");
    expect(last(s).sides[0].swappedFrom).toBe("D3");
    expect(s.players[0].hand).toContain("D3");
    expect(s.players[0].used).toContain("D3");
  });

  it("Medusa −15, nicht gegen Perseus; Perseus blockiert Fähigkeiten", () => {
    const s = play(setup({ hands: [["E1"], ["C3"]], arena: "wagenrennen" }), { champion: "E1" }, { champion: "C3" });
    expect(last(s).sides[1].value).toBe(85 - 15);
    const t = play(setup({ hands: [["E1"], ["D4"]], arena: "wagenrennen" }), { champion: "E1" }, { champion: "D4" });
    expect(last(t).sides[1].value).toBe(86);
    const u = play(setup({ hands: [["F4"], ["D4"]], arena: "troja" }), { champion: "F4" }, { champion: "D4" });
    expect(last(u).sides[0].value).toBe(94);
  });

  it("Prometheus: bei Sieg +1 Ambrosia in der nächsten Runde", () => {
    const s = play(setup({ hands: [["F3"], ["C3"]], arena: "labyrinth" }), { champion: "F3" }, { champion: "C3" });
    expect(ambrosiaFor(s, 0)).toBe(6);
  });

  it("Hera −10 gegen Götter", () => {
    const s = play(setup({ hands: [["A4"], ["C4"]], arena: "hain" }), { champion: "A4" }, { champion: "C4" });
    expect(last(s).sides[1].value).toBe(70);
  });

  it("Athene zeigt die nächsten 2 Arenen", () => {
    const s = play(setup({ hands: [["B1"], ["C3"]], arena: "labyrinth", arenaDeck: ["olymp", "tartaros", "styx"] }), { champion: "B1" }, { champion: "C3" });
    expect(s.arena).toBe("olymp");
    expect(s.players[0].knownArenas).toContain("tartaros");
  });

  it("Apollon +10 in Ruhm-Arenen, Ares +15 nach verlorener Arena", () => {
    const s = play(setup({ hands: [["B2"], ["C3"]], arena: "olympische-spiele" }), { champion: "B2" }, { champion: "C3" });
    expect(last(s).sides[0].value).toBe(88);
    const st = setup({ hands: [["B4"], ["C3"]], arena: "troja" });
    st.players[0].lostLast = true;
    const t = play(st, { champion: "B4" }, { champion: "C3" });
    expect(last(t).sides[0].value).toBe(105);
  });

  it("Hermes zieht eine Karte", () => {
    const s = play(setup({ hands: [["C1", "G1"], ["C3"]], arena: "wagenrennen" }), { champion: "C1" }, { champion: "C3" });
    // nach dem Nachziehen wieder 5, aber eine Karte mehr gezogen als ausgespielt
    expect(s.players[0].hand).toHaveLength(5);
    expect(last(s).events.join()).toMatch(/Götterbote/);
  });

  it("Hydra kehrt bei Niederlage auf die Hand zurück", () => {
    const s = play(setup({ hands: [["E2"], ["G1"]], arena: "wagenrennen" }), { champion: "E2" }, { champion: "G1" });
    expect(last(s).winner).toBe(1);
    expect(s.players[0].hand).toContain("E2");
  });

  it("Kerberos gewinnt Gleichstand", () => {
    // Kerberos Stärke 82, Ares-Verstärkung? Nein: Tempo 66 vs. ... Schrecken 94 vs. Kerberos? Nutze Ruhm 72 gegen Hermes? Hermes Ruhm 76.
    // Kerberos Ruhm 72, Ares Ruhm 72
    const s = play(setup({ hands: [["E4"], ["B4"]], arena: "olympische-spiele" }), { champion: "E4" }, { champion: "B4" });
    expect(last(s).winner).toBe(0);
  });

  it("Atlas als Verstärkung gibt +20", () => {
    // Prometheus (Titan, Erde) + Atlas (Titan, Himmel): gleiche Klasse; Runde 4: 5 Ambrosia (3 + 2)
    const s = play(setup({ hands: [["F3", "F2"], ["C3"]], arena: "labyrinth" }), { champion: "F3", support: "F2" }, { champion: "C3" });
    expect(last(s).sides[0].value).toBe(94 + 20);
  });

  it("Kronos lässt den Gegner eine Handkarte abwerfen", () => {
    const s = play(setup({ hands: [["F1"], ["C3", "G1", "E3"]], arena: "troja" }), { champion: "F1" }, { champion: "C3" });
    expect(last(s).events.join()).toMatch(/Zeitenschlinger/);
    expect(s.players[1].discard.length).toBe(2);
  });

  it("Hekate deckt eine neue Arena auf, wenn sie verlieren würde", () => {
    // Ringen: Hekate Stärke 35 gegen Minotauros 92; neue Arena Hain (Magie): Hekate 96 gegen 5
    const s = play(setup({ hands: [["H3"], ["E3"]], arena: "troja", arenaDeck: ["hain", "olymp"] }), { champion: "H3" }, { champion: "E3" });
    expect(last(s).arena).toBe("hain");
    expect(last(s).winner).toBe(0);
  });
});

describe("KI und Simulation", () => {
  it("die KI spielt immer gültige Züge", () => {
    const s = setup({ hands: [["A1", "C3", "F2", "F3", "E3"], ["C4", "B3", "G3", "H1", "G4"]], arena: "labyrinth", round: 2 });
    for (const lvl of ["lehrling", "held"] as const) {
      expect(validatePlay(s, 0, aiPlay(s, 0, lvl))).toBeNull();
    }
  });

  it("Partien zwischen Startdecks enden und sind nicht einseitig", () => {
    const [a, b, c] = STARTER_DECKS.map((d) => d.cards);
    for (const [x, y] of [
      [a, b],
      [b, c],
      [a, c],
    ]) {
      const r = simulateDuel(x, y, "held", "held", 400);
      const rate = r.winsA / r.games;
      expect(rate).toBeGreaterThan(0.3);
      expect(rate).toBeLessThan(0.7);
    }
  });

  it("Held schlägt Lehrling meistens", () => {
    const deck = STARTER_DECKS[0].cards;
    const r = simulateDuel(deck, deck, "held", "lehrling", 400);
    expect(r.winsA / r.games).toBeGreaterThan(0.55);
  });

  it("Ein Schauplatz gilt zwei Runden, dann wechselt er", () => {
    let s = newDuel({ seed: 9, players: [{ name: "A", kind: "ai", deck: STARTER_DECKS[0].cards }, { name: "B", kind: "ai", deck: STARTER_DECKS[1].cards }] });
    if (s.phase === "mulligan") s = mulligan(s, 0, []);
    if (s.phase === "mulligan") s = mulligan(s, 1, []);
    const arenas: string[] = [s.arena];
    for (let i = 0; i < 4 && s.phase !== "gameOver"; i++) {
      s = playRound(s, [aiPlay(s, 0, "held"), aiPlay(s, 1, "held")]);
      arenas.push(s.arena);
    }
    expect(arenas[1]).toBe(arenas[0]);
    expect(arenas[2]).not.toBe(arenas[1]);
    if (arenas.length > 3) expect(arenas[3]).toBe(arenas[2]);
  });

  it("Verbrauchsregel: gespielte Karten kommen im selben Duell nicht zurück", () => {
    for (let seed = 1; seed <= 20; seed++) {
      let s = newDuel({ seed, noReshuffle: true, players: [{ name: "A", kind: "ai", deck: STARTER_DECKS[0].cards }, { name: "B", kind: "ai", deck: STARTER_DECKS[1].cards }] });
      if (s.phase === "mulligan") s = mulligan(s, 0, []);
      while (s.phase !== "gameOver") {
        s = playRound(s, [aiPlay(s, 0, "held"), aiPlay(s, 1, "held")]);
        for (const p of s.players) {
          if (p.discard.length && p.hand.length > 0) {
            const inPlay = new Set([...p.deck, ...p.hand]);
            expect(p.discard.some((id) => inPlay.has(id))).toBe(false);
          }
        }
      }
    }
  });

  it("Gegenstände: Nektar, Schmiedefeuer, Ölzweig, Götterschild, Verbrauch", () => {
    const mk = (item: string | null, itemB: string | null = null, champA = "C3", champB = "C3") => {
      const s = setup({ hands: [[champA], [champB]], arena: "wagenrennen" });
      s.players[0].items = item ? [item, "amphore"] : [];
      s.players[1].items = itemB ? [itemB] : [];
      return play(s, { champion: champA, item }, { champion: champB, item: itemB });
    };
    // Gleichstand ohne Gegenstand
    expect(last(mk(null)).winner).toBeNull();
    // Nektar +15
    const n = mk("nektar");
    expect(last(n).winner).toBe(0);
    expect(last(n).sides[0].value - last(n).sides[1].value).toBe(15);
    expect(n.players[0].items).toEqual(["amphore"]);
    // Schmiedefeuer wirkt nur bei gewöhnlichen Karten
    expect(cost("C3")).toBe(1);
    expect(last(mk("schmiedefeuer")).sides[0].value - last(mk(null)).sides[0].value).toBe(30);
    expect(last(mk("schmiedefeuer", null, "E1", "C3")).sides[0].breakdown.some((b) => b.label === "Schmiedefeuer")).toBe(false);
    // Ölzweig gewinnt den Gleichstand, beide Ölzweige heben sich auf
    expect(last(mk("oelzweig")).winner).toBe(0);
    expect(last(mk("oelzweig", "oelzweig")).winner).toBeNull();
    // Götterschild blockiert die Fähigkeit des Gegners (Medusa)
    const noShield = mk(null, null, "E1", "C3");
    expect(last(noShield).sides[1].breakdown.some((b) => b.label === "Versteinernder Blick")).toBe(true);
    const shield = mk(null, "schild", "E1", "C3");
    expect(last(shield).sides[1].breakdown.some((b) => b.label === "Versteinernder Blick")).toBe(false);
    expect(shield.players[1].items).toEqual([]);
    // Unbekannter Gegenstand wird abgelehnt
    const bad = setup({ hands: [["C3"], ["C3"]], arena: "wagenrennen" });
    expect(() => play(bad, { champion: "C3", item: "nektar" }, { champion: "C3" })).toThrow();
  });
});
