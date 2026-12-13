import { describe, expect, it } from "vitest";
import { aiPlay } from "../duel/ai";
import { mulligan, playRound, type DuelState } from "../duel/engine";
import {
  LAYERS,
  HEROES,
  FORGE_BASE,
  forgePrice,
  ACTS,
  nextAct,
  bossOf,
  backToPick,
  applyUpgrade,
  cancelUpgrade,
  rollVariant,
  variantPrice,
  chooseStartArtifact,
  finishFight,
  harbor,
  leaveMarket,
  marketBuy,
  PRICES,
  newRun,
  nodeById,
  pickCard,
  reachable,
  resolveEvent,
  takeReward,
  travel,
  updateFight,
  type RunState,
} from "./run";

function autoFight(d: DuelState): DuelState {
  let s = d;
  if (s.phase === "mulligan") s = mulligan(s, 0, []);
  while (s.phase !== "gameOver") s = playRound(s, [aiPlay(s, 0, "held"), aiPlay(s, 1, s.players[1].aiLevel ?? "held")]);
  return s;
}

/** Spielt einen Lauf automatisch, wählt immer die erste Option. */
function autoRun(seed: number): RunState {
  let r = newRun(seed);
  r = chooseStartArtifact(r, (r.phase as { options: string[] }).options[0]);
  for (let guard = 0; guard < 400; guard++) {
    const ph = r.phase;
    if (ph.kind === "dead" || ph.kind === "victory") return r;
    if (ph.kind === "map") r = travel(r, reachable(r)[0]);
    else if (ph.kind === "fight") r = finishFight(updateFight(r, autoFight(ph.duel)));
    else if (ph.kind === "reward") r = takeReward(r, ph.cards[0] ?? null);
    else if (ph.kind === "event") r = resolveEvent(r, 0);
    else if (ph.kind === "harbor") r = harbor(r, "heal");
    else if (ph.kind === "market") {
      const buy = ph.cards.find((c) => !c.sold && c.price <= r.drachmen);
      r = leaveMarket(buy ? marketBuy(r, { card: buy.id }) : r);
    }
    else if (ph.kind === "pickCard") r = pickCard(r, (ph.cards ?? r.deck).find((c) => c !== r.hero) ?? null);
    else if (ph.kind === "upgrade") r = applyUpgrade(r, { stat: "cunning" });
    else if (ph.kind === "actEnd") r = nextAct(r);
    else r = chooseStartArtifact(r, (ph as { options: string[] }).options[0]);
  }
  throw new Error("Lauf endet nicht");
}

