import { describe, expect, it } from "vitest";

import { evaluateRecommendations } from "./recommendation-evaluation";

describe("recommendation evaluation", () => {
  it("has no unsellable, duplicate or constraint-breaking suggestion", () => {
    const report = evaluateRecommendations();

    expect(report.profile).toBe("content-rules-local");
    expect(report.metrics.casesWithResults.numerator).toBeGreaterThan(0);
    for (const name of [
      "sellable",
      "uniqueWithinCase",
      "insideConstraints",
    ] as const) {
      const fraction = report.metrics[name];
      expect(fraction.denominator, name).toBeGreaterThan(0);
      expect(fraction.numerator, name).toBe(fraction.denominator);
    }
  });
});
