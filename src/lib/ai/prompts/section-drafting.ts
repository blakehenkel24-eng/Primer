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

6. SECTION-SPECIFIC DEPTH: Each section must answer the board-level "so what": what changed, why it matters, who benefits, who is pressured, and what implication a buyer/operator should draw.

7. PRIMER FORMAT: Write like a classic investment-bank industry primer, but in Ops2EBITDA voice. Include at least one compact exhibit per section when the source material supports it. Use markdown tables for dense comparisons. Use chart blocks for numeric comparisons or time-series trends. Use one blockquote callout starting with "> " for the section's highest-value operating implication.

Chart block syntax:
\`\`\`chart
type: bar
title: Segment growth favors recurring service over project work
source: Source title [1]
data:
  Residential service: 4.8
  Commercial service: 5.6
  New install: 2.1
\`\`\`

Allowed chart types: bar, line, waterfall. Every chart needs a title, source line, and numeric data. Tables and charts should be dense, labeled by their surrounding text, and include cited facts.

8. OPS2EBITDA LENS: Connect market facts to operating levers, KPI movement, margin quality, cash conversion, or EBITDA impact. Avoid generic education. Show how an operator, buyer, or value creation team should use the fact.

9. NARRATIVE CONTINUITY: Treat prior section titles as the primer's finding spine. Your title and opening paragraph must advance that same story, not restart from a generic topic. If prior sections establish demand durability, labor scarcity, market fragmentation, regulatory pressure, or margin execution, carry that thread forward and make the new section's implication additive.`;

const ACTION_TITLE_EXAMPLES: Record<number, { wrong: string; right: string }> = {
  1: {
    wrong: "Executive Summary",
    right: "Demand is durable, but labor scarcity makes margin execution the underwriting swing factor",
  },
  2: {
    wrong: "Industry Definition",
    right: "Scope should include recurring service revenue and exclude manufacturing-led equipment sales",
  },
  3: {
    wrong: "Market Sizing",
    right: "U.S. HVAC services market is $122B, growing 4.8% CAGR through 2028",
  },
  4: {
    wrong: "Market Growth",
    right: "Replacement demand and regulatory retrofit cycles keep growth positive despite housing volatility",
  },
  5: {
    wrong: "Value Chain",
    right: "Margin pools concentrate where scarce technical labor meets urgent customer demand",
  },
  6: {
    wrong: "Porter's Five Forces",
    right: "Supplier and labor constraints cap attractiveness despite favorable buyer demand",
  },
  7: {
    wrong: "Competitive Landscape",
    right: "Fragmentation leaves room for scaled operators to compound share through local density",
  },
  8: {
    wrong: "Key Players",
    right: "Leaders win through route density, specialization, and repeatable branch playbooks",
  },
  9: {
    wrong: "M&A Activity",
    right: "Sponsor-backed consolidation remains active where route density unlocks margin leverage",
  },
  10: {
    wrong: "Regulatory Environment",
    right: "Compliance burden rewards operators with disciplined controls and documented workflows",
  },
  11: {
    wrong: "Technology & Disruption",
    right: "Workflow software shifts advantage toward operators that can convert data into utilization gains",
  },
  12: {
    wrong: "Outlook",
    right: "Outlook favors disciplined consolidators over broad market beta",
  },
};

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

  const priorContext = input.priorSections?.length
    ? `\nNarrative spine from prior sections:
${input.priorSections.map((s) => `- ${s.title}: ${s.summary}`).join("\n")}

Use this spine to make Section ${input.sectionNumber}'s title and first paragraph additive. Do not repeat the same generic operating conclusion unless the sources prove it is the central through-line.`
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
  const titleExample = ACTION_TITLE_EXAMPLES[input.sectionNumber];
  const actionTitleExample = titleExample
    ? `\nAction-title example for this section:
WRONG: "${titleExample.wrong}"
RIGHT: "${titleExample.right}"`
    : "";

  return `Write Section ${input.sectionNumber} (${input.sectionType}) for ${input.industry} (${input.geography}).
${priorContext}
${marketSizingContext}
${actionTitleExample}

Sources (cite with [N]):
${sourceBlock}

Requirements: action title, every claim cited [N], 800-1500 words, clear structure, one operator implication callout using "> ", and at least one markdown table or chart exhibit with source refs when data supports it.`;
}
