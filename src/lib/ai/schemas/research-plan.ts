import { z } from "zod";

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

export const ResearchPlanSchema = z.object({
  sections: z.array(SectionQuerySchema).length(12),
  totalQueries: z.number().optional(),
  estimatedSourceCount: z.number().optional(),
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
});

export type ResearchPlan = z.infer<typeof ResearchPlanSchema>;
