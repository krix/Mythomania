/**
 * Götterschlacht: rundenbasierter Kartenkampf. Reine Funktionen, mit Seed deterministisch.
 * Jede Seite hat einen Helden, 3 Plätze für Figuren, Ambrosia und ein Deck aus Karten mit Stufen.
 */
import { createRng, shuffle } from "../engine/rng";
import { resolve, type Resolved, type Trait } from "./cards";

export type Who = 0 | 1;
export const SLOTS = 3;
export const HAND_MAX = 7;
export const START_HAND = 4;
export const AMBROSIA_MAX = 8;
export const HERO_HP = 20;
/** Ab dieser Zugnummer pro Seite kostet jeder Zug Leben, mit jedem Zug mehr. */
export const FATIGUE_AFTER = 9;

export interface DeckEntry {
  id: string;
  level: number;
}

export interface Figure {
  uid: number;
  card: string;
  level: number;
  atk: number;
  hp: number;
  maxHp: number;
  traits: Trait[];
  ready: boolean;
  stunned: boolean;
  poison: { turns: number; dmg: number } | null;
  rebirth: boolean;
}

export interface Side {
  name: string;
  hp: number;
  maxHp: number;
  shield: number;
  poison: { turns: number; dmg: number } | null;
  ambrosia: number;
  turns: number;
  deck: string[];
  hand: string[];
  discard: string[];
  board: (Figure | null)[];
  levels: Record<string, number>;
}

export interface BattleState {
  rng: number;
  nextUid: number;
  active: Who;
  turn: number;
  sides: [Side, Side];
  phase: "play" | "over";
  winner: Who | null;
  log: string[];
}

export type Target = { hero: true } | { slot: number } | undefined;

function rnd(s: BattleState): number {
  const v = createRng(s.rng)();
  s.rng = (s.rng + 0x9e3779b9) >>> 0;
  return v;
}

function makeSide(name: string, deck: DeckEntry[], hp: number, rng: () => number): Side {
  const levels: Record<string, number> = {};
  for (const d of deck) levels[d.id] = d.level;
  return {
    name,
    hp,
    maxHp: hp,
    shield: 0,
    poison: null,
    ambrosia: 0,
    turns: 0,
    deck: shuffle(deck.map((d) => d.id), rng),
    hand: [],
    discard: [],
    board: Array.from({ length: SLOTS }, () => null),
    levels,
  };
}

export const lvl = (side: Side, id: string) => side.levels[id] ?? 1;
export const cardOf = (side: Side, id: string): Resolved => resolve(id, lvl(side, id));

function draw(s: BattleState, p: Who, n: number): void {
  const side = s.sides[p];
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0 && side.discard.length) {
      const rng = createRng(s.rng);
      s.rng = (s.rng + 0x9e3779b9) >>> 0;
      side.deck = shuffle(side.discard, rng);
      side.discard = [];
    }
    const id = side.deck.shift();
    if (id === undefined) return;
    if (side.hand.length >= HAND_MAX) side.discard.push(id);
    else side.hand.push(id);
  }
}

export function newBattle(
  seed: number,
  me: { name: string; deck: DeckEntry[]; hp?: number },
  foe: { name: string; deck: DeckEntry[]; hp?: number },
): BattleState {
  const rng = createRng(seed);
  const s: BattleState = {
    rng: (seed + 12345) >>> 0,
    nextUid: 1,
    active: 0,
    turn: 1,
    sides: [makeSide(me.name, me.deck, me.hp ?? HERO_HP, rng), makeSide(foe.name, foe.deck, foe.hp ?? HERO_HP, rng)],
    phase: "play",
    winner: null,
    log: [],
  };
  draw(s, 0, START_HAND);
  draw(s, 1, START_HAND);
  // Wer beginnt, entscheidet der Zufall: Der Beginner hat einen kleinen Vorteil
  beginTurn(s, rng() < 0.5 ? 0 : 1);
  return s;
}

const POISON_TURNS = 3;

function say(s: BattleState, text: string): void {
  s.log.push(text);
  if (s.log.length > 60) s.log.shift();
}

function kill(s: BattleState, p: Who): void {
  const side = s.sides[p];
  side.board.forEach((f, i) => {
    if (f && f.hp <= 0) {
      if (f.rebirth) {
        f.rebirth = false;
        f.hp = 2;
        f.poison = null;
        say(s, `${cardOf(side, f.card).name} kehrt aus der Asche zurück.`);
      } else {
        side.board[i] = null;
        side.discard.push(f.card);
        say(s, `${cardOf(side, f.card).name} fällt.`);
      }
    }
  });
}

