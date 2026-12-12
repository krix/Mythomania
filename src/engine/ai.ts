import { getCard } from "./cards";
import { STAT_KEYS, type AiLevel, type StatKey } from "./types";

/** Höchster eigener Wert; bei Gleichstand gilt die Reihenfolge Stärke, Magie, List, Tempo, Schrecken, Ruhm. */
export function bestStat(cardId: string): StatKey {
  const stats = getCard(cardId).stats;
  let best: StatKey = STAT_KEYS[0];
  for (const key of STAT_KEYS) if (stats[key] > stats[best]) best = key;
  return best;
}

export function chooseStat(level: AiLevel, cardId: string, rng: () => number): StatKey {
  switch (level) {
    case "lehrling":
      return STAT_KEYS[Math.floor(rng() * STAT_KEYS.length)];
    case "held":
    case "orakel": // Orakel folgt in M2; bis dahin spielt es wie Held.
      return bestStat(cardId);
  }
}
