import { z } from "zod";

/**
 * Combined schema for scope clarification + research planning in a single Claude call.
 * Merges ScopeOutput and ResearchPlan to save one API round-trip (~25s).
 */

const REQUIRED_SECTION_NUMBERS = new Set(Array.from({ length: 12 }, (_, i) => i + 1));

const SectionQuerySchema = z.object({
  sectionNumber: z.number().min(1).max(12),
  sectionType: z.enum([
    "executive_summary",
    "industry_definition",
    "market_sizing",
    "market_growth",
    "value_chain",
    "porters_five_forces",
    "competitive_landscape",
    "key_players",
    "ma_activity",
    "regulatory",
    "technology_disruption",
    "outlook",
  ]),
  queries: z
    .array(
      z.object({
        query: z.string().min(5),
        intent: z.string(),
        preferredSources: z.array(z.string()),
      })
    )
    .min(3)
    .max(5),
});

export const ScopeAndPlanSchema = z.object({
  // Scope fields (lightweight, output first)
  industry: z.string().min(3),
  geography: z.string().min(2),
  naicsCodes: z.array(z.string()).min(1),
  subSegments: z.array(z.string()).min(1),
  inScope: z.array(z.string()).min(1),
  outOfScope: z.array(z.string()),
  estimatedMarketSize: z.string(),
  keySearchTerms: z.array(z.string()).min(3),
  // Research plan fields (bulk of output — 12 sections × 3-5 queries)
  sections: z.array(SectionQuerySchema).length(12),
}).superRefine((plan, ctx) => {
  const seen = new Set<number>();
  for (const section of plan.sections) {
    if (seen.has(section.sectionNumber)) {
      ctx.addIssue({
        code: "custom",
        path: ["sections"],
        message: `Duplicate section number ${section.sectionNumber}`,
      });
    }
    seen.add(section.sectionNumber);
  }

  for (const required of REQUIRED_SECTION_NUMBERS) {
    if (!seen.has(required)) {
      ctx.addIssue({
        code: "custom",
        path: ["sections"],
        message: `Missing section number ${required}`,
      });
    }
  }
}).describe("Combined scope definition and research query plan. Include ALL 12 sections with queries.");

export type ScopeAndPlan = z.infer<typeof ScopeAndPlanSchema>;
