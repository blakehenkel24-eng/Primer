import { describe, it, expect } from "vitest";
import { calculateCitationDensity } from "@/lib/validators/citation-density";

describe("calculateCitationDensity", () => {
  it("returns 1.0 when all substantive claims are cited", () => {
    const content = "The market is valued at $122B[1]. Growth rate is 4.8%[2]. Top player has 15% share[3].";
    expect(calculateCitationDensity(content)).toBe(1.0);
  });
  it("returns 0.0 for content with no citations", () => {
    const content = "The market is valued at $122B. Growth rate is 4.8%. Top player has 15% share.";
    expect(calculateCitationDensity(content)).toBe(0.0);
  });
  it("returns partial score for mixed", () => {
    const content = "The market is valued at $122B[1]. Growth rate is 4.8%. Revenue reached $50M[2].";
    const density = calculateCitationDensity(content);
    expect(density).toBeGreaterThan(0.5);
    expect(density).toBeLessThan(1.0);
  });
});
