import { figureOnly, needsTarget } from "./cards";
import { attackStep, attackTarget, attackers, canPlay, cardOf, endTurn, playCard, type BattleState, type Figure, type Side, type Target, type Who } from "./engine";

interface Option {
  index: number;
  target: Target;
  score: number;
}

/** Eine Aktion der KI: eine Karte spielen oder den Zug beenden. skill 0..1: wie oft sie die beste Wahl trifft. */
export function aiStep(s: BattleState, p: Who, skill: number, roll: () => number, smart = false): BattleState {
  const plan = aiPlan(s, p, skill, roll, smart);
  return plan ? playCard(s, p, plan.index, plan.target) : endTurn(s, p);
}

/** Was die KI als Nächstes tut: eine Karte spielen (index, target) oder null für Zug beenden. */
export function aiPlan(s: BattleState, p: Who, skill: number, roll: () => number, smart = false): { index: number; target: Target } | null {
  if (smart) return smartPlan(s, p, skill, roll);
  const me = s.sides[p];
  const foe = s.sides[(1 - p) as Who];
  const options: Option[] = [];
  const foeFigs = foe.board.map((f, i) => (f ? i : -1)).filter((i) => i >= 0);
  const myFigs = me.board.filter(Boolean).length;
  const lowHp = me.hp < me.maxHp * 0.6;

  me.hand.forEach((id, index) => {
    if (canPlay(s, p, index)) return;
    const c = cardOf(me, id);
    if (c.type === "kaempfer") {
      options.push({ index, target: undefined, score: 10 + c.cost + (c.traits?.includes("taunt") && foeFigs.length ? 2 : 0) + (c.role === "support" && myFigs < 1 ? -6 : 0) });
      return;
    }
    const eff = c.effects ?? [];
    let best: Option | null = null;
    const consider = (target: Target, score: number) => {
      if (!best || score > best.score) best = { index, target, score };
    };
    for (const e of eff) {
      if (e.kind === "damage") {
        const lethal = e.amount >= foe.hp + foe.shield;
        if (lethal) consider({ hero: true }, 100);
        for (const i of foeFigs) {
          const f = foe.board[i]!;
          consider({ slot: i }, f.hp <= e.amount ? 8 + f.atk * 0.4 : 3);
        }
        consider({ hero: true }, foeFigs.length === 0 ? 7 : 2);
      } else if (e.kind === "damageAll") {
        if (foeFigs.length >= 2) consider(undefined, 9 + foeFigs.length);
      } else if (e.kind === "poison") {
        const big = foeFigs.reduce((m, i) => (foe.board[i]!.hp > (foe.board[m]?.hp ?? 0) ? i : m), foeFigs[0] ?? 0);
        if (foeFigs.length) consider({ slot: big }, 4);
        else consider({ hero: true }, 3);
      } else if (e.kind === "burn") {
        const big = foeFigs.reduce((m, i) => (foe.board[i]!.hp > (foe.board[m]?.hp ?? 0) ? i : m), foeFigs[0] ?? 0);
        if (foeFigs.length) consider({ slot: big }, 4);
        else consider({ hero: true }, 3);
      } else if (e.kind === "freeze") {
        const top = foeFigs.reduce((m, i) => (foe.board[i]!.atk > (foe.board[m]?.atk ?? -1) ? i : m), foeFigs[0] ?? 0);
        if (foeFigs.length) consider({ slot: top }, 5 + foe.board[top]!.atk * 0.4);
      } else if (e.kind === "stun") {
        const top = foeFigs.reduce((m, i) => (foe.board[i]!.atk > (foe.board[m]?.atk ?? -1) ? i : m), foeFigs[0] ?? 0);
        if (foeFigs.length) consider({ slot: top }, 5 + foe.board[top]!.atk * 0.3);
      } else if (e.kind === "shield" || e.kind === "heal") {
        if (lowHp) consider(undefined, 7 + (me.hp < 12 ? 4 : 0));
      } else if (e.kind === "draw") {
        if (me.hand.length < 6) consider(undefined, 5);
      } else if (e.kind === "ambrosia") {
        consider(undefined, me.hand.length > 2 ? 5 : 1);
      } else if (e.kind === "buff") {
        if (myFigs >= 2) consider(undefined, 7);
      }
    }
    if (best && (!needsTarget(c) || (best as Option).target !== undefined)) options.push(best);
  });

  if (!options.length) return null;
  let pick: Option;
  if (roll() > skill) pick = options[Math.floor(roll() * options.length)];
  else pick = options.reduce((a, b) => (b.score > a.score ? b : a));
  return { index: pick.index, target: pick.target };
}

