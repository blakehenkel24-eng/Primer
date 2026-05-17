import { describe, it, expect } from "vitest";
import { isActionTitle, calculateActionTitleCompliance } from "@/lib/validators/action-titles";

describe("isActionTitle", () => {
  it("accepts titles with numbers and findings", () => {
    expect(isActionTitle("U.S. HVAC services market is $122B, growing 4.8% CAGR")).toBe(true);
  });
  it("accepts titles with conclusion verbs", () => {
    expect(isActionTitle("Three players dominate 60% of market share")).toBe(true);
  });
  it("rejects pure topic titles", () => {
    expect(isActionTitle("Market Sizing")).toBe(false);
    expect(isActionTitle("Competitive Landscape")).toBe(false);
    expect(isActionTitle("Key Players")).toBe(false);
  });
  it("rejects short titles", () => {
    expect(isActionTitle("Overview")).toBe(false);
  });
});

describe("calculateActionTitleCompliance", () => {
  it("returns 1.0 when all pass", () => {
    const titles = ["Market reaches $122B in 2024", "Growth accelerates to 4.8% CAGR"];
    expect(calculateActionTitleCompliance(titles)).toBe(1.0);
  });
  it("returns fraction for mixed", () => {
    const titles = ["Market reaches $122B in 2024", "Competitive Landscape", "Top 5 control 45%"];
    expect(calculateActionTitleCompliance(titles)).toBeCloseTo(0.667, 2);
  });
});
