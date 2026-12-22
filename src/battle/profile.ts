import { profileKey } from "../profiles";
import { createRng } from "../engine/rng";
import { getCard } from "../engine/cards";
import { BCARDS, MAX_LEVEL } from "./cards";
import { CHAPTERS, type Opponent } from "./chapters";
import type { DeckEntry } from "./engine";

export const DECK_SIZE = 12;
export const SAVE_BASE = "mythomania.schlacht.v1";
export const saveKey = () => profileKey(SAVE_BASE);
export const PACK_PRICE = 60;
/** Chance je gezogener Karte, foliiert zu sein. */
export const FOIL_CHANCE = 0.05;

export interface Owned {
  level: number;
  /** Überzählige Exemplare, die zum Aufleveln dienen. */
  dupes: number;
  /** Foliiert: die Karte hat dauerhaft bessere Basiswerte. */
  foil?: boolean;
}

export interface Profile {
  version: 1;
  rng: number;
  drachmen: number;
  collection: Record<string, Owned>;
  deck: string[];
  cleared: string[];
  /** Gegner, die in der Götterprüfung (mit Zusatzregel) besiegt wurden. Ältere Speicherstände ohne Feld: keine. */
  trials?: string[];
  wins: number;
  losses: number;
  /** Lehrkampf gewonnen oder übersprungen (ältere Speicherstände ohne Feld: nicht erledigt). */
  lehrkampf?: boolean;
}

export const STARTER_CARDS = ["B3", "C3", "G1", "G2", "G3", "H2", "E3", "H4", "B2", "H1", "C4", "D4", "B1", "C1", "G4", "C2"];
export const STARTER_DECK = ["B3", "C3", "G1", "G2", "G3", "H2", "E3", "H4", "B2", "H1", "C4", "D4"];

export function newProfile(seed: number): Profile {
  const collection: Record<string, Owned> = {};
  for (const id of STARTER_CARDS) collection[id] = { level: 1, dupes: 0 };
  return { version: 1, rng: seed >>> 0, drachmen: 50, collection, deck: STARTER_DECK.slice(), cleared: [], trials: [], wins: 0, losses: 0 };
}

const clone = (p: Profile): Profile => structuredClone(p);

function rand(p: Profile): number {
  const v = createRng(p.rng)();
  p.rng = (p.rng + 0x9e3779b9) >>> 0;
  return v;
}

export const deckEntries = (p: Profile): DeckEntry[] => p.deck.map((id) => ({ id, level: p.collection[id]?.level ?? 1, foil: !!p.collection[id]?.foil }));

// ---------- Leveln ----------
export const LEVEL_DUPES = [1, 2, 3, 4];
export const LEVEL_COST = [20, 40, 70, 110];

export function levelUpInfo(p: Profile, id: string): { dupes: number; cost: number; can: boolean; max: boolean } {
  const o = p.collection[id];
  if (!o || o.level >= MAX_LEVEL) return { dupes: 0, cost: 0, can: false, max: !!o };
  const dupes = LEVEL_DUPES[o.level - 1];
  const cost = LEVEL_COST[o.level - 1];
  return { dupes, cost, can: o.dupes >= dupes && p.drachmen >= cost, max: false };
}

export function levelUp(state: Profile, id: string): Profile {
  const p = clone(state);
  const info = levelUpInfo(p, id);
  if (!info.can) throw new Error("Aufleveln nicht möglich.");
  p.drachmen -= info.cost;
  p.collection[id].dupes -= info.dupes;
  p.collection[id].level += 1;
  return p;
}

// ---------- Deck ----------
export function toggleDeck(state: Profile, id: string): Profile {
  const p = clone(state);
  if (!p.collection[id]) throw new Error("Karte nicht in der Sammlung.");
  if (p.deck.includes(id)) p.deck = p.deck.filter((c) => c !== id);
  else {
    if (p.deck.length >= DECK_SIZE) throw new Error("Das Deck ist voll.");
    p.deck.push(id);
  }
  return p;
}

/** Ersetzt eine Karte im Deck an derselben Stelle durch eine andere Karte aus der Sammlung. */
export function replaceInDeck(state: Profile, oldId: string, newId: string): Profile {
  const p = clone(state);
  const i = p.deck.indexOf(oldId);
  if (i < 0) throw new Error("Die Karte ist nicht im Deck.");
  if (!p.collection[newId]) throw new Error("Karte nicht in der Sammlung.");
  if (p.deck.includes(newId)) throw new Error("Diese Karte ist schon im Deck.");
  p.deck[i] = newId;
  return p;
}

export const deckReady = (p: Profile) => p.deck.length === DECK_SIZE;

// ---------- Truhen ----------
const WEIGHTS = { gewoehnlich: 60, selten: 28, episch: 9, legendaer: 3 } as const;

export function drawCard(p: Profile): string {
  const total = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
  let r = rand(p) * total;
  let rarity: keyof typeof WEIGHTS = "gewoehnlich";
  for (const k of Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]) {
    r -= WEIGHTS[k];
    if (r <= 0) {
      rarity = k;
      break;
    }
  }
  const pool = BCARDS.filter((c) => getCard(c.id).rarity === rarity);
  const list = pool.length ? pool : BCARDS;
  return list[Math.floor(rand(p) * list.length)].id;
}

