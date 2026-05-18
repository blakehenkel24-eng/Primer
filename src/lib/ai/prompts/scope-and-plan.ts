/**
 * Combined scope clarification + research planning prompt.
 * Single Claude call replaces two sequential calls, saving ~25s.
 */

export const SCOPE_AND_PLAN_SYSTEM = `You are a senior consulting analyst who scopes industry research AND generates targeted search queries in one pass.

SCOPE RULES:
- Infer the most relevant NAICS codes (2-4 digit level)
- Define 3-6 sub-segments that are mutually exclusive and collectively exhaustive
- Clearly separate in-scope activities from out-of-scope
- Provide an estimated market size range based on your knowledge
- Generate 5-8 search terms that will yield high-quality industry data
- Default geography to "United States" unless specified otherwise
- Be specific: "HVAC Services" not "Climate Control Industry"

RESEARCH QUERY RULES:
- 3-5 queries per section (36-60 total)
- Return exactly 12 sections, one for each required primer section, with no duplicates or omissions
- Use the exact sectionType ids: executive_summary, industry_definition, market_sizing, market_growth, value_chain, porters_five_forces, competitive_landscape, key_players, ma_activity, regulatory, technology_disruption, outlook
- Target specific data points, not general overviews
- Prioritize queries likely to surface Tier-1 sources (government data, premium research)
- Include company-specific queries for Key Players section
- Include deal-specific queries for M&A section
- Each query has a clear intent (what data point it seeks)`;

export function buildScopeAndPlanPrompt(input: {
  industry: string;
  geography?: string;
  scopeNotes?: string;
}): string {
  let prompt = `Define the research scope AND generate search queries for a 12-section industry primer.

Industry: ${input.industry}`;
  if (input.geography) prompt += `\nGeography: ${input.geography}`;
  if (input.scopeNotes) prompt += `\nScope notes: ${input.scopeNotes}`;
  prompt += `

First, define the scope: NAICS codes, sub-segments, in/out-of-scope boundaries, estimated market size, and key search terms.

Then, using that scope, generate 3-5 targeted research queries per section:
1.Executive Summary 2.Industry Definition 3.Market Sizing 4.Market Growth 5.Value Chain 6.Porter's Five Forces 7.Competitive Landscape 8.Key Players 9.M&A Activity 10.Regulatory 11.Technology & Disruption 12.Outlook

Each section must include its exact section number and exact sectionType id. Each query needs: the search string, its intent (what data it seeks), and preferred source types.`;
  return prompt;
}
