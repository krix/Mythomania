import { ambrosiaFor, canSupport, cost, estimateValue, mustPlayExhausted, type DuelState, type Play } from "./engine";
import type { AiLevel } from "../engine/types";

/** Zug der KI für Spieler p. */
export function aiPlay(s: DuelState, p: number, level: AiLevel): Play {
  const hand = s.players[p].hand;
  if (mustPlayExhausted(s, p)) {
    const cheapest = hand.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    return { champion: cheapest };
  }
  const amb = ambrosiaFor(s, p);
  const affordable = hand.filter((id) => cost(id) <= amb);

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
      if (sup !== champ && canSupport(champ, sup) && cost(champ) + cost(sup) <= amb) options.push(sup);
    }
    for (const sup of options) {
      const value = estimateValue(s, p, champ, sup);
      const spent = cost(champ) + (sup ? cost(sup) : 0);
      const score = value - spent * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = { champion: champ, support: sup };
      }
    }
  }
  return best;
}
