import { describe, expect, it } from "vitest";
import { simulate } from "./simulate";

describe("KI-Abnahme (GDD)", () => {
  it("Held gewinnt gegen Lehrling mindestens 70 % der entschiedenen Partien", () => {
    const r = simulate("held", "lehrling", 1000);
    expect(r.winsA / (r.winsA + r.winsB)).toBeGreaterThanOrEqual(0.7);
  });

  it("jede Partie endet, auch ohne Rundenlimit", () => {
    const r = simulate("held", "held", 200, null);
    expect(r.draws + r.winsA + r.winsB).toBe(200);
  });
});
