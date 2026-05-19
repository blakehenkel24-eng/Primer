import { callClaudeStructured } from "@/lib/ai/anthropic";
import { SectionDraftSchema } from "@/lib/ai/schemas/section";
import {
  SECTION_DRAFTING_SYSTEM,
  buildSectionDraftingPrompt,
} from "@/lib/ai/prompts/section-drafting";
import { createAdminClient } from "@/lib/supabase/admin";
import { SECTION_ORDER } from "@/types/primer";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { MarketSizing } from "@/lib/ai/schemas/market-sizing";
import type { GatheredSource } from "./source-gathering";

export function buildPriorSectionContext(
  sections: SectionDraft[],
  maxSummaryChars = 240
): Array<{ title: string; summary: string }> {
  return sections
    .slice()
    .sort((a, b) => a.sectionNumber - b.sectionNumber)
    .map((section) => ({
      title: section.title,
      summary: section.content
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxSummaryChars),
    }));
}

export async function runSectionDrafting(
  primerId: string,
  industry: string,
  geography: string,
  sources: GatheredSource[],
  marketSizing?: MarketSizing
): Promise<SectionDraft[]> {
  const supabase = createAdminClient();
  const drafts: SectionDraft[] = [];

  // Draft in parallel batches of 3 to respect output token rate limits (8k/min org limit)
  // Actual output per section ≈ 1,500 tokens; 3 × 1,500 = 4,500/batch, under 8k
  // callWithRetry() handles any edge-case 429s gracefully
  const batchSize = 3;
  const BATCH_DELAY_MS = 2_000; // 2s buffer between batches for rate limit headroom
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
            priorSections: buildPriorSectionContext(drafts),
            marketSizing: section.number === 3 ? marketSizing : undefined,
          }),
          schema: SectionDraftSchema,
          schemaName: "section_draft",
          schemaDescription: `Draft for section ${section.number}`,
          maxTokens: 3072,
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

    // Brief pause between batches to spread output token rate limit (8k/min)
    if (i + batchSize < SECTION_ORDER.length) {
      await new Promise((r) => setTimeout(r, BATCH_DELAY_MS));
    }
  }

  return drafts;
}

/**
 * Re-draft only specific sections (used by reflection loop).
 * Much faster than re-drafting all 12.
 */
export async function redraftSections(
  primerId: string,
  industry: string,
  geography: string,
  sources: GatheredSource[],
  existingSections: SectionDraft[],
  sectionNumbers: number[],
  marketSizing?: MarketSizing
): Promise<SectionDraft[]> {
  const supabase = createAdminClient();
  const sectionsToRedraft = SECTION_ORDER.filter((s) =>
    sectionNumbers.includes(s.number)
  );

  // Re-draft sequentially to avoid rate limits (typically 2-3 sections)
  const redrafted: SectionDraft[] = [];
  for (const section of sectionsToRedraft) {
    const sectionSources = sources
      .filter((s) => s.sectionNumber === section.number)
      .map((s) => ({
        title: s.title,
        url: s.url,
        content: s.content,
        tier: s.tier,
      }));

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

    const draft = await callClaudeStructured({
      systemPrompt: SECTION_DRAFTING_SYSTEM,
      userPrompt: buildSectionDraftingPrompt({
        sectionNumber: section.number,
        sectionType: section.type,
        industry,
        geography,
        sources: sourcesToUse,
        priorSections: buildPriorSectionContext(
          existingSections.filter((d) => !sectionNumbers.includes(d.sectionNumber))
        ),
        marketSizing: section.number === 3 ? marketSizing : undefined,
      }),
      schema: SectionDraftSchema,
      schemaName: "section_draft",
      schemaDescription: `Re-draft for section ${section.number}`,
      maxTokens: 3072,
    });
    redrafted.push(draft);
  }

  // Persist redrafted sections
  await Promise.all(
    redrafted.map((draft) =>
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

  // Merge: replace failed sections in existing array
  const merged = existingSections.map((existing) => {
    const replacement = redrafted.find(
      (r) => r.sectionNumber === existing.sectionNumber
    );
    return replacement ?? existing;
  });

  return merged;
}
