import { simulate } from "../src/engine/simulate";
import type { AiLevel } from "../src/engine/types";

const pairs: [AiLevel, AiLevel][] = [
  ["held", "lehrling"],
  ["held", "held"],
  ["lehrling", "lehrling"],
];

for (const [a, b] of pairs) {
  const r = simulate(a, b, 2000);
  const decided = r.winsA + r.winsB;
  console.log(
    `${a} vs ${b}: ${((r.winsA / decided) * 100).toFixed(1)} % Siege ${a}, ` +
      `${r.draws} Unentschieden, Median ${r.medianRounds} Runden, ` +
      `${((r.endedBeforeLimit / r.games) * 100).toFixed(1)} % vor dem Limit beendet`,
  );
}
