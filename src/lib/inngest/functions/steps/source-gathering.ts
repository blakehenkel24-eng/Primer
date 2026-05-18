import { batchSearchTavily } from "@/lib/research/tavily";
import { batchQueryPerplexity } from "@/lib/research/perplexity";
import { classifySource } from "@/lib/research/source-classifier";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ResearchPlan } from "@/lib/ai/schemas/research-plan";

export interface GatheredSource {
  id: string;
  url: string;
  title: string;
  tier: 1 | 2 | 3;
  content: string;
  sectionNumber: number;
  fetchMethod: "tavily" | "perplexity";
}

export async function runSourceGathering(
  primerId: string,
  researchPlan: ResearchPlan
): Promise<GatheredSource[]> {
  const supabase = createAdminClient();
  const allSources: GatheredSource[] = [];

  // Build tagged Tavily queries (tag with section number for later association)
  const tavilyQueries = researchPlan.sections.flatMap((section) =>
    section.queries.map((q) => ({
      query: q.query,
      maxResults: 3 as const,
      searchDepth: "advanced" as const,
      _sectionNumber: section.sectionNumber,
    }))
  );

  // Run Tavily and Perplexity in parallel — they're independent
  const perplexitySections = [3, 4, 7, 12];
  const perplexityQueries = researchPlan.sections
    .filter((s) => perplexitySections.includes(s.sectionNumber))
    .map((s) => ({ sectionNumber: s.sectionNumber, query: s.queries[0].query }));

  const [tavilyResults, perplexityResults] = await Promise.all([
    batchSearchTavily(
      tavilyQueries.map((q) => ({
        query: q.query,
        maxResults: q.maxResults,
        searchDepth: q.searchDepth,
      }))
    ),
    batchQueryPerplexity(perplexityQueries.map((q) => q.query)),
  ]);

  for (const q of tavilyQueries) {
    const results = tavilyResults.get(q.query) ?? [];
    for (const result of results) {
      allSources.push({
        id: "",
        url: result.url,
        title: result.title,
        tier: classifySource(result.url),
        content: result.content,
        sectionNumber: q._sectionNumber,
        fetchMethod: "tavily",
      });
    }
  }

  for (const { sectionNumber, query } of perplexityQueries) {
    const result = perplexityResults.get(query);
    if (!result?.answer) continue;
    for (const citation of result.citations) {
      allSources.push({
        id: "",
        url: citation,
        title: `Perplexity: ${query.slice(0, 50)}`,
        tier: classifySource(citation),
        content: result.answer,
        sectionNumber,
        fetchMethod: "perplexity",
      });
    }
  }

  // Deduplicate by URL
  const seen = new Map<string, GatheredSource>();
  for (const source of allSources) {
    if (!seen.has(source.url)) seen.set(source.url, source);
  }
  const unique = Array.from(seen.values());

  // Persist sources to DB in parallel batches
  const insertBatchSize = 10;
  for (let i = 0; i < unique.length; i += insertBatchSize) {
    const batch = unique.slice(i, i + insertBatchSize);
    await Promise.all(
      batch.map(async (source) => {
        const { data } = await supabase
          .from("sources")
          .insert({
            url: source.url,
            title: source.title,
            tier: source.tier,
            content_extract: source.content.slice(0, 5000),
            fetch_method: source.fetchMethod,
          })
          .select("id")
          .single();
        if (data) source.id = data.id;
      })
    );
  }

  void primerId; // Referenced in DB calls above via supabase client; kept for future primer_sources linkage
  return unique;
}