function hurtHero(s: BattleState, p: Who, dmg: number): void {
  const side = s.sides[p];
  const absorbed = Math.min(side.shield, dmg);
  side.shield -= absorbed;
  side.hp -= dmg - absorbed;
  checkOver(s);
}

function checkOver(s: BattleState): void {
  if (s.phase === "over") return;
  const dead0 = s.sides[0].hp <= 0;
  const dead1 = s.sides[1].hp <= 0;
  if (dead0 || dead1) {
    s.phase = "over";
    s.winner = dead0 && dead1 ? (s.active === 0 ? 0 : 1) : dead1 ? 0 : 1;
  }
}

function beginTurn(s: BattleState, p: Who): void {
  const side = s.sides[p];
  s.active = p;
  side.turns += 1;
  side.ambrosia = Math.min(side.turns + 2, AMBROSIA_MAX);
  // Erschöpfung: lange Zermürbungskämpfe enden von allein
  if (side.turns > FATIGUE_AFTER) {
    const dmg = side.turns - FATIGUE_AFTER;
    hurtHero(s, p, dmg);
    say(s, `Erschöpfung trifft ${side.name}: ${dmg}.`);
    if (s.phase === "over") return;
  }
  // Gift
  if (side.poison) {
    hurtHero(s, p, side.poison.dmg);
    say(s, `Gift trifft ${side.name}: ${side.poison.dmg}.`);
    side.poison.turns -= 1;
    if (side.poison.turns <= 0) side.poison = null;
  }
  for (const f of side.board) {
    if (!f) continue;
    if (f.poison) {
      f.hp -= f.poison.dmg;
      f.poison.turns -= 1;
      if (f.poison.turns <= 0) f.poison = null;
    }
    if (f.traits.includes("regen") && f.hp > 0) f.hp = Math.min(f.maxHp, f.hp + 2);
    if (f.traits.includes("healer")) side.hp = Math.min(side.maxHp, side.hp + 1);
    f.ready = true;
  }
  kill(s, p);
  if (s.phase === "over") return;
  if (side.turns > 1) draw(s, p, 1);
}

function freeSlot(side: Side): number {
  return side.board.findIndex((f) => f === null);
}

export function canPlay(s: BattleState, p: Who, handIndex: number): string | null {
  if (s.phase !== "play" || s.active !== p) return "Nicht dein Zug.";
  const side = s.sides[p];
  const id = side.hand[handIndex];
  if (id === undefined) return "Keine Karte.";
  const c = cardOf(side, id);
  if (c.cost > side.ambrosia) return `Zu wenig Ambrosia (${c.cost}).`;
  if (c.type === "kaempfer" && freeSlot(side) < 0) return "Kein Platz auf dem Feld.";
  return null;
}

function applyEffects(s: BattleState, p: Who, c: Resolved, target: Target): void {
  const me = s.sides[p];
  const foe = s.sides[(1 - p) as Who];
  for (const e of c.effects ?? []) {
    switch (e.kind) {
      case "damage": {
        if (target && "slot" in target && foe.board[target.slot]) {
          foe.board[target.slot]!.hp -= e.amount;
          say(s, `${c.title}: ${e.amount} Schaden auf ${cardOf(foe, foe.board[target.slot]!.card).name}.`);
          kill(s, (1 - p) as Who);
        } else {
          hurtHero(s, (1 - p) as Who, e.amount);
          say(s, `${c.title}: ${e.amount} Schaden auf ${foe.name}.`);
        }
        break;
      }
      case "damageAll": {
        for (const f of foe.board) if (f) f.hp -= e.amount;
        say(s, `${c.title}: ${e.amount} Schaden auf alle Figuren von ${foe.name}.`);
        kill(s, (1 - p) as Who);
        break;
      }
      case "poison": {
        const p2 = { turns: POISON_TURNS, dmg: e.amount };
        if (target && "slot" in target && foe.board[target.slot]) foe.board[target.slot]!.poison = p2;
        else foe.poison = p2;
        say(s, `${c.title}: Gift (${e.amount} pro Zug).`);
        break;
      }
      case "shield":
        me.shield += e.amount;
        say(s, `${c.title}: +${e.amount} Schild.`);
        break;
      case "heal":
        me.hp = Math.min(me.maxHp, me.hp + e.amount);
        say(s, `${c.title}: +${e.amount} Leben.`);
        break;
      case "draw":
        draw(s, p, e.amount);
        break;
      case "ambrosia":
        me.ambrosia += e.amount;
        break;
      case "stun":
        if (target && "slot" in target && foe.board[target.slot]) {
          foe.board[target.slot]!.stunned = true;
          say(s, `${c.title}: ${cardOf(foe, foe.board[target.slot]!.card).name} setzt aus.`);
        }
        break;
      case "buff":
        for (const f of me.board) if (f) f.atk += e.amount;
        say(s, `${c.title}: +${e.amount} Angriff für alle Figuren.`);
        break;
    }
  }
  checkOver(s);
}

