import { getCard } from "../engine/cards";
import type { AiLevel, Card, StatKey } from "../engine/types";
import { ARENAS, ARENA_BY_ID, COST, ITEMS, SUDDEN_DEATH_ARENA, type Arena } from "./data";

export const HAND_SIZE = 5;
export const LAURELS_TO_WIN = 4;
export const MAX_ROUNDS = 7;
export const MAX_AMBROSIA = 5;

export interface DuelPlayer {
  name: string;
  kind: "human" | "ai";
  aiLevel?: AiLevel;
  deck: string[];
  hand: string[];
  discard: string[];
  laurels: number;
  /** Karten-IDs, deren Einmal-Fähigkeit verbraucht ist. */
  used: string[];
  bonusAmbrosia: number;
  lostLast: boolean;
  mulliganDone: boolean;
  /** Arenen, die dieser Spieler im Voraus kennt (Athene). */
  knownArenas: string[];
  /** Kartenverbesserungen aus der Odyssee, nach Karten-ID. */
  mods?: Record<string, CardMod>;
  /** Artefakte aus der Odyssee. */
  artifacts?: string[];
  /** Verbrauchsgegenstände (Item-IDs). */
  items?: string[];
}

export type Variant = "worn" | "foil";

export interface CardMod {
  /** Verbesserungen aus der Schmiede. */
  stats?: Partial<Record<StatKey, number>>;
  costDelta?: number;
  /** Seltene Variante der Karte. */
  variant?: Variant;
  /** Wertänderung durch die Variante (getrennt von der Schmiede, damit Aufpolieren möglich ist). */
  vstats?: Partial<Record<StatKey, number>>;
}

/** Wendet Variante und Verbesserungen auf eine Basiskarte an. */
export function applyMod(base: Card, mod?: CardMod): Card {
  if (!mod) return base;
  const stats = { ...base.stats };
  for (const part of [mod.stats, mod.vstats]) {
    for (const [k, v] of Object.entries(part ?? {})) stats[k as StatKey] += v ?? 0;
  }
  return { ...base, stats, variant: mod.variant };
}

export interface Play {
  champion: string;
  support?: string | null;
  /** Gegenstand, der in dieser Runde an den Champion gelegt wird. */
  item?: string | null;
}

export interface SideResult {
  champion: string;
  support: string | null;
  /** Eingesetzter Gegenstand (Item-ID). */
  item?: string | null;
  /** Ursprünglicher Champion, falls Odysseus getauscht hat. */
  swappedFrom: string | null;
  value: number;
  breakdown: { label: string; amount: number; byOpponent?: string }[];
}

export interface RoundResult {
  round: number;
  arena: string;
  sides: [SideResult, SideResult];
  winner: 0 | 1 | null;
  laurelsWon: number;
  events: string[];
  /** Zu welchem Spieler die Fähigkeit hinter jedem Ereignis gehört (null: beide/keiner). */
  eventOwners?: (0 | 1 | null)[];
}

export interface DuelState {
  rng: number;
  round: number;
  arenaDeck: string[];
  arena: string;
  /** Lorbeeren, die die nächste entschiedene Runde bringt. */
  stake: number;
  suddenDeath: boolean;
  players: [DuelPlayer, DuelPlayer];
  phase: "mulligan" | "play" | "gameOver";
  result: 0 | 1 | null;
  /** Boss-Arena, die den zweiten Schauplatz (Runde 3 und 4) übernimmt (Odyssee). */
  bossArena?: string;
  /** Gespielte Karten bleiben für den Rest des Duells draußen (Heldenduell). */
  noReshuffle?: boolean;
  log: RoundResult[];
}

// ---------- Zufall (im Zustand gespeichert, damit alles reproduzierbar bleibt) ----------

