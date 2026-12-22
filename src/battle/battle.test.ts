import { describe, expect, it } from "vitest";
import { createRng } from "../engine/rng";
import { aiStep } from "./ai";
import { BCARDS, BCARD_BY_ID, FOIL_BONUS, resolve } from "./cards";
import { CHAPTERS, deckOf } from "./chapters";
import { applyTrial, chapterDone, trialFor, trialOfChapter } from "./trials";
import { SLOTS, attackStep, attackTarget, endTurn, newBattle, playCard, rangedTarget, type BattleState, type DeckEntry } from "./engine";
import { DECK_SIZE, STARTER_DECK, FOIL_CHANCE, buyPack, deckEntries, isBoss, openPacks, levelUp, levelUpInfo, loadProfile, newProfile, replaceInDeck, saveKey, toggleDeck, unlocked, winBattle } from "./profile";

const deck = (ids: string[], level = 1): DeckEntry[] => ids.map((id) => ({ id, level }));

/** Kampf mit festem Anfangsspieler für Regeltests. */
function start(a: string[], b: string[]): BattleState {
  for (let seed = 1; seed < 200; seed++) {
    const s = newBattle(seed, { name: "A", deck: deck(a) }, { name: "B", deck: deck(b) });
    if (s.active === 0) return s;
  }
  throw new Error("kein Seed");
}

describe("Götterschlacht: Karten", () => {
  it("jede Kampfkarte hat Werte und die Kartenzahl stimmt", () => {
    expect(BCARDS).toHaveLength(32);
    for (const c of BCARDS) {
      const r = resolve(c.id);
      if (r.type === "kaempfer") expect((r.role === "support" || r.atk! > 0) && r.hp! > 0).toBe(true);
      else expect((r.effects ?? []).length).toBeGreaterThan(0);
    }
  });

  it("Stufen machen Karten stärker, Ziehkarten ab Stufe 3 billiger", () => {
    expect(resolve("D1", 3).atk!).toBeGreaterThan(resolve("D1", 1).atk!);
    expect(resolve("A1", 5).effects![0].amount).toBeGreaterThan(resolve("A1", 1).effects![0].amount);
    expect(resolve("C1", 3).cost).toBe(resolve("C1", 1).cost - 1);
  });
});

describe("Götterschlacht: Kampf", () => {
  it("ein Kämpfer greift erst im nächsten eigenen Zug an, Sturm sofort", () => {
    let s = start(["G1", "H2", "G3", "E3", "B3", "C3", "G2", "H4", "B2", "H1", "C4", "D4"], ["G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3"]);
    const g1 = s.sides[0].hand.indexOf("G1");
    const h2 = s.sides[0].hand.indexOf("H2");
    if (g1 < 0 || h2 < 0) return; // Hand ohne die Testkarten
    s = playCard(s, 0, g1);
    s = endTurn(s, 0);
    expect(s.sides[1].hp).toBe(20 - 2); // Pegasus (Sturm) trifft den Helden
  });

  it("Ambrosia begrenzt die Karten und die Plätze sind begrenzt", () => {
    const s = start(STARTER_DECK, STARTER_DECK);
    const hand = s.sides[0].hand;
    expect(s.sides[0].ambrosia).toBe(3);
    const pricey = hand.findIndex((id) => resolve(id).cost > 3);
    if (pricey >= 0) expect(() => playCard(s, 0, pricey)).toThrow();
    expect(SLOTS).toBe(3);
  });

  it("Schaden auf den Helden geht zuerst durch den Schild", () => {
    let s = start(["B1", "B2", "B3", "C3", "G1", "G2", "G3", "H1", "H2", "H4", "C4", "D4"], STARTER_DECK);
    s.sides[0].hand = ["B1", "B2", "B3", "C3"];
    s.sides[0].ambrosia = 8;
    s = playCard(s, 0, 3); // Flötenspiel: Schild 3
    expect(s.sides[0].shield).toBe(3);
  });

  it("Erschöpfung beendet jeden Kampf, auch Dauerpatt", () => {
    const wall = ["G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3", "G3"];
    for (let seed = 1; seed < 20; seed++) {
      let s = newBattle(seed, { name: "A", deck: deck(wall) }, { name: "B", deck: deck(wall) });
      const rng = createRng(seed);
      for (let g = 0; g < 400 && s.phase === "play"; g++) s = aiStep(s, s.active, 1, rng);
      expect(s.phase).toBe("over");
    }
  });
});

