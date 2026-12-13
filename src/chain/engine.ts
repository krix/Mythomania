/**
 * Kampfkette (Testmodus): Ein Kampf besteht aus sechs Karten, die beide Seiten abwechselnd ausspielen.
 * Jede Karte antwortet auf die vorige und wird im Wert des jeweiligen Schauplatzes verglichen.
 */
import { ARENA_BY_ID, ARENAS } from "../duel/data";
import { createRng, shuffle } from "../engine/rng";
import { getCard } from "../engine/cards";

export type Side = 0 | 1;
export const PLAYS_PER_SIDE = 3;
export const TOTAL_PLAYS = PLAYS_PER_SIDE * 2;
export const HAND_SIZE = 5;
export const FIGHTS = 3;

export interface Comparison {
  arena: string;
  /** Wer antwortet und wer angespielt wurde. */
  responder: Side;
  values: [number, number];
  winner: Side | null;
}

export interface ChainState {
  rng: number;
  fight: number;
  starter: Side;
  piles: [string[], string[]];
  hands: [string[], string[]];
  arenas: string[];
  plays: { player: Side; card: string }[];
  comparisons: Comparison[];
  phase: "play" | "fightEnd" | "gameOver";
  /** Ergebnis jedes beendeten Kampfes. */
  fights: (Side | null)[];
  wins: [number, number];
  result?: Side | null;
}

export const arenaValue = (card: string, arenaId: string): number => {
  const a = ARENA_BY_ID[arenaId];
  const c = getCard(card);
  return c.stats[a.stat] + (a.bonus?.(c) ?? 0);
};

function rand(s: ChainState): number {
  const next = createRng(s.rng)();
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  return next;
}

function deal(s: ChainState): void {
  for (const p of [0, 1] as const) {
    s.hands[p] = s.piles[p].splice(0, HAND_SIZE);
  }
  const pool = ARENAS.map((a) => a.id);
  const arenas: string[] = [];
  while (arenas.length < TOTAL_PLAYS - 1) {
    const i = Math.floor(rand(s) * pool.length);
    arenas.push(pool.splice(i, 1)[0]);
  }
  s.arenas = arenas;
  s.plays = [];
  s.comparisons = [];
  s.phase = "play";
}

export function newChain(seed: number, deckA: string[], deckB: string[]): ChainState {
  const rng = createRng(seed);
  const s: ChainState = {
    rng: seed >>> 0,
    fight: 0,
    starter: rng() < 0.5 ? 0 : 1,
    piles: [shuffle(deckA, rng), shuffle(deckB, rng)],
    hands: [[], []],
    arenas: [],
    plays: [],
    comparisons: [],
    phase: "play",
    fights: [],
    wins: [0, 0],
  };
  deal(s);
  return s;
}

export const whoseTurn = (s: ChainState): Side => ((s.starter + s.plays.length) % 2) as Side;

export function hits(s: ChainState): [number, number] {
  const h: [number, number] = [0, 0];
  for (const c of s.comparisons) if (c.winner !== null) h[c.winner] += 1;
  return h;
}

/** Summe der Werte, die jede Seite in den Vergleichen erreicht hat (Tiebreak). */
export function sums(s: ChainState): [number, number] {
  const t: [number, number] = [0, 0];
  for (const c of s.comparisons) {
    t[0] += c.values[0];
    t[1] += c.values[1];
  }
  return t;
}

export function play(state: ChainState, card: string): ChainState {
  const s = structuredClone(state);
  if (s.phase !== "play") throw new Error("Kein Zug offen.");
  const p = whoseTurn(s);
  if (!s.hands[p].includes(card)) throw new Error("Karte nicht auf der Hand.");
  s.hands[p] = s.hands[p].filter((c) => c !== card);
  const t = s.plays.length;
  s.plays.push({ player: p, card });
  if (t >= 1) {
    const arena = s.arenas[t - 1];
    const prev = s.plays[t - 1];
    const vr = arenaValue(card, arena);
    const vt = arenaValue(prev.card, arena);
    const values: [number, number] = p === 0 ? [vr, vt] : [vt, vr];
    s.comparisons.push({ arena, responder: p, values, winner: vr === vt ? null : vr > vt ? p : prev.player });
  }
  if (s.plays.length === TOTAL_PLAYS) endFight(s);
  return s;
}

function endFight(s: ChainState): void {
  const h = hits(s);
  const sm = sums(s);
  let w: Side | null = h[0] === h[1] ? null : h[0] > h[1] ? 0 : 1;
  if (w === null && sm[0] !== sm[1]) w = sm[0] > sm[1] ? 0 : 1;
  s.fights.push(w);
  if (w !== null) s.wins[w] += 1;
  s.phase = "fightEnd";
  const left = FIGHTS - s.fights.length;
  const need = Math.floor(FIGHTS / 2) + 1;
  if (s.wins[0] >= need || s.wins[1] >= need || left === 0) {
    s.phase = "gameOver";
    s.result = s.wins[0] === s.wins[1] ? null : s.wins[0] > s.wins[1] ? 0 : 1;
  }
}

export function nextFight(state: ChainState): ChainState {
  const s = structuredClone(state);
  if (s.phase !== "fightEnd") throw new Error("Der Kampf läuft noch.");
  s.fight += 1;
  s.starter = (1 - s.starter) as Side;
  deal(s);
  return s;
}

/** Wahl der KI: Antwort knapp gewinnen, dabei den nächsten Schauplatz im Blick behalten. */
export function aiPick(s: ChainState, p: Side, level: "lehrling" | "held"): string {
  const hand = s.hands[p];
  if (level === "lehrling") {
    const probe = structuredClone(s);
    if (rand(probe) < 0.35) return hand[Math.floor(rand(probe) * hand.length)];
  }
  const t = s.plays.length;
  const target = t >= 1 ? s.plays[t - 1].card : null;
  let best = hand[0];
  let bestScore = -Infinity;
  for (const c of hand) {
    let score = 0;
    if (target) {
      const margin = arenaValue(c, s.arenas[t - 1]) - arenaValue(target, s.arenas[t - 1]);
      score += margin > 0 ? 100 - margin * 0.6 : margin * 0.3;
    } else {
      score += arenaValue(c, s.arenas[0]);
    }
    if (t < TOTAL_PLAYS - 1) score += 0.5 * arenaValue(c, s.arenas[t]);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}
