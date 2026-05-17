export interface TierMix {
  tier1: number;
  tier2: number;
  tier3: number;
}

export function calculateSourceTierMix(tiers: number[]): TierMix {
  if (tiers.length === 0) return { tier1: 0, tier2: 0, tier3: 0 };
  const total = tiers.length;
  return {
    tier1: tiers.filter((t) => t === 1).length / total,
    tier2: tiers.filter((t) => t === 2).length / total,
    tier3: tiers.filter((t) => t === 3).length / total,
  };
}

export function passesSourceTierThreshold(mix: TierMix, threshold = 0.6): boolean {
  return mix.tier1 + mix.tier2 >= threshold;
}
