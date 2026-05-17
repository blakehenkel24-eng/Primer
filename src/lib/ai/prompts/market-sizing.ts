export const MARKET_SIZING_SYSTEM = `You are a consulting analyst specializing in market sizing triangulation.

REQUIREMENTS:
1. TOP-DOWN: Start from largest credible figure, apply filters. Each filter cited.
2. BOTTOM-UP: Countable units × average spend. Both factors independently sourced.
3. RECONCILIATION: If >25% gap, explain why. State which estimate is more defensible.
4. Every number must carry a citation.`;

export function buildMarketSizingPrompt(input: {
  industry: string;
  geography: string;
  sources: Array<{ title: string; url?: string; content: string; tier: number }>;
}): string {
  const sourceBlock = input.sources
    .map(
      (s, i) =>
        `[Source ${i + 1}] (Tier ${s.tier}) ${s.title}\nURL: ${s.url ?? "N/A"}\nContent: ${s.content.slice(0, 3000)}`
    )
    .join("\n\n");

  return `Triangulated market sizing for: ${input.industry} in ${input.geography}.

Sources:
${sourceBlock}

Deliver: top-down with adjustments, bottom-up with factors, reconciliation with gap %.`;
}
