import { z } from "zod";

export const QualityReportSchema = z.object({
  citationDensity: z.number().min(0).max(1),
  actionTitleCompliance: z.number().min(0).max(1),
  sourceTierMix: z.object({
    tier1: z.number().min(0).max(1),
    tier2: z.number().min(0).max(1),
    tier3: z.number().min(0).max(1),
  }),
  marketSizingPresent: z.boolean(),
  triangulationComplete: z.boolean(),
  overallPass: z.boolean(),
  failedSections: z.array(
    z.object({
      sectionNumber: z.number(),
      reason: z.string(),
      suggestedFix: z.string(),
    })
  ),
});

export type QualityReport = z.infer<typeof QualityReportSchema>;