/** Hilfsfunktion für Tests: Gegenüber des Angriffs. */
export const frontOf = attackTarget;

// ---------- Kluge KI (Bosse): schaut bis zum Ende des eigenen Zuges voraus ----------

/** Gewichte der Bewertung (per Simulation abgestimmt): eigene Handkarte, ungenutzte Ambrosia, gegnerische Handkarte. */
const W = { h: 3, a: 1, fh: 1 };
const figValue = (f: Figure): number => {
  let v = f.hp + (f.role === "support" ? 0 : f.atk * 1.5);
  if (f.traits.includes("taunt")) v += 1.5;
  if (f.traits.includes("aura")) v += 3;
  if (f.traits.includes("rally")) v += 1;
  if (f.traits.includes("rebirth") && f.rebirth) v += 1.5;
  if (f.poison) v -= 2;
  if (f.burn) v -= 2;
  if (f.frozen) v -= f.atk;
  if (f.stunned) v -= f.atk * 0.8;
  return v;
};

const sideValue = (side: Side): number => {
  let v = side.hp + side.shield * 0.8;
  if (side.poison) v -= 2 * side.poison.turns;
  if (side.burn) v -= 2 * side.burn.turns;
  for (const f of side.board) if (f && f.hp > 0) v += figValue(f);
  return v;
};

/** Wie gut steht Seite p, nachdem sie ihre Angriffe geführt hat? Positiv: gut für p. */
export function evaluate(s: BattleState, p: Who): number {
  if (s.phase === "over") return s.winner === p ? 1000 : -1000;
  const me = s.sides[p];
  const foe = s.sides[(1 - p) as Who];
  return sideValue(me) + me.hand.length * W.h + me.ambrosia * W.a - sideValue(foe) - foe.hand.length * W.fh;
}

/** Die Angriffe des eigenen Zuges, ohne den Seitenwechsel. */
function afterAttacks(s: BattleState, p: Who): BattleState {
  let t = s;
  for (const i of attackers(s, p)) {
    if (t.phase !== "play") break;
    t = attackStep(t, p, i);
  }
  return t;
}

function smartPlan(s: BattleState, p: Who, skill: number, roll: () => number): { index: number; target: Target } | null {
  const foe = s.sides[(1 - p) as Who];
  const foeSlots = foe.board.map((f, i) => (f ? i : -1)).filter((i) => i >= 0);
  const base = evaluate(afterAttacks(s, p), p);
  const options: { index: number; target: Target; score: number }[] = [];
  s.sides[p].hand.forEach((id, index) => {
    if (canPlay(s, p, index)) return;
    const c = cardOf(s.sides[p], id);
    const targets: Target[] = needsTarget(c) ? [...foeSlots.map((slot) => ({ slot }) as Target), ...(figureOnly(c) ? [] : [{ hero: true } as Target])] : [undefined];
    for (const target of targets) {
      const next = playCard(s, p, index, target);
      options.push({ index, target, score: evaluate(afterAttacks(next, p), p) });
    }
  });
  const better = options.filter((o) => o.score > base + 0.05);
  if (!better.length) return null;
  const pick = roll() > skill ? better[Math.floor(roll() * better.length)] : better.reduce((a, b) => (b.score > a.score ? b : a));
  return { index: pick.index, target: pick.target };
}
