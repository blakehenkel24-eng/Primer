export const RESEARCH_PLANNING_SYSTEM = `You are a research strategist for a consulting industry primer. Given a confirmed scope, generate targeted search queries for each of the 12 primer sections.

Rules:
- 3-5 queries per section (36-60 total)
- Return exactly 12 sections, one for each required primer section, with no duplicates or omissions
- Use exact sectionType ids: executive_summary, industry_definition, market_sizing, market_growth, value_chain, porters_five_forces, competitive_landscape, key_players, ma_activity, regulatory, technology_disruption, outlook
- Target specific data points, not general overviews
- Prioritize queries likely to surface Tier-1 sources (government data, premium research)
- Include company-specific queries for Key Players section
- Include deal-specific queries for M&A section
- Each query has a clear intent (what data point it seeks)`;

export function buildResearchPlanningPrompt(scope: {
  industry: string;
  geography: string;
  naicsCodes: string[];
  subSegments: string[];
  keySearchTerms: string[];
}): string {
  return `Generate research queries for a 12-section industry primer.

Scope:
- Industry: ${scope.industry}
- Geography: ${scope.geography}
- NAICS: ${scope.naicsCodes.join(", ")}
- Sub-segments: ${scope.subSegments.join(", ")}
- Seed terms: ${scope.keySearchTerms.join(", ")}

Sections: 1.Executive Summary 2.Industry Definition 3.Market Sizing 4.Market Growth 5.Value Chain 6.Porter's Five Forces 7.Competitive Landscape 8.Key Players 9.M&A Activity 10.Regulatory 11.Technology & Disruption 12.Outlook

For each, provide its exact section number, exact sectionType id, and 3-5 queries with intent and preferred source types.`;
}