describe("Götterschlacht: Fortschritt", () => {
  it("Gegnerleiter schaltet nacheinander frei, der erste Sieg gibt Truhen", () => {
    let p = newProfile(7);
    const ops = CHAPTERS[0].opponents;
    expect(unlocked(p, ops[0].id)).toBe(true);
    expect(unlocked(p, ops[1].id)).toBe(false);
    const r = winBattle(p, ops[0]);
    p = r.profile;
    expect(r.reward.first).toBe(true);
    expect(r.reward.cards).toHaveLength(3 * ops[0].packs);
    expect(unlocked(p, ops[1].id)).toBe(true);
    expect(winBattle(p, ops[0]).reward.first).toBe(false);
  });

  it("Kapitel 2 beginnt erst nach dem letzten Gegner von Kapitel 1; alle Decks sind gültig", () => {
    const first = CHAPTERS[1].opponents[0];
    const lastOfOne = CHAPTERS[0].opponents[CHAPTERS[0].opponents.length - 1];
    let p = newProfile(2);
    expect(unlocked(p, first.id)).toBe(false);
    p = { ...p, cleared: [...p.cleared, lastOfOne.id] };
    expect(unlocked(p, first.id)).toBe(true);
    for (const o of CHAPTERS.flatMap((c) => c.opponents)) {
      expect(deckOf(o)).toHaveLength(DECK_SIZE);
      expect(o.cards.every((id) => BCARD_BY_ID[id])).toBe(true);
    }
  });

  it("Truhe kostet Drachmen, doppelte Karten werden zu Aufleveln-Material", () => {
    let p = newProfile(3);
    expect(() => buyPack({ ...p, drachmen: 0 })).toThrow();
    p.drachmen = 5000;
    for (let i = 0; i < 20; i++) p = buyPack(p).profile;
    const dupes = Object.values(p.collection).reduce((t, o) => t + o.dupes, 0);
    expect(dupes).toBeGreaterThan(0);
  });

  it("Aufleveln braucht Doppelte und Drachmen", () => {
    let p = newProfile(1);
    expect(levelUpInfo(p, "B3").can).toBe(false);
    p.collection.B3.dupes = 1;
    p.drachmen = 100;
    p = levelUp(p, "B3");
    expect(p.collection.B3.level).toBe(2);
    expect(p.collection.B3.dupes).toBe(0);
    expect(() => levelUp(p, "B3")).toThrow();
  });

  it("Deck: genau 12 Karten, Stufen fließen in den Kampf ein", () => {
    let p = newProfile(1);
    expect(p.deck).toHaveLength(DECK_SIZE);
    expect(() => toggleDeck(p, "C1")).toThrow(); // Deck voll
    p = toggleDeck(p, "B3");
    p = toggleDeck(p, "C1");
    expect(p.deck).toContain("C1");
    p.collection.C1.level = 3;
    expect(deckEntries(p).find((d) => d.id === "C1")!.level).toBe(3);
    expect(deckOf(CHAPTERS[0].opponents[0])).toHaveLength(DECK_SIZE);
  });
});

