import { z } from "zod";

const CitationSchema = z.object({
  claimText: z.string().min(5),
  sourceUrl: z.string().url().optional(),
  sourceTitle: z.string().min(3),
  tier: z.number().min(1).max(3),
  footnoteNumber: z.number().min(1),
});

const actionTitleRegex =
  /(\d|is|are|was|were|has|have|will|grew|grows|growing|declined|declining|reaches|reached|reaching|dominates|dominating|leads|leading|accounts|represents|drives|driving|remains|emerges|emerging|faces|facing|exceeds|totals|generates|captures|accelerates|slows|contracts|expands|consolidates|disrupts|threatens|enables|requires|prevents|creates|reduces|increases)/i;

export const SectionDraftSchema = z.object({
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
  title: z
    .string()
    .min(15)
    .refine(
      (t) => actionTitleRegex.test(t),
      "Title must be conclusion-stated (action title), not topic-stated."
    ),
  content: z.string().min(200),
  citations: z.array(CitationSchema).min(1),
});

export type SectionDraft = z.infer<typeof SectionDraftSchema>;
