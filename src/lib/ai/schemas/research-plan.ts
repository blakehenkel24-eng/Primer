import { z } from "zod";

const SectionQuerySchema = z.object({
  sectionNumber: z.number().min(1).max(12),
  sectionType: z.string(),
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
  sections: z.array(SectionQuerySchema).min(10).max(12),
  totalQueries: z.number().optional(),
  estimatedSourceCount: z.number().optional(),
});

export type ResearchPlan = z.infer<typeof ResearchPlanSchema>;