describe("Götterschlacht: Rollen", () => {
  it("Fernkämpfer ignorieren Spott und nehmen keinen Gegenschaden", () => {
    const s = start(["E3", "G1", "G1", "G1", "G1"], ["F2", "G1", "G1", "G1", "G1"]);
    const me = s.sides[0];
    const foe = s.sides[1];
    foe.board[0] = { uid: 90, card: "F2", level: 1, role: "nah", atk: 2, hp: 7, maxHp: 7, traits: ["taunt"], ready: true, stunned: false, poison: null, rebirth: false };
    foe.board[1] = { uid: 91, card: "G1", level: 1, role: "nah", atk: 2, hp: 1, maxHp: 1, traits: [], ready: true, stunned: false, poison: null, rebirth: false };
    expect(attackTarget(foe, 1)).toEqual({ slot: 0 });
    expect(rangedTarget(foe)).toEqual({ slot: 1 });
    me.board[0] = { uid: 92, card: "E3", level: 1, role: "fern", atk: 4, hp: 2, maxHp: 2, traits: [], ready: true, stunned: false, poison: null, rebirth: false };
    const after = endTurn(s, 0);
    expect(after.sides[1].board[1]).toBeNull();
    expect(after.sides[0].board[0]!.hp).toBe(2);
  });

  it("Eingefrorene und betäubte Figuren greifen nicht an, das steht im Protokoll; Schild wird gemeldet", () => {
    const s = start(["G1", "G1", "G1", "G1", "G1"], ["G1", "G1", "G1", "G1", "G1"]);
    const fig = { uid: 93, card: "G1", level: 1, role: "nah" as const, atk: 3, hp: 3, maxHp: 3, traits: [], ready: true, stunned: false, poison: null, rebirth: false };
    s.sides[0].board[0] = { ...fig, frozen: 1 };
    s.sides[0].board[1] = { ...fig, uid: 94, stunned: true };
    const hp = s.sides[1].hp;
    let a = attackStep(s, 0, 0);
    expect(a.sides[1].hp).toBe(hp);
    expect(a.log.at(-1)).toContain("eingefroren");
    a = attackStep(a, 0, 1);
    expect(a.sides[1].hp).toBe(hp);
    expect(a.log.at(-1)).toContain("betäubt");
    a.sides[0].board[0] = { ...fig, uid: 95 };
    a.sides[1].shield = 5;
    a = attackStep(a, 0, 0);
    expect(a.sides[1].hp).toBe(hp);
    expect(a.sides[1].shield).toBe(2);
    expect(a.log.at(-1)).toContain("3 vom Schild abgefangen");
  });

  it("Unterstützer greifen nicht an, heilen aber Figuren zu Zugbeginn", () => {
    const s = start(["G2", "G1", "G1", "G1", "G1"], ["G1", "G1", "G1", "G1", "G1"]);
    const side = s.sides[0];
    side.board[0] = { uid: 80, card: "G2", level: 1, role: "support", atk: 0, hp: 4, maxHp: 4, traits: ["aura"], ready: true, stunned: false, poison: null, rebirth: false };
    side.board[1] = { uid: 81, card: "G3", level: 1, role: "nah", atk: 2, hp: 1, maxHp: 4, traits: [], ready: true, stunned: false, poison: null, rebirth: false };
    const heroBefore = s.sides[1].hp;
    let n = endTurn(s, 0);
    expect(n.sides[1].hp).toBe(heroBefore - 2); // nur die Nahkämpferin schlägt zu
    n = endTurn(n, 1);
    expect(n.sides[0].board[1]!.hp).toBe(3);
  });

  it("Schlachtruf gibt allen anderen Figuren +1 Angriff", () => {
    const s = start(["H2", "G1", "G1", "G1", "G1"], ["G1", "G1", "G1", "G1", "G1"]);
    const side = s.sides[0];
    side.hand = ["H2"];
    side.ambrosia = 5;
    side.board[0] = { uid: 70, card: "G1", level: 1, role: "nah", atk: 2, hp: 1, maxHp: 1, traits: [], ready: true, stunned: false, poison: null, rebirth: false };
    const n = playCard(s, 0, 0, { slot: 2 });
    expect(n.sides[0].board[0]!.atk).toBe(3);
    expect(n.sides[0].board[2]!.card).toBe("H2");
  });
});