describe("Odyssee", () => {
  it("erzeugt eine Seekarte mit erreichbaren Stationen bis zum Boss", () => {
    const r = newRun(7);
    expect(r.map).toHaveLength(LAYERS);
    expect(r.map[0].every((n) => n.type === "kampf")).toBe(true);
    expect(r.map[LAYERS - 1].some((n) => n.type === "hafen")).toBe(true);
    for (let l = 0; l < LAYERS - 1; l++) for (const n of r.map[l]) expect(n.next.length).toBeGreaterThan(0);
    expect(newRun(7).map).toEqual(r.map);
  });

  it("Start-Artefakt wird übernommen und erste Stationen sind wählbar", () => {
    let r = newRun(3);
    expect(r.phase.kind).toBe("start");
    const a = (r.phase as { options: string[] }).options[1];
    r = chooseStartArtifact(r, a);
    expect(r.artifacts).toEqual([a]);
    expect(reachable(r)).toEqual(["0-0", "0-1", "0-2"]);
    r = travel(r, "0-1");
    expect(r.phase.kind).toBe("fight");
    expect(() => travel(r, "0-2")).toThrow();
  });

  it("Kampf kostet Leben je verlorener Arena, Belohnung erweitert das Deck", () => {
    let r = chooseStartArtifact(newRun(11), newRun(11).phase.kind === "start" ? (newRun(11).phase as { options: string[] }).options[0] : "");
    r = travel(r, "0-0");
    const ph = r.phase as { duel: DuelState };
    const done = autoFight(ph.duel);
    r = finishFight(updateFight(r, done));
    const lost = done.log.filter((x) => x.winner === 1).length;
    const aigis = r.artifacts.includes("aigis") && lost > 0 ? 1 : 0;
    const expected = lost - aigis + (done.result === 0 ? 0 : 2);
    expect(10 - r.hp + (r.artifacts.includes("krug") && done.result === 0 && 10 - expected < 10 ? 1 : 0)).toBe(expected);
    if (r.phase.kind === "reward" && r.phase.cards.length) {
      const c = r.phase.cards[0];
      r = takeReward(r, c);
      expect(r.deck).toContain(c);
    }
  });

  it("Schmiede verbessert Werte und Kosten", () => {
    let r = chooseStartArtifact(newRun(5, "D3"), (newRun(5, "D3").phase as { options: string[] }).options[0]);
    r.phase = { kind: "pickCard", purpose: "upgrade", then: "map" };
    r = pickCard(r, "D3");
    r = applyUpgrade(r, { stat: "strength" });
    expect(r.mods.D3.stats?.strength).toBe(10);
    r.phase = { kind: "pickCard", purpose: "upgrade", then: "map" };
    r = applyUpgrade(pickCard(r, "D3"), { cost: true });
    expect(r.mods.D3.costDelta).toBe(-1);
  });

  it("Tempel entfernt Karten, aber nie den Helden", () => {
    let r = chooseStartArtifact(newRun(5, "D3"), (newRun(5, "D3").phase as { options: string[] }).options[0]);
    r.phase = { kind: "pickCard", purpose: "remove", then: "map" };
    expect(() => pickCard(r, "D3")).toThrow();
    r = pickCard(r, "C3");
    expect(r.deck).not.toContain("C3");
  });

  it("Markt: Kaufen kostet Drachmen, ohne Geld geht nichts", () => {
    let r = chooseStartArtifact(newRun(21, "D3"), (newRun(21, "D3").phase as { options: string[] }).options[0]);
    r.pos = "0-0";
    r.phase = { kind: "map" };
    r.map[1][0].type = "markt";
    r.map[0][0].next = [0];
    r = travel(r, "1-0");
    expect(r.phase.kind).toBe("market");
    const offer = (r.phase as { cards: { id: string; price: number }[] }).cards[0];
    expect(() => marketBuy(r, { card: offer.id })).toThrow();
    r.drachmen = 100;
    const before = r.deck.length;
    r = marketBuy(r, { card: offer.id });
    expect(r.drachmen).toBe(100 - offer.price);
    expect(r.deck).toHaveLength(before + 1);
    expect(() => marketBuy(r, { card: offer.id })).toThrow();
    r = marketBuy(r, { artifact: true });
    expect(r.artifacts.length).toBeGreaterThan(1);
  });

  it("Markt: Schmiede kaufen, abbrechen erstattet, danach zurück zum Markt", () => {
    let r = chooseStartArtifact(newRun(23), (newRun(23).phase as { options: string[] }).options[0]);
    r.map[1][0].type = "markt";
    r.pos = "0-0";
    r.phase = { kind: "map" };
    r = travel(r, "1-0");
    r.drachmen = 60;
    r = marketBuy(r, { forge: true });
    expect(r.drachmen).toBe(60);
    r = pickCard(r, "G2");
    r = cancelUpgrade(r);
    expect(r.drachmen).toBe(60);
    expect(r.phase.kind).toBe("market");
    r = marketBuy(r, { forge: true });
    r = pickCard(r, "G2");
    r = applyUpgrade(r, { stat: "magic" });
    expect(r.mods.G2.stats?.magic).toBe(10);
    expect(r.drachmen).toBe(60 - FORGE_BASE.gewoehnlich);
    expect(r.phase.kind).toBe("market");
    expect(() => marketBuy(r, { forge: true })).toThrow();
  });

  it("Schmiedepreis steigt mit Seltenheit und früheren Verbesserungen", () => {
    const r = newRun(4, "D3");
    expect(forgePrice(r, "D3")).toBeGreaterThan(forgePrice(r, "G2"));
    const before = forgePrice(r, "G2");
    r.mods.G2 = { stats: { magic: 10 } };
    expect(forgePrice(r, "G2")).toBe(before + 6);
  });

  it("Hafen: Verbessern ist eine einzige Aktion", () => {
    let r = chooseStartArtifact(newRun(11, "D3"), (newRun(11, "D3").phase as { options: string[] }).options[0]);
    r.phase = { kind: "harbor" };
    r = harbor(r, "upgrade");
    r = applyUpgrade(pickCard(r, "G2"), { stat: "magic" });
    expect(r.phase.kind).toBe("map");
  });

  it("Kartenvarianten: selten, ändern zwei Werte, abgenutzte lassen sich aufpolieren", () => {
    const r0 = newRun(5, "D3");
    const n = 4000;
    const counts = { foil: 0, worn: 0 };
    for (let i = 0; i < n; i++) {
      const v = rollVariant(r0);
      if (v) counts[v]++;
    }
    expect(counts.foil / n).toBeGreaterThan(0.03);
    expect(counts.foil / n).toBeLessThan(0.09);
    expect(counts.worn / n).toBeGreaterThan(0.06);
    expect(counts.worn / n).toBeLessThan(0.14);

    let r = chooseStartArtifact(newRun(31), (newRun(31).phase as { options: string[] }).options[0]);
    r.phase = { kind: "reward", cards: ["A1", "A2"], variants: { A1: "foil", A2: "worn" }, drachmen: 0, damage: 0, won: true, boss: false };
    r = takeReward(r, "A1");
    expect(r.mods.A1.variant).toBe("foil");
    expect(Object.values(r.mods.A1.vstats ?? {})).toEqual([8, 8]);
    r.phase = { kind: "reward", cards: ["A2"], variants: { A2: "worn" }, drachmen: 0, damage: 0, won: true, boss: false };
    r = takeReward(r, "A2");
    expect(Object.values(r.mods.A2.vstats ?? {})).toEqual([-8, -8]);
    r.phase = { kind: "upgrade", card: "A2" };
    r = applyUpgrade(r, { polish: true });
    expect(r.mods.A2.variant).toBeUndefined();
    expect(r.mods.A2.vstats).toBeUndefined();
    expect(variantPrice(40, "foil")).toBe(64);
    expect(variantPrice(40, "worn")).toBe(24);
    r.phase = { kind: "pickCard", purpose: "remove", then: "map" };
    r = pickCard(r, "A1");
    expect(r.mods.A1).toBeUndefined();
  });

  it("Markt: Gegenstände kaufen, höchstens drei, übrige bleiben nach dem Kampf", () => {
    let r = chooseStartArtifact(newRun(41), (newRun(41).phase as { options: string[] }).options[0]);
    r.map[1][0].type = "markt";
    r.pos = "0-0";
    r.phase = { kind: "map" };
    r = travel(r, "1-0");
    r.drachmen = 100;
    expect((r.phase as { item?: { price: number } }).item?.price).toBe(PRICES.item);
    r = marketBuy(r, { item: true });
    expect(r.items).toHaveLength(1);
    expect(r.drachmen).toBe(100 - PRICES.item);
    expect(() => marketBuy(r, { item: true })).toThrow();
    r.items = ["nektar", "oelzweig", "amphore"];
    if (r.phase.kind === "market" && r.phase.item) r.phase.item.sold = false;
    expect(() => marketBuy(r, { item: true })).toThrow();
  });

  it("Markt: Entfernen kehrt zum Markt zurück, Abbrechen erstattet das Geld", () => {
    let r = chooseStartArtifact(newRun(22), (newRun(22).phase as { options: string[] }).options[0]);
    r.map[1][0].type = "markt";
    r.pos = "0-0";
    r.phase = { kind: "map" };
    r = travel(r, "1-0");
    r.drachmen = 50;
    r = marketBuy(r, { remove: true });
    expect(r.drachmen).toBe(50 - PRICES.remove);
    r = pickCard(r, null);
    expect(r.drachmen).toBe(50);
    expect(r.phase.kind).toBe("market");
    r = marketBuy(r, { remove: true });
    r = pickCard(r, "C3");
    expect(r.deck).not.toContain("C3");
    expect(r.phase.kind).toBe("market");
    expect(r.drachmen).toBe(50 - PRICES.remove);
  });

  it("jede Seekarte hat einen Markt in den mittleren Schichten", () => {
    for (let i = 1; i <= 50; i++) {
      const r = newRun(i * 13);
      expect(r.map.slice(1, LAYERS - 1).some((row) => row.some((n) => n.type === "markt"))).toBe(true);
    }
  });

  it("Bosskampf nutzt die Zyklopenhöhle in Runde 3", () => {
    let r = chooseStartArtifact(newRun(9), (newRun(9).phase as { options: string[] }).options[0]);
    r.pos = `${LAYERS - 1}-0`;
    r = travel(r, "boss");
    const d = (r.phase as { duel: DuelState }).duel;
    expect(d.bossArena).toBe("kyklopenhoehle");
    expect(nodeById(r, "boss").type).toBe("boss");
    let s = mulligan(d, 0, []);
    s = playRound(s, [aiPlay(s, 0, "held"), aiPlay(s, 1, "held")]);
    if (s.phase !== "gameOver") s = playRound(s, [aiPlay(s, 0, "held"), aiPlay(s, 1, "held")]);
    if (s.phase !== "gameOver") expect(s.arena).toBe("kyklopenhoehle");
  });

  it("ganze Läufe enden mit Sieg oder Niederlage", () => {
    let wins = 0;
    const N = 60;
    for (let i = 1; i <= N; i++) {
      const r = autoRun(i * 101);
      expect(["dead", "victory"]).toContain(r.phase.kind);
      if (r.phase.kind === "victory") wins++;
    }
    // Ein guter Spieler soll den ersten Akt oft, aber nicht immer schaffen
    console.log(`Odyssee Akt 1: ${wins}/${N} Siege`);
    expect(wins).toBeGreaterThan(N * 0.3);
    expect(wins).toBeLessThan(N * 0.9);
  });
});

