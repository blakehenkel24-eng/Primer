import { callClaudeStructured } from "@/lib/ai/anthropic";
import { SectionDraftSchema } from "@/lib/ai/schemas/section";
import {
  SECTION_DRAFTING_SYSTEM,
  buildSectionDraftingPrompt,
} from "@/lib/ai/prompts/section-drafting";
import { createAdminClient } from "@/lib/supabase/admin";
import { SECTION_ORDER } from "@/types/primer";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { GatheredSource } from "./source-gathering";

export async function runSectionDrafting(
  primerId: string,
  industry: string,
  geography: string,
  sources: GatheredSource[]
): Promise<SectionDraft[]> {
  const supabase = createAdminClient();
  const drafts: SectionDraft[] = [];

  // Draft in parallel batches of 4 to respect rate limits
  const batchSize = 4;
  for (let i = 0; i < SECTION_ORDER.length; i += batchSize) {
    const batch = SECTION_ORDER.slice(i, i + batchSize);

    const batchResults = await Promise.all(
      batch.map(async (section) => {
        const sectionSources = sources
          .filter((s) => s.sectionNumber === section.number)
          .map((s) => ({
            title: s.title,
            url: s.url,
            content: s.content,
            tier: s.tier,
          }));

        // Fall back to top general sources if none matched this section
        const sourcesToUse =
          sectionSources.length > 0
            ? sectionSources
            : sources
                .slice(0, 10)
                .map((s) => ({
                  title: s.title,
                  url: s.url,
                  content: s.content,
                  tier: s.tier,
                }));

        return callClaudeStructured({
          systemPrompt: SECTION_DRAFTING_SYSTEM,
          userPrompt: buildSectionDraftingPrompt({
            sectionNumber: section.number,
            sectionType: section.type,
            industry,
            geography,
            sources: sourcesToUse,
            priorSections: drafts
              .slice(0, 3)
              .map((d) => ({ title: d.title, summary: d.content.slice(0, 200) })),
          }),
          schema: SectionDraftSchema,
          schemaName: "section_draft",
          schemaDescription: `Draft for section ${section.number}`,
          maxTokens: 4096,
        });
      })
    );

    drafts.push(...batchResults);

    // Persist batch to DB
    await Promise.all(
      batchResults.map((draft) =>
        supabase.from("primer_sections").upsert([
          {
            primer_id: primerId,
            section_number: draft.sectionNumber,
            section_type: draft.sectionType,
            title: draft.title,
            content: draft.content,
            citation_count: draft.citations.length,
          },
        ])
      )
    );
  }

  return drafts;
}