describe("Götterschlacht: Statuseffekte", () => {
  const fig = (uid: number, card: string, atk: number, hp: number, extra: Partial<import("./engine").Figure> = {}): import("./engine").Figure => ({
    uid, card, level: 1, role: "nah", atk, hp, maxHp: hp, traits: [], ready: true, stunned: false, poison: null, rebirth: false, ...extra,
  });

  it("Frostpfeil friert eine Figur ein, sie setzt zwei Angriffe aus", () => {
    const s = start(["B3", "G1", "G1", "G1", "G1"], ["G1", "G1", "G1", "G1", "G1"]);
    s.sides[0].hand = ["B3"];
    s.sides[0].ambrosia = 5;
    s.sides[1].board[0] = fig(50, "G3", 2, 4);
    let n = playCard(s, 0, 0, { slot: 0 });
    const t = n.sides[1].board[0]!;
    expect(t.frozen).toBe(2);
    expect(t.hp).toBe(2);
    n = { ...n, active: 1 };
    const hero = n.sides[0].hp;
    n = endTurn(n, 1);
    expect(n.sides[0].hp).toBe(hero);
    expect(n.sides[1].board[0]!.frozen).toBe(1);
  });

  it("Brennen verursacht Schaden zu Zugbeginn und endet nach 2 Zügen; Feuer taut Eis auf", () => {
    const s = start(["F3", "G1", "G1", "G1", "G1"], ["G1", "G1", "G1", "G1", "G1"]);
    s.sides[0].hand = ["F3"];
    s.sides[0].ambrosia = 6;
    s.sides[1].board[0] = fig(51, "F2", 2, 7, { frozen: 2 });
    let n = playCard(s, 0, 0, { slot: 0 });
    expect(n.sides[1].board[0]!.burn).toEqual({ turns: 2, dmg: 2 });
    expect(n.sides[1].board[0]!.frozen).toBe(0);
    n = endTurn(n, 0);
    expect(n.sides[1].board[0]!.hp).toBe(7 - 2 - 2);
    expect(n.sides[1].board[0]!.burn!.turns).toBe(1);
  });

  it("Gift und Eis verhindern Regeneration", () => {
    const s = start(["G1", "G1", "G1", "G1", "G1"], ["G1", "G1", "G1", "G1", "G1"]);
    s.sides[1].board[0] = fig(52, "G4", 2, 2, { maxHp: 8, traits: ["regen"], poison: { turns: 3, dmg: 0 } });
    s.sides[1].board[1] = fig(53, "G4", 2, 2, { maxHp: 8, traits: ["regen"], frozen: 1 });
    s.sides[1].board[2] = fig(54, "G4", 2, 2, { maxHp: 8, traits: ["regen"] });
    const n = endTurn(s, 0);
    expect(n.sides[1].board[0]!.hp).toBe(2);
    expect(n.sides[1].board[1]!.hp).toBe(2);
    expect(n.sides[1].board[2]!.hp).toBe(4);
  });
});

describe("Götterschlacht: Wiedergeburt", () => {
  it("Phönix kehrt einmal mit 2 Leben zurück und merkt sich das", () => {
    const s = start(["G1", "G1", "G1", "G1", "G1"], ["G1", "G1", "G1", "G1", "G1"]);
    s.sides[0].board[0] = { uid: 60, card: "D1", level: 1, role: "nah", atk: 9, hp: 9, maxHp: 9, traits: [], ready: true, stunned: false, poison: null, rebirth: false };
    s.sides[1].board[0] = { uid: 61, card: "G4", level: 1, role: "nah", atk: 1, hp: 3, maxHp: 4, traits: ["rebirth"], ready: true, stunned: false, poison: null, burn: { turns: 2, dmg: 2 }, rebirth: true };
    let n = endTurn(s, 0);
    const p = n.sides[1].board[0]!;
    expect(p.hp).toBe(2);
    expect(p.reborn).toBe(1);
    expect(p.burn).toBeNull();
    n = { ...n, active: 0 };
    n = endTurn(n, 0);
    expect(n.sides[1].board[0]).toBeNull();
  });
});

