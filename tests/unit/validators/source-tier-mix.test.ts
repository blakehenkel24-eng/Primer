import { describe, it, expect } from "vitest";
import { calculateSourceTierMix, passesSourceTierThreshold } from "@/lib/validators/source-tier-mix";

describe("calculateSourceTierMix", () => {
  it("calculates mix correctly", () => {
    const mix = calculateSourceTierMix([1, 1, 2, 2, 3, 3, 3, 3, 1, 2]);
    expect(mix.tier1).toBeCloseTo(0.3);
    expect(mix.tier2).toBeCloseTo(0.3);
    expect(mix.tier3).toBeCloseTo(0.4);
  });
});

describe("passesSourceTierThreshold", () => {
  it("passes when T1+T2 >= 60%", () => {
    expect(passesSourceTierThreshold({ tier1: 0.35, tier2: 0.30, tier3: 0.35 })).toBe(true);
  });
  it("fails when T1+T2 < 60%", () => {
    expect(passesSourceTierThreshold({ tier1: 0.20, tier2: 0.30, tier3: 0.50 })).toBe(false);
  });
});
