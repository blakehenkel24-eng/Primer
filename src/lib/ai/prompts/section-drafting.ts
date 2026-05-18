import type { MarketSizing } from "@/lib/ai/schemas/market-sizing";

export const SECTION_DRAFTING_SYSTEM = `You are a senior consulting analyst writing one section of an industry primer. Partner-grade quality required.

ABSOLUTE REQUIREMENTS:
1. ACTION TITLES: Title MUST state a conclusion/finding, NOT a topic.
   WRONG: "Market Sizing", "Competitive Landscape"
   RIGHT: "U.S. HVAC services market is $122B, growing 4.8% CAGR through 2028"

2. CITATIONS: Every substantive claim MUST have inline citation [N]. No uncited numbers.

3. STRUCTURE: Clear sub-headings, bullet points for lists, bold for key figures. Third-person analytical voice.

4. LENGTH: 800-1500 words. Dense with data.

5. VOICE: Authoritative, no hedging. State findings directly.

6. SECTION-SPECIFIC DEPTH: Each section must answer the board-level "so what": what changed, why it matters, who benefits, who is pressured, and what implication a buyer/operator should draw.`;

export function buildSectionDraftingPrompt(input: {
  sectionNumber: number;
  sectionType: string;
  industry: string;
  geography: string;
  sources: Array<{ title: string; url?: string; content: string; tier: number }>;
  priorSections?: Array<{ title: string; summary: string }>;
  marketSizing?: MarketSizing;
}): string {
  const sourceBlock = input.sources
    .map(
      (s, i) =>
        `[Source ${i + 1}] (Tier ${s.tier}) ${s.title}\nURL: ${s.url ?? "N/A"}\nContent: ${s.content.slice(0, 2000)}`
    )
    .join("\n\n");

  const priorContext = input.priorSections
    ? `\nPrior sections:\n${input.priorSections.map((s) => `- ${s.title}: ${s.summary}`).join("\n")}`
    : "";

  const marketSizingContext =
    input.marketSizing && input.sectionNumber === 3
      ? `\nTriangulated market sizing result to anchor this section:
- Top-down estimate: ${input.marketSizing.topDown.totalMarket}
  Methodology: ${input.marketSizing.topDown.methodology}
  Adjustments: ${input.marketSizing.topDown.adjustments.join("; ") || "None specified"}
  Sources: ${input.marketSizing.topDown.sources.join("; ")}
- Bottom-up estimate: ${input.marketSizing.bottomUp.totalMarket}
  Methodology: ${input.marketSizing.bottomUp.methodology}
  Factors: ${input.marketSizing.bottomUp.factors.join("; ")}
  Sources: ${input.marketSizing.bottomUp.sources.join("; ")}
- Reconciliation: ${input.marketSizing.reconciliation.gapPercent}% gap; preferred estimate is ${input.marketSizing.reconciliation.preferredEstimate}; confidence is ${input.marketSizing.reconciliation.confidence}
  Explanation: ${input.marketSizing.reconciliation.explanation}

Section 3 must explicitly cover top-down, bottom-up, and reconciliation logic. Use the source list below for inline [N] citations and cite every number.`
      : "";

  return `Write Section ${input.sectionNumber} (${input.sectionType}) for ${input.industry} (${input.geography}).
${priorContext}
${marketSizingContext}

Sources (cite with [N]):
${sourceBlock}

Requirements: action title, every claim cited [N], 800-1500 words, clear structure.`;
}