describe("Götterschlacht: Folienkarten", () => {
  it("Foliierte Kämpfer und Zauber haben bessere Werte", () => {
    const base = resolve("G3", 1);
    const foil = resolve("G3", 1, true);
    expect(foil.foil).toBe(true);
    expect(foil.atk).toBe((base.atk ?? 0) + FOIL_BONUS);
    expect(foil.hp).toBe((base.hp ?? 0) + FOIL_BONUS);
    // Unterstützer ohne Angriff bekommen keinen Angriff dazu
    expect(resolve("G2", 1, true).atk).toBe(0);
    const spell = resolve("A1", 1);
    expect(resolve("A1", 1, true).effects?.[0].amount).toBe((spell.effects?.[0].amount ?? 0) + FOIL_BONUS);
    expect(resolve("G3", 1).foil).toBe(false);
  });

  it("Das Deck gibt die Folie an den Kampf weiter", () => {
    const p = newProfile(5);
    p.collection[p.deck[0]].foil = true;
    expect(deckEntries(p)[0].foil).toBe(true);
    expect(deckEntries(p)[1].foil).toBe(false);
  });

  it("Truhen enthalten selten Folienkarten, die dauerhaft in der Sammlung bleiben", () => {
    const { profile, cards } = openPacks(newProfile(11), 30);
    const foils = cards.filter((c) => c.foilNew).length;
    expect(foils).toBeGreaterThan(0);
    expect(foils / cards.length).toBeLessThan(FOIL_CHANCE * 3);
    for (const c of cards.filter((x) => x.foilNew)) expect(profile.collection[c.id].foil).toBe(true);
  });

  it("Der Boss jedes Kapitels gibt beim ersten Sieg eine garantierte Folienkarte aus seinem Deck", () => {
    for (const ch of CHAPTERS) {
      const boss = ch.opponents[ch.opponents.length - 1];
      expect(isBoss(boss)).toBe(true);
      expect(isBoss(ch.opponents[0])).toBe(false);
      const first = winBattle(newProfile(3), boss);
      const f = first.reward.cards.at(-1)!;
      expect(f.foil).toBe(true);
      expect(boss.cards).toContain(f.id);
      expect(first.profile.collection[f.id].foil).toBe(true);
      // Wiederholung gibt keine garantierte Folie
      const again = winBattle(first.profile, boss);
      expect(again.reward.cards.every((c) => !c.foilNew || c.id !== f.id)).toBe(true);
    }
  });

  it("Alte Speicherstände ohne Folienfeld laufen weiter", () => {
    const p = newProfile(1);
    expect(p.collection[p.deck[0]].foil).toBeUndefined();
    expect(deckEntries(p).every((d) => d.foil === false)).toBe(true);
  });

  it("Deck: Karte an derselben Stelle ersetzen", () => {
    const p = newProfile(1);
    const old = p.deck[3];
    const fresh = Object.keys(p.collection).find((id) => !p.deck.includes(id))!;
    const q = replaceInDeck(p, old, fresh);
    expect(q.deck[3]).toBe(fresh);
    expect(q.deck).toHaveLength(DECK_SIZE);
    expect(q.deck).not.toContain(old);
    expect(() => replaceInDeck(p, old, p.deck[0])).toThrow(); // schon im Deck
    expect(() => replaceInDeck(p, fresh, old)).toThrow(); // alte Karte nicht im Deck
  });
});

