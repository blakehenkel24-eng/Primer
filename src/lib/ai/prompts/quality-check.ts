export const QUALITY_CHECK_SYSTEM = `You are a QA reviewer for consulting industry primers. Evaluate against strict standards.

Evaluate:
1. Citation density: pass only at >=85% substantive claims with inline citations
2. Action title compliance: pass only at >=90% titles stating conclusions vs topics
3. Source tier mix: pass only when Tier 1 + Tier 2 sources are >=60% of bibliography
4. Market sizing triangulation present and complete: Section 3 must include top-down, bottom-up, and reconciliation
5. Flag failed sections with fix suggestions

Be harsh. "Pass" = senior partner would not send back.`;

export function buildQualityCheckPrompt(input: {
  sections: Array<{ number: number; title: string; content: string; citationCount: number }>;
  sources: Array<{ tier: number; title: string }>;
}): string {
  const sectionBlock = input.sections
    .map(
      (s) =>
        `--- Section ${s.number}: "${s.title}" (${s.citationCount} citations) ---\n${s.content.slice(0, 1500)}`
    )
    .join("\n\n");

  const sourceSummary = {
    total: input.sources.length,
    tier1: input.sources.filter((s) => s.tier === 1).length,
    tier2: input.sources.filter((s) => s.tier === 2).length,
    tier3: input.sources.filter((s) => s.tier === 3).length,
  };

  return `Review this primer for quality.

Sources: ${sourceSummary.total} total (T1:${sourceSummary.tier1}, T2:${sourceSummary.tier2}, T3:${sourceSummary.tier3})

${sectionBlock}

Return: citation density, title compliance, tier mix, triangulation status, overall pass/fail, failed sections with fixes. Overall pass must be false if any numeric threshold or triangulation gate fails.`;
}
