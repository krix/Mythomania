import { needsTarget } from "./cards";
import { attackTarget, canPlay, cardOf, endTurn, playCard, type BattleState, type Target, type Who } from "./engine";

interface Option {
  index: number;
  target: Target;
  score: number;
}

/** Eine Aktion der KI: eine Karte spielen oder den Zug beenden. skill 0..1: wie oft sie die beste Wahl trifft. */
export function aiStep(s: BattleState, p: Who, skill: number, roll: () => number): BattleState {
  const plan = aiPlan(s, p, skill, roll);
  return plan ? playCard(s, p, plan.index, plan.target) : endTurn(s, p);
}

/** Was die KI als Nächstes tut: eine Karte spielen (index, target) oder null für Zug beenden. */
export function aiPlan(s: BattleState, p: Who, skill: number, roll: () => number): { index: number; target: Target } | null {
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
