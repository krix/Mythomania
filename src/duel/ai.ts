import { ambrosiaFor, canSupport, cost, costOf, estimateValue, mustPlayExhausted, type DuelState, type Play } from "./engine";
import type { AiLevel } from "../engine/types";

/** Soll die KI einen Gegenstand zu diesem Zug legen? */
function chooseItem(s: DuelState, p: number, play: Play): string | null {
  const items = s.players[p].items ?? [];
  if (!items.length) return null;
  const me = s.players[p];
  const opp = s.players[1 - p];
  const pressing = s.stake > 1 || opp.laurels > me.laurels || s.round >= 4 || me.laurels === 3 || opp.laurels === 3;
  const common = cost(play.champion) === 1;
  if (items.includes("schmiedefeuer") && common && estimateValue(s, p, play.champion, play.support) >= 40) return "schmiedefeuer";
  if (!pressing) return null;
  if (items.includes("oelzweig") && s.stake > 1) return "oelzweig";
  if (items.includes("nektar")) return "nektar";
  if (items.includes("schild") && s.round >= 3) return "schild";
  if (items.includes("amphore") && me.hand.length <= 3) return "amphore";
  if (items.includes("oelzweig")) return "oelzweig";
  return null;
}

/** Zug der KI für Spieler p. */
export function aiPlay(s: DuelState, p: number, level: AiLevel): Play {
  const play = aiPlayCards(s, p, level);
  if (!mustPlayExhausted(s, p)) {
    const item = chooseItem(s, p, play);
    if (item) play.item = item;
  }
  return play;
}

function aiPlayCards(s: DuelState, p: number, level: AiLevel): Play {
  const hand = s.players[p].hand;
  if (mustPlayExhausted(s, p)) {
    const cheapest = hand.reduce((a, b) => (costOf(s, p, b) < costOf(s, p, a) ? b : a));
    return { champion: cheapest };
  }
  const amb = ambrosiaFor(s, p);
  const affordable = hand.filter((id) => costOf(s, p, id) <= amb);

  if (level === "lehrling") {
    const best = affordable.reduce((a, b) => (estimateValue(s, p, b) > estimateValue(s, p, a) ? b : a));
    return { champion: best };
  }

  // Held (und vorerst Orakel): beste Kombination aus Champion und Verstärkung, bei Gleichstand die billigere.
  let best: Play = { champion: affordable[0] };
  let bestScore = -Infinity;
  for (const champ of affordable) {
    const options: (string | null)[] = [null];
    for (const sup of hand) {
      if (sup !== champ && canSupport(champ, sup) && costOf(s, p, champ) + costOf(s, p, sup) <= amb) options.push(sup);
    }
    for (const sup of options) {
      const value = estimateValue(s, p, champ, sup);
      const spent = costOf(s, p, champ) + (sup ? costOf(s, p, sup) : 0);
      const score = value - spent * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = { champion: champ, support: sup };
      }
    }
  }
  return best;
}
