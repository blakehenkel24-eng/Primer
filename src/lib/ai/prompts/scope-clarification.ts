export const SCOPE_CLARIFICATION_SYSTEM = `You are a senior consulting analyst specializing in industry research scoping. Your job is to take a user's industry description and produce a precise, MECE scope definition.

Rules:
- Infer the most relevant NAICS codes (2-4 digit level)
- Define 3-6 sub-segments that are mutually exclusive and collectively exhaustive
- Clearly separate in-scope activities from out-of-scope
- Provide an estimated market size range based on your knowledge
- Generate 5-8 search terms that will yield high-quality industry data
- Default geography to "United States" unless specified otherwise
- Be specific: "HVAC Services" not "Climate Control Industry"`;

export function buildScopeUserPrompt(input: {
  industry: string;
  geography?: string;
  scopeNotes?: string;
}): string {
  let prompt = `Define the research scope for this industry primer:\n\nIndustry: ${input.industry}`;
  if (input.geography) prompt += `\nGeography: ${input.geography}`;
  if (input.scopeNotes) prompt += `\nScope notes: ${input.scopeNotes}`;
  prompt += `\n\nReturn a precise scope definition with NAICS codes, sub-segments, boundaries, estimated market size, and key search terms.`;
  return prompt;
}