export interface PackCard {
  id: string;
  isNew: boolean;
  /** Foliiert gezogen (oder die Karte war es schon). */
  foil: boolean;
  /** Die Folie ist neu: die Karte war vorher nicht foliiert. */
  foilNew: boolean;
}

/** Legt eine Karte in die Sammlung (neu, doppelt oder foliert) und beschreibt den Fund. */
function give(p: Profile, id: string, foil: boolean): PackCard {
  const have = p.collection[id];
  if (have) have.dupes += 1;
  else p.collection[id] = { level: 1, dupes: 0 };
  const foilNew = foil && !p.collection[id].foil;
  if (foil) p.collection[id].foil = true;
  return { id, isNew: !have, foil: !!p.collection[id].foil, foilNew };
}

/** Öffnet n Truhen mit je 3 Karten. */
export function openPacks(state: Profile, n: number): { profile: Profile; cards: PackCard[] } {
  const p = clone(state);
  const cards: PackCard[] = [];
  for (let i = 0; i < n * 3; i++) {
    const id = drawCard(p);
    cards.push(give(p, id, rand(p) < FOIL_CHANCE));
  }
  return { profile: p, cards };
}

export function buyPack(state: Profile): { profile: Profile; cards: PackCard[] } {
  if (state.drachmen < PACK_PRICE) throw new Error("Zu wenig Drachmen.");
  const p = clone(state);
  p.drachmen -= PACK_PRICE;
  return openPacks(p, 1);
}

// ---------- Gegnerleiter ----------
export const allOpponents = (): Opponent[] => CHAPTERS.flatMap((c) => c.opponents);

export function unlocked(p: Profile, id: string): boolean {
  const list = allOpponents();
  const i = list.findIndex((o) => o.id === id);
  return i === 0 || (i > 0 && p.cleared.includes(list[i - 1].id));
}

/** Der letzte Gegner jedes Kapitels ist sein Boss. */
export const isBoss = (o: Opponent): boolean => CHAPTERS.some((c) => c.opponents[c.opponents.length - 1]?.id === o.id);

export interface Reward {
  drachmen: number;
  first: boolean;
  cards: PackCard[];
}

/** Sieg in der Götterprüfung: einmalig Drachmen und eine Truhe, danach ein Drittel der Drachmen. */
function winTrial(state: Profile, o: Opponent): { profile: Profile; reward: Reward } {
  let p = clone(state);
  const trials = p.trials ?? [];
  const first = !trials.includes(o.id);
  p.wins += 1;
  let cards: PackCard[] = [];
  let drachmen: number;
  if (first) {
    p.trials = [...trials, o.id];
    drachmen = o.drachmen;
    const res = openPacks(p, 1);
    p = res.profile;
    cards = res.cards;
  } else {
    drachmen = Math.round(o.drachmen / 3);
  }
  p.drachmen += drachmen;
  return { profile: p, reward: { drachmen, first, cards } };
}

export function winBattle(state: Profile, o: Opponent, trial = false): { profile: Profile; reward: Reward } {
  if (trial) return winTrial(state, o);
  let p = clone(state);
  const first = !p.cleared.includes(o.id);
  p.wins += 1;
  let cards: PackCard[] = [];
  let drachmen: number;
  if (first) {
    p.cleared.push(o.id);
    drachmen = o.drachmen;
    const res = openPacks(p, o.packs);
    p = res.profile;
    cards = res.cards;
    // Kapitelboss: beim ersten Sieg gibt es garantiert eine foliierte Karte aus seinem Deck.
    if (isBoss(o)) {
      const pool = [...new Set(o.cards)];
      cards.push(give(p, pool[Math.floor(rand(p) * pool.length)], true));
    }
  } else {
    drachmen = Math.round(o.drachmen / 3);
    if (rand(p) < 0.3) {
      const id = drawCard(p);
      cards = [give(p, id, rand(p) < FOIL_CHANCE)];
    }
  }
  p.drachmen += drachmen;
  return { profile: p, reward: { drachmen, first, cards } };
}

/** Lehrkampf beendet: einmalige kleine Belohnung beim Sieg, beim Überspringen nur die Markierung. */
export function finishLehrkampf(state: Profile, won: boolean, reward: number): Profile {
  const p = clone(state);
  if (won && !p.lehrkampf) p.drachmen += reward;
  p.lehrkampf = true;
  return p;
}

export function loseBattle(state: Profile): Profile {
  const p = clone(state);
  p.losses += 1;
  p.drachmen += 8; // Trostpreis, damit man nie festhängt
  return p;
}

// ---------- Speichern ----------
export function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(saveKey(), JSON.stringify(p));
  } catch {
    /* Speicher voll oder gesperrt */
  }
}

export function loadProfile(): Profile | null {
  try {
    const raw = localStorage.getItem(saveKey());
    if (!raw) return null;
    const p = JSON.parse(raw) as Profile;
    if (p.version !== 1) return null;
    p.trials ??= [];
    return p;
  } catch {
    return null;
  }
}