describe("Startheld und Zurück", () => {
  it("Der Startheld ist je Lauf zufällig, steht im Deck und bleibt dort", () => {
    const heroes = new Set<string>();
    for (let i = 1; i <= 40; i++) {
      const r = newRun(i * 31);
      heroes.add(r.hero);
      expect(r.deck).toContain(r.hero);
      expect(HEROES).toContain(r.hero);
    }
    expect(heroes.size).toBeGreaterThan(2);
  });

  it("Verbessern: andere Karte wählen, Rückerstattung bleibt erhalten", () => {
    let r = chooseStartArtifact(newRun(9, "D3"), (newRun(9, "D3").phase as { options: string[] }).options[0]);
    r.phase = { kind: "pickCard", purpose: "upgrade", then: "map" };
    r = pickCard(r, "C3");
    expect(r.phase.kind).toBe("upgrade");
    r = backToPick(r);
    expect(r.phase.kind).toBe("pickCard");
    r = pickCard(r, "G1");
    expect(r.phase.kind).toBe("upgrade");
  });
});

describe("Akt 2", () => {
  it("Nach dem Boss von Akt 1 beginnt Akt 2 mit neuer Karte und Kirke als Boss", () => {
    let r = chooseStartArtifact(newRun(3, "D3"), (newRun(3, "D3").phase as { options: string[] }).options[0]);
    r.hp = 3;
    r.phase = { kind: "actEnd" };
    r = nextAct(r);
    expect(r.act).toBe(2);
    expect(ACTS).toBe(2);
    expect(r.hp).toBe(7);
    expect(r.maxHp).toBe(11);
    expect(r.pos).toBeNull();
    expect(bossOf(r).name).toBe("Kirke");
    expect(r.phase.kind).toBe("start");
    const opts = (r.phase as { options: string[] }).options;
    expect(opts.some((o) => r.artifacts.includes(o))).toBe(false);
    r = chooseStartArtifact(r, opts[0]);
    expect(r.phase.kind).toBe("map");
  });
});