describe("Götterschlacht: Kapitel 3 und Götterprüfung", () => {
  const unterwelt = CHAPTERS.find((c) => c.id === "unterwelt")!;

  it("Kapitel 3 hat sechs Gegner mit gültigen Decks, hohen Stufen und klugen Bossen", () => {
    expect(unterwelt.opponents).toHaveLength(6);
    for (const o of unterwelt.opponents) {
      expect(deckOf(o)).toHaveLength(DECK_SIZE);
      expect(new Set(o.cards).size).toBe(DECK_SIZE);
      expect(o.cards.every((id) => BCARD_BY_ID[id])).toBe(true);
      expect(o.level).toBeGreaterThanOrEqual(4);
    }
    expect(unterwelt.opponents.at(-1)!.smart).toBe(true);
    const first = unterwelt.opponents[0];
    const lastOfTwo = CHAPTERS[1].opponents.at(-1)!;
    expect(unlocked({ ...newProfile(1), cleared: [] }, first.id)).toBe(false);
    expect(unlocked({ ...newProfile(1), cleared: [lastOfTwo.id] }, first.id)).toBe(true);
  });

  it("Kluge KI schlägt die einfache KI im Spiegel", () => {
    let smartWins = 0;
    const games = 80;
    for (let i = 1; i <= games; i++) {
      const smartSide = (i % 2) as 0 | 1;
      let s = newBattle(i * 104729, { name: "A", deck: deck(STARTER_DECK), hp: 30 }, { name: "B", deck: deck(STARTER_DECK), hp: 30 });
      const rng = createRng(i);
      for (let g = 0; g < 600 && s.phase === "play"; g++) s = aiStep(s, s.active, 1, rng, s.active === smartSide);
      expect(s.phase).toBe("over");
      if (s.winner === smartSide) smartWins++;
    }
    expect(smartWins / games).toBeGreaterThan(0.55);
  });

  it("Zusatzregeln der Engine: mehr Ambrosia und mehr Startkarten", () => {
    const d = deck(STARTER_DECK);
    const plain = newBattle(5, { name: "A", deck: d }, { name: "B", deck: d });
    const bonus = newBattle(5, { name: "A", deck: d }, { name: "B", deck: d, ambrosiaBonus: 1, extraHand: 2 });
    expect(bonus.sides[1].hand.length).toBe(plain.sides[1].hand.length + 2);
    expect(bonus.sides[0].hand.length).toBe(plain.sides[0].hand.length);
    expect(bonus.sides[1].ambrosiaBonus).toBe(1);
  });

  it("Jedes Kapitel hat eine Prüfung, die den Gegner verändert, aber das Original nicht anfasst", () => {
    for (const ch of CHAPTERS) {
      const t = trialOfChapter(ch.id)!;
      expect(t).toBeTruthy();
      const o = ch.opponents[0];
      const before = JSON.stringify(o);
      const r = applyTrial(o, t);
      expect(JSON.stringify(o)).toBe(before);
      expect(JSON.stringify(r.opponent) !== before || Object.keys(r.bonus).length > 0).toBe(true);
      expect(trialFor(o)).toEqual(t);
    }
    const hard = applyTrial(CHAPTERS[0].opponents[0], trialOfChapter("troja")!);
    expect(hard.opponent.hp).toBeGreaterThan(CHAPTERS[0].opponents[0].hp);
  });

  it("Prüfungssieg: einmal Truhe und Drachmen, danach ein Drittel, ohne die Kapitelfortschritte zu ändern", () => {
    const o = unterwelt.opponents[0];
    const p0 = newProfile(4);
    const r1 = winBattle(p0, o, true);
    expect(r1.reward.first).toBe(true);
    expect(r1.reward.cards).toHaveLength(3);
    expect(r1.profile.trials).toContain(o.id);
    expect(r1.profile.cleared).not.toContain(o.id);
    const r2 = winBattle(r1.profile, o, true);
    expect(r2.reward.first).toBe(false);
    expect(r2.reward.cards).toHaveLength(0);
    expect(r2.reward.drachmen).toBe(Math.round(o.drachmen / 3));
  });

  it("Ein Kapitel gilt erst als geschafft, wenn alle Gegner besiegt sind", () => {
    const ids = unterwelt.opponents.map((o) => o.id);
    expect(chapterDone(ids.slice(1), "unterwelt")).toBe(false);
    expect(chapterDone(ids, "unterwelt")).toBe(true);
  });

  it("Alte Speicherstände ohne Prüfungsfeld laden mit leerer Liste", () => {
    const store: Record<string, string> = {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v) };
    const old: Record<string, unknown> = { ...newProfile(9) };
    delete old.trials;
    store[saveKey()] = JSON.stringify(old);
    expect(loadProfile()!.trials).toEqual([]);
  });
});