function rand(s: DuelState): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffleInPlace<T>(s: DuelState, arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function clone(s: DuelState): DuelState {
  return structuredClone(s);
}

// ---------- Hilfsfunktionen ----------

export const cost = (id: string) => COST[getCard(id).rarity];

const has = (s: DuelState, p: number, artifact: string) => !!s.players[p].artifacts?.includes(artifact);

/** Karte aus Sicht eines Spielers, inklusive Verbesserungen. */
export function cardOf(s: DuelState, p: number, id: string): Card {
  return applyMod(getCard(id), s.players[p].mods?.[id]);
}

/** Kosten einer Karte für einen Spieler, inklusive Verbesserungen (mindestens 1). */
export function costOf(s: DuelState, p: number, id: string): number {
  return Math.max(1, cost(id) + (s.players[p].mods?.[id]?.costDelta ?? 0));
}

export function handSize(s: DuelState, p: number): number {
  return HAND_SIZE + (has(s, p, "fluegelschuhe") ? 1 : 0);
}

export function ambrosiaFor(s: DuelState, p: number): number {
  const vlies = s.round === 1 && has(s, p, "vlies") ? 1 : 0;
  return Math.min(s.round + 1, MAX_AMBROSIA) + s.players[p].bonusAmbrosia + vlies;
}

/** Artefakt-Boni für einen Champion in einer Arena. */
function artifactBonus(s: DuelState, p: number, arena: Arena): { label: string; amount: number }[] {
  const out: { label: string; amount: number }[] = [];
  if (arena.stat === "strength" && has(s, p, "bogen")) out.push({ label: "Bogen des Herakles", amount: 5 });
  if (arena.stat === "cunning" && has(s, p, "eule")) out.push({ label: "Eule der Athene", amount: 5 });
  return out;
}

export function currentArena(s: DuelState): Arena {
  return ARENA_BY_ID[s.arena];
}

export function canSupport(championId: string, supportId: string): boolean {
  if (championId === supportId) return false;
  const a = getCard(championId);
  const b = getCard(supportId);
  return a.realm === b.realm || a.class === b.class;
}

/** True, wenn keine Handkarte bezahlbar ist; dann muss die billigste Karte mit halbem Wert gespielt werden. */
export function mustPlayExhausted(s: DuelState, p: number): boolean {
  const amb = ambrosiaFor(s, p);
  return !s.players[p].hand.some((id) => costOf(s, p, id) <= amb);
}

export function validatePlay(s: DuelState, p: number, play: Play): string | null {
  const pl = s.players[p];
  if (!pl.hand.includes(play.champion)) return "Champion ist nicht auf der Hand.";
  const amb = ambrosiaFor(s, p);
  if (mustPlayExhausted(s, p)) {
    const cheapest = Math.min(...pl.hand.map((id) => costOf(s, p, id)));
    if (costOf(s, p, play.champion) !== cheapest) return "Ohne bezahlbare Karte muss die billigste gespielt werden.";
    if (play.support) return "Ohne bezahlbare Karte ist keine Verstärkung möglich.";
    return null;
  }
  if (play.item && !(pl.items ?? []).includes(play.item)) return "Gegenstand nicht vorhanden.";
  let total = costOf(s, p, play.champion);
  if (play.support) {
    if (!pl.hand.includes(play.support)) return "Verstärkung ist nicht auf der Hand.";
    if (!canSupport(play.champion, play.support)) return "Verstärkung braucht dasselbe Reich oder dieselbe Klasse.";
    total += costOf(s, p, play.support);
  }
  if (total > amb) return "Nicht genug Ambrosia.";
  return null;
}

function draw(s: DuelState, p: number, n: number) {
  const pl = s.players[p];
  for (let i = 0; i < n; i++) {
    if (pl.deck.length === 0) {
      if (pl.discard.length === 0) return;
      // Verbrauchsregel: gespielte Karten bleiben draußen, solange noch Handkarten da sind
      if (s.noReshuffle && pl.hand.length > 0) return;
      pl.deck = shuffleInPlace(s, pl.discard);
      pl.discard = [];
    }
    pl.hand.push(pl.deck.shift()!);
  }
}

/** Ein Schauplatz gilt für zwei Runden (1+2, 3+4, 5+6); danach wechselt er. */
export const SCENE_LENGTH = 2;
const sceneIndex = (round: number) => Math.ceil(round / SCENE_LENGTH);
/** Beginnt in dieser Runde ein neuer Schauplatz? */
export const startsScene = (round: number) => round % SCENE_LENGTH === 1;

function nextArena(s: DuelState) {
  if (s.bossArena && sceneIndex(s.round) === 2) {
    s.arena = s.bossArena;
    return;
  }
  if (s.arenaDeck.length === 0) s.arenaDeck = shuffleInPlace(s, ARENAS.map((a) => a.id));
  s.arena = s.arenaDeck.shift()!;
  if (ARENA_BY_ID[s.arena].revealsNext && s.arenaDeck.length === 0) {
    s.arenaDeck = shuffleInPlace(s, ARENAS.map((a) => a.id));
  }
}

// ---------- Spielstart ----------

export interface NewDuelConfig {
  seed: number;
  players: [
    PlayerConfig,
    PlayerConfig,
  ];
  bossArena?: string;
  /** Gespielte Karten werden im selben Duell nicht wieder gemischt (Heldenduell). */
  noReshuffle?: boolean;
  /** Anzahl zufälliger Gegenstände je Spieler, falls PlayerConfig.items fehlt. */
  itemsPerPlayer?: number;
}

export interface PlayerConfig {
  name: string;
  kind: "human" | "ai";
  aiLevel?: AiLevel;
  deck: string[];
  mods?: Record<string, CardMod>;
  artifacts?: string[];
  items?: string[];
}

export function newDuel(cfg: NewDuelConfig): DuelState {
  const s: DuelState = {
    rng: cfg.seed >>> 0,
    round: 1,
    arenaDeck: [],
    arena: "",
    stake: 1,
    suddenDeath: false,
    players: (cfg.players.map((p) => ({
      name: p.name,
      kind: p.kind,
      aiLevel: p.aiLevel,
      deck: p.deck.slice(),
      hand: [],
      discard: [],
      laurels: 0,
      used: [],
      bonusAmbrosia: 0,
      lostLast: false,
      mulliganDone: p.kind === "ai",
      knownArenas: [],
      mods: p.mods,
      artifacts: p.artifacts,
      items: p.items?.slice() ?? [],
    }))) as unknown as [DuelPlayer, DuelPlayer],
    phase: "mulligan",
    result: null,
    log: [],
    bossArena: cfg.bossArena,
    noReshuffle: cfg.noReshuffle,
  };
  s.arenaDeck = shuffleInPlace(s, ARENAS.map((a) => a.id));
  if (cfg.itemsPerPlayer) {
    for (const p of [0, 1]) {
      if (cfg.players[p].items) continue;
      s.players[p].items = shuffleInPlace(s, ITEMS.map((i) => i.id)).slice(0, cfg.itemsPerPlayer);
    }
  }
  for (const p of [0, 1]) {
    shuffleInPlace(s, s.players[p].deck);
    draw(s, p, handSize(s, p));
  }
  nextArena(s);
  if (s.players.every((p) => p.mulliganDone)) s.phase = "play";
  return s;
}

/** Einmaliges Neuziehen zu Spielbeginn: die genannten Karten zurückmischen und ersetzen. */
export function mulligan(state: DuelState, p: number, cards: string[]): DuelState {
  const s = clone(state);
  const pl = s.players[p];
  if (s.phase !== "mulligan" || pl.mulliganDone) throw new Error("Neuziehen ist nicht mehr möglich.");
  const back = cards.filter((c) => pl.hand.includes(c));
  pl.hand = pl.hand.filter((c) => !back.includes(c));
  pl.deck.push(...back);
  shuffleInPlace(s, pl.deck);
  draw(s, p, back.length);
  pl.mulliganDone = true;
  if (s.players.every((x) => x.mulliganDone)) s.phase = "play";
  return s;
}

// ---------- Wertberechnung ----------

interface Ctx {
  s: DuelState;
  arena: Arena;
  champs: [Card, Card];
  supports: [Card | null, Card | null];
  /** Gespielte, aber durch Poseidon aufgehobene Verstärkungen. */
  blocked: [Card | null, Card | null];
  /** Fähigkeiten des Champions sind aktiv (nicht durch Perseus blockiert). */
  active: [boolean, boolean];
  exhausted: [boolean, boolean];
  items: [string | null, string | null];
}

function sideValue(ctx: Ctx, p: 0 | 1): SideResult["breakdown"] {
  const o = (1 - p) as 0 | 1;
  const c = ctx.champs[p];
  const opp = ctx.champs[o];
  const b: SideResult["breakdown"] = [];
  let base = c.stats[ctx.arena.stat];
  if (ctx.exhausted[p]) base = Math.floor(base / 2);
  b.push({ label: ctx.exhausted[p] ? `${c.name} (erschöpft, halber Wert)` : c.name, amount: base });
  const arenaBonus = ctx.arena.bonus?.(c) ?? 0;
  if (arenaBonus) b.push({ label: ctx.arena.rule ?? "Arena", amount: arenaBonus });
  b.push(...artifactBonus(ctx.s, p, ctx.arena));
  const sup = ctx.supports[p];
  if (ctx.items[p] === "nektar") b.push({ label: "Nektar", amount: 15 });
  if (ctx.items[p] === "schmiedefeuer" && cost(c.id) === 1) b.push({ label: "Schmiedefeuer", amount: 30 });
  if (sup) b.push({ label: `Verstärkung ${sup.name}`, amount: sup.id === "F2" ? 20 : 10 });
  const blocked = ctx.blocked[p];
  if (blocked) b.push({ label: `Verstärkung ${blocked.name} (Erdbeben)`, amount: 0, byOpponent: "Poseidon" });
  // eigene Fähigkeiten
  if (ctx.active[p]) {
    if (c.id === "F4") b.push({ label: "Urgewalt", amount: 10 });
    if (c.id === "D1" && ctx.s.players[o].laurels > 0)
      b.push({ label: "Zwölf Arbeiten", amount: 5 * ctx.s.players[o].laurels });
    if (c.id === "D2" && ctx.arena.stat === "strength") b.push({ label: "Ferse (Stärke)", amount: 20 });
    if (c.id === "B2" && ctx.arena.stat === "fame") b.push({ label: "Sonnenpfeil", amount: 10 });
    if (c.id === "B4" && ctx.s.players[p].lostLast) b.push({ label: "Kriegsrausch", amount: 15 });
  }
  // gegnerische Fähigkeiten, die diesen Champion schwächen
  if (ctx.active[o]) {
    if (opp.id === "E1" && c.id !== "D4") b.push({ label: "Versteinernder Blick", amount: -15, byOpponent: opp.name });
    if (opp.id === "A4" && c.class === "gott") b.push({ label: "Eifersucht", amount: -10, byOpponent: opp.name });
  }
  return b;
}

const sum = (b: SideResult["breakdown"]) => b.reduce((t, x) => t + x.amount, 0);

/** Vergleich inkl. Sonderregeln. Liefert Gewinner oder null und ggf. ein Ereignis. */
function compare(ctx: Ctx, values: [number, number], events: string[], owners: (0 | 1 | null)[] = []): 0 | 1 | null {
  const [a, b] = ctx.champs;
  // Ferse: Achilles verliert immer gegen Apollon; Sonnenpfeil schlägt Achilles
  for (const p of [0, 1] as const) {
    const o = (1 - p) as 0 | 1;
    const me = ctx.champs[p];
    const them = ctx.champs[o];
    if (me.id === "B2" && them.id === "D2" && (ctx.active[p] || ctx.active[o])) {
      events.push("Sonnenpfeil: Apollon trifft Achilles an der Ferse."); owners.push(p);
      return p;
    }
  }
  if (values[0] > values[1]) return 0;
  if (values[1] > values[0]) return 1;
  // Ölzweig: gewinnt den Gleichstand (bei beiden: Gleichstand)
  if (ctx.items[0] === "oelzweig" && ctx.items[1] !== "oelzweig") {
    events.push("Ölzweig: Gewinnt den Gleichstand."); owners.push(0);
    return 0;
  }
  if (ctx.items[1] === "oelzweig" && ctx.items[0] !== "oelzweig") {
    events.push("Ölzweig: Gewinnt den Gleichstand."); owners.push(1);
    return 1;
  }
  // Kerberos gewinnt Gleichstand
  if (a.id === "E4" && ctx.active[0] && b.id !== "E4") {
    events.push("Torwächter: Kerberos gewinnt den Gleichstand."); owners.push(0);
    return 0;
  }
  if (b.id === "E4" && ctx.active[1] && a.id !== "E4") {
    events.push("Torwächter: Kerberos gewinnt den Gleichstand."); owners.push(1);
    return 1;
  }
  return null;
}

/** Wert eines möglichen Champions in einer Arena aus Sicht seines Besitzers (für KI und Odysseus). */
export function estimateValue(s: DuelState, p: number, championId: string, supportId?: string | null, arenaId?: string): number {
  const arena = ARENA_BY_ID[arenaId ?? s.arena];
  const c = cardOf(s, p, championId);
  let v = c.stats[arena.stat] + (arena.bonus?.(c) ?? 0);
  for (const x of artifactBonus(s, p, arena)) v += x.amount;
  if (supportId) v += supportId === "F2" ? 20 : 10;
  if (c.id === "F4") v += 10;
  if (c.id === "D1") v += 5 * s.players[1 - p].laurels;
  if (c.id === "D2" && arena.stat === "strength") v += 20;
  if (c.id === "B2" && arena.stat === "fame") v += 10;
  if (c.id === "B4" && s.players[p].lostLast) v += 15;
  return v;
}

// ---------- Runde auflösen ----------

export function playRound(state: DuelState, plays: [Play, Play]): DuelState {
  if (state.phase !== "play") throw new Error("Es kann gerade nicht gespielt werden.");
  for (const p of [0, 1] as const) {
    const err = validatePlay(state, p, plays[p]);
    if (err) throw new Error(`Spieler ${p + 1}: ${err}`);
  }
  const s = clone(state);
  const events: string[] = [];
  const owners: (0 | 1 | null)[] = [];
  const exhausted: [boolean, boolean] = [mustPlayExhausted(s, 0), mustPlayExhausted(s, 1)];
  const champIds: [string, string] = [plays[0].champion, plays[1].champion];
  const swappedFrom: [string | null, string | null] = [null, null];
  let supportIds: [string | null, string | null] = [plays[0].support ?? null, plays[1].support ?? null];

  // Karten aus der Hand nehmen, Gegenstände verbrauchen
  const itemIds: [string | null, string | null] = [plays[0].item ?? null, plays[1].item ?? null];
  for (const p of [0, 1] as const) {
    const pl = s.players[p];
    pl.hand = pl.hand.filter((id) => id !== champIds[p] && id !== supportIds[p]);
    if (itemIds[p]) {
      const items = pl.items ?? [];
      const i = items.indexOf(itemIds[p]!);
      if (i >= 0) items.splice(i, 1);
      pl.items = items;
    }
  }

  // Götterschild: blockiert die Fähigkeit des gegnerischen Champions
  const shield: [boolean, boolean] = [itemIds[0] === "schild", itemIds[1] === "schild"];
  const isActive = (): [boolean, boolean] => [champIds[1] !== "D4" && !shield[1], champIds[0] !== "D4" && !shield[0]];
  // Perseus blockiert die Fähigkeiten des gegnerischen Champions (auch gegen Perseus selbst).
  let active = isActive();
  if (champIds[0] === "D4" || champIds[1] === "D4") {
    events.push("Spiegelschild: Perseus blockiert die gegnerische Fähigkeit.");
    owners.push(champIds[0] === "D4" && champIds[1] === "D4" ? null : champIds[0] === "D4" ? 0 : 1);
  }
  for (const p of [0, 1] as const) {
    if (shield[p]) {
      events.push(`Götterschild: ${s.players[p].name} blockiert die gegnerische Fähigkeit.`);
      owners.push(p);
    }
  }

  const order: (0 | 1)[] = s.players[0].laurels <= s.players[1].laurels ? [0, 1] : [1, 0];

  // Odysseus: Tausch gegen bessere Handkarte mit höchstens gleichen Kosten
  for (const p of order) {
    if (champIds[p] !== "D3" || !active[p] || s.players[p].used.includes("D3") || exhausted[p]) continue;
    const pl = s.players[p];
    const candidates = pl.hand.filter((id) => costOf(s, p, id) <= costOf(s, p, "D3"));
    const current = estimateValue(s, p, "D3", supportIds[p]);
    let best: string | null = null;
    let bestVal = current;
    for (const id of candidates) {
      const sup = supportIds[p] && canSupport(id, supportIds[p]!) ? supportIds[p] : null;
      const v = estimateValue(s, p, id, sup);
      if (v > bestVal) {
        best = id;
        bestVal = v;
      }
    }
    if (best) {
      pl.used.push("D3");
      pl.hand = pl.hand.filter((id) => id !== best);
      pl.hand.push("D3");
      swappedFrom[p] = "D3";
      champIds[p] = best;
      if (supportIds[p] && !canSupport(best, supportIds[p]!)) {
        pl.hand.push(supportIds[p]!);
        supportIds[p] = null;
      }
      events.push(`Trojanisches Pferd: Odysseus tauscht gegen ${getCard(best).name}.`); owners.push(p);
      active = isActive();
    }
  }

  // Poseidon: gegnerische Verstärkung zählt nicht
  const supportCounts: [boolean, boolean] = [true, true];
  for (const p of order) {
    const o = (1 - p) as 0 | 1;
    if (champIds[p] === "A2" && active[p] && supportIds[o]) {
      supportCounts[o] = false;
      events.push(`Erdbeben: Die Verstärkung ${getCard(supportIds[o]!).name} zählt nicht.`); owners.push(p);
    }
  }

  // Hermes: 1 Karte ziehen
  for (const p of order) {
    if (champIds[p] === "C1" && active[p]) {
      draw(s, p, 1);
      events.push(`Götterbote: ${s.players[p].name} zieht eine Karte.`); owners.push(p);
    }
  }

  // Amphore: eine Karte nachziehen
  for (const p of order) {
    if (itemIds[p] === "amphore") {
      draw(s, p, 1);
      events.push(`Amphore: ${s.players[p].name} zieht eine Karte.`); owners.push(p);
    }
  }

  // Athene: die nächsten 2 Arenen sehen
  for (const p of order) {
    if (champIds[p] === "B1" && active[p]) {
      while (s.arenaDeck.length < 2) s.arenaDeck.push(...shuffleInPlace(s, ARENAS.map((a) => a.id)));
      s.players[p].knownArenas = s.arenaDeck.slice(0, 2);
      events.push(`Weitblick: ${s.players[p].name} sieht die nächsten 2 Arenen.`); owners.push(p);
    }
  }

  const buildCtx = (): Ctx => ({
    s,
    arena: ARENA_BY_ID[s.arena],
    champs: [cardOf(s, 0, champIds[0]), cardOf(s, 1, champIds[1])],
    supports: [
      supportIds[0] && supportCounts[0] ? cardOf(s, 0, supportIds[0]) : null,
      supportIds[1] && supportCounts[1] ? cardOf(s, 1, supportIds[1]) : null,
    ],
    blocked: [
      supportIds[0] && !supportCounts[0] ? cardOf(s, 0, supportIds[0]) : null,
      supportIds[1] && !supportCounts[1] ? cardOf(s, 1, supportIds[1]) : null,
    ],
    active,
    exhausted,
    items: itemIds,
  });

  let ctx = buildCtx();
  let breakdowns: [SideResult["breakdown"], SideResult["breakdown"]] = [sideValue(ctx, 0), sideValue(ctx, 1)];
  let values: [number, number] = [sum(breakdowns[0]), sum(breakdowns[1])];

  // Hekate: würde sie verlieren, neue Arena (einmal pro Partie)
  for (const p of order) {
    const o = (1 - p) as 0 | 1;
    if (champIds[p] !== "H3" || !active[p] || s.players[p].used.includes("H3")) continue;
    const probe: string[] = [];
    const w = compare(ctx, values, probe);
    if (w === o) {
      s.players[p].used.push("H3");
      const old = ARENA_BY_ID[s.arena].name;
      s.arenaDeck.push(s.arena);
      nextArena(s);
      events.push(`Wegkreuzung: Hekate verlässt ${old}, neue Arena ist ${ARENA_BY_ID[s.arena].name}.`); owners.push(p);
      ctx = buildCtx();
      breakdowns = [sideValue(ctx, 0), sideValue(ctx, 1)];
      values = [sum(breakdowns[0]), sum(breakdowns[1])];
    }
  }

  // Zeus: Blitz
  let winner: 0 | 1 | null | undefined;
  const zeus = ([0, 1] as const).filter(
    (p) => champIds[p] === "A1" && active[p] && !s.players[p].used.includes("A1"),
  );
  for (const p of zeus) {
    const o = (1 - p) as 0 | 1;
    if (getCard(champIds[o]).rarity === "legendaer") continue;
    s.players[p].used.push("A1");
    if (winner === undefined) {
      winner = p;
      events.push("Blitz: Zeus gewinnt die Arena ohne Vergleich."); owners.push(p);
    }
  }
  if (winner === undefined) winner = compare(ctx, values, events, owners);

  // Lorbeeren
  let laurelsWon = 0;
  if (winner === null) {
    s.stake += 1;
    events.push("Gleichstand: Die nächste Runde zählt mehr."); owners.push(null);
  } else {
    laurelsWon = s.stake;
    s.players[winner].laurels += s.stake;
    s.stake = 1;
  }

  // Karten ablegen (Hydra kehrt bei Niederlage zurück)
  for (const p of [0, 1] as const) {
    const pl = s.players[p];
    const lost = winner !== null && winner !== p;
    if (champIds[p] === "E2" && lost && active[p]) {
      pl.hand.push("E2");
      events.push("Nachwachsende Köpfe: Die Hydra kehrt auf die Hand zurück."); owners.push(p);
    } else {
      pl.discard.push(champIds[p]);
    }
    if (supportIds[p]) pl.discard.push(supportIds[p]!);
  }

  // Effekte bei Sieg
  if (winner !== null) {
    const w = winner;
    const l = (1 - w) as 0 | 1;
    if (champIds[w] === "F1" && active[w] && s.players[l].hand.length > 0) {
      const i = Math.floor(rand(s) * s.players[l].hand.length);
      const [gone] = s.players[l].hand.splice(i, 1);
      s.players[l].discard.push(gone);
      events.push(`Zeitenschlinger: ${s.players[l].name} wirft ${getCard(gone).name} ab.`); owners.push(w);
    }
    if (champIds[w] === "A3" && active[w]) {
      const pool = s.players[w].discard.filter((id) => id !== "A3");
      if (pool.length) {
        const best = pool.reduce((a, b) => (costOf(s, w, b) > costOf(s, w, a) ? b : a));
        s.players[w].discard = s.players[w].discard.filter((id) => id !== best);
        s.players[w].hand.push(best);
        events.push(`Herr der Toten: ${getCard(best).name} kehrt auf die Hand zurück.`); owners.push(w);
      }
    }
  }
  for (const p of [0, 1] as const) s.players[p].bonusAmbrosia = 0;
  if (winner !== null && champIds[winner] === "F3" && active[winner]) {
    s.players[winner].bonusAmbrosia = 1;
    events.push("Feuerraub: In der nächsten Runde +1 Ambrosia."); owners.push(winner);
  }

  for (const p of [0, 1] as const) {
    s.players[p].lostLast = winner !== null && winner !== p;
    s.players[p].knownArenas = s.players[p].knownArenas.filter((a) => a !== s.arena);
  }

  s.log.push({
    round: s.round,
    arena: s.arena,
    sides: [0, 1].map((p) => ({
      champion: champIds[p],
      support: supportIds[p],
      swappedFrom: swappedFrom[p],
      item: itemIds[p],
      value: values[p],
      breakdown: breakdowns[p],
    })) as [SideResult, SideResult],
    winner,
    laurelsWon,
    events,
    eventOwners: owners,
  });

  // Spielende
  const [l0, l1] = [s.players[0].laurels, s.players[1].laurels];
  if (l0 >= LAURELS_TO_WIN || l1 >= LAURELS_TO_WIN) {
    s.phase = "gameOver";
    s.result = l0 > l1 ? 0 : 1;
    return s;
  }
  if (s.round >= MAX_ROUNDS) {
    if (l0 !== l1) {
      s.phase = "gameOver";
      s.result = l0 > l1 ? 0 : 1;
      return s;
    }
    s.suddenDeath = true;
  }

  // Nachziehen, nächste Runde
  for (const p of [0, 1] as const) draw(s, p, Math.max(0, handSize(s, p) - s.players[p].hand.length));
  s.round += 1;
  if (s.suddenDeath) {
    s.arena = SUDDEN_DEATH_ARENA;
  } else if (startsScene(s.round)) {
    nextArena(s);
  }
  if (s.round > 30) {
    // Sicherheitsnetz gegen Endlosschleifen
    s.phase = "gameOver";
    s.result = l0 >= l1 ? 0 : 1;
  }
  return s;
}

/** Was ein Spieler über kommende Arenen weiß (Delphi für beide, Athene für den Besitzer). */
export function visibleUpcoming(s: DuelState, p: number): string[] {
  if (s.bossArena && sceneIndex(s.round) === 1) return [s.bossArena];
  const known = new Set(s.players[p].knownArenas);
  if (has(s, p, "ariadne") && s.arenaDeck[0]) known.add(s.arenaDeck[0]);
  if (ARENA_BY_ID[s.arena]?.revealsNext && s.arenaDeck[0]) known.add(s.arenaDeck[0]);
  return s.arenaDeck.filter((a) => known.has(a)).slice(0, 2);
}
