import { z } from "zod";

const CitationSchema = z.object({
  claimText: z.string().optional().default(""),
  sourceUrl: z.string().optional(),
  sourceTitle: z.string().optional().default("Unknown"),
  tier: z.number().min(1).max(3).optional().default(3),
  footnoteNumber: z.number().min(1).optional().default(1),
});

const actionTitleRegex =
  /(\d|\b(is|are|was|were|has|have|will|should|grew|grows|growing|declined|declining|reaches|reached|reaching|dominates|dominating|leads|leading|wins|win|accounts|represents|drives|driving|remains|emerges|emerging|faces|facing|exceeds|totals|generates|captures|accelerates|slows|contracts|expands|consolidates|concentrates|centers|favors|caps|shifts|rewards|disrupts|threatens|enables|requires|prevents|creates|reduces|increases|underwritten)\b)/i;

export const BaseSectionDraftSchema = z.object({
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
  title: z.string().min(10),
  content: z.string().min(100),
  citations: z.array(CitationSchema).optional().default([]),
});

export const SectionDraftSchema = BaseSectionDraftSchema.refine((section) => actionTitleRegex.test(section.title), {
  path: ["title"],
  message: "Title must state a finding, not just name the section topic",
});

export type SectionDraft = z.infer<typeof SectionDraftSchema>;