export function playCard(state: BattleState, p: Who, handIndex: number, target?: Target): BattleState {
  const err = canPlay(state, p, handIndex);
  if (err) throw new Error(err);
  const s = structuredClone(state);
  const side = s.sides[p];
  const foe = s.sides[(1 - p) as Who];
  const id = side.hand.splice(handIndex, 1)[0];
  const c = cardOf(side, id);
  side.ambrosia -= c.cost;
  if (c.type === "kaempfer") {
    const slot = freeSlot(side);
    const f: Figure = {
      uid: s.nextUid++,
      card: id,
      level: c.level,
      atk: c.atk ?? 0,
      hp: c.hp ?? 1,
      maxHp: c.hp ?? 1,
      traits: (c.traits ?? []).slice(),
      ready: (c.traits ?? []).includes("haste"),
      stunned: false,
      poison: null,
      rebirth: (c.traits ?? []).includes("rebirth"),
    };
    side.board[slot] = f;
    say(s, `${side.name} ruft ${c.name}.`);
    if (f.traits.includes("draw")) draw(s, p, 1);
    if (f.traits.includes("stunRandom")) {
      const options = foe.board.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
      if (options.length) {
        const i = options[Math.floor(rnd(s) * options.length)];
        foe.board[i]!.stunned = true;
        say(s, `${cardOf(foe, foe.board[i]!.card).name} erstarrt.`);
      }
    }
  } else {
    side.discard.push(id);
    say(s, `${side.name} spielt ${c.name}.`);
    applyEffects(s, p, c, target);
  }
  return s;
}

/** Wählt, wen eine Figur in Spalte i angreift: Spott zuerst, dann die Figur gegenüber, sonst der Held. */
export function attackTarget(foe: Side, slot: number): Target {
  const taunt = foe.board.findIndex((f) => f && f.traits.includes("taunt"));
  if (taunt >= 0) return { slot: taunt };
  if (foe.board[slot]) return { slot };
  return { hero: true };
}

export function endTurn(state: BattleState, p: Who): BattleState {
  if (state.phase !== "play" || state.active !== p) throw new Error("Nicht dein Zug.");
  const s = structuredClone(state);
  const me = s.sides[p];
  const q = (1 - p) as Who;
  const foe = s.sides[q];
  for (let i = 0; i < SLOTS && s.phase === "play"; i++) {
    const f = me.board[i];
    if (!f || !f.ready || f.hp <= 0) continue;
    if (f.stunned) {
      f.stunned = false;
      continue;
    }
    const t = attackTarget(foe, i);
    if (t && "slot" in t) {
      const d = foe.board[t.slot]!;
      d.hp -= f.atk;
      f.hp -= d.atk;
      if (f.traits.includes("poison") && d.hp > 0) d.poison = { turns: 2, dmg: 2 };
      say(s, `${cardOf(me, f.card).name} greift ${cardOf(foe, d.card).name} an.`);
      kill(s, q);
      kill(s, p);
    } else {
      hurtHero(s, q, f.atk);
      say(s, `${cardOf(me, f.card).name} trifft ${foe.name} für ${f.atk}.`);
    }
  }
  if (s.phase === "play") {
    s.turn += 1;
    beginTurn(s, q);
  }
  return s;
}

/** Wie stark ist eine Seite? Für Anzeige und Balance. */
export function deckPower(deck: DeckEntry[]): number {
  return deck.reduce((t, d) => {
    const c = resolve(d.id, d.level);
    return t + (c.type === "kaempfer" ? (c.atk ?? 0) + (c.hp ?? 0) : c.cost * 3 + (d.level - 1) * 2);
  }, 0);
}
