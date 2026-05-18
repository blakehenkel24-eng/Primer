import { z } from "zod";

const TavilyResponseSchema = z.object({
  results: z.array(z.object({
    title: z.string(),
    url: z.string(),
    content: z.string(),
    score: z.number(),
    published_date: z.string().optional(),
  })),
});

export interface TavilySearchOptions {
  query: string;
  maxResults?: number;
  searchDepth?: "basic" | "advanced";
}

export interface TavilyResult {
  title: string;
  url: string;
  content: string;
  score: number;
  publishedDate?: string;
}

export async function searchTavily(options: TavilySearchOptions): Promise<TavilyResult[]> {
  const { query, maxResults = 5, searchDepth = "advanced" } = options;

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: process.env.TAVILY_API_KEY,
      query,
      max_results: maxResults,
      search_depth: searchDepth,
    }),
  });

  if (!response.ok) {
    throw new Error(`Tavily search failed: ${response.status} ${response.statusText}`);
  }

  const data = TavilyResponseSchema.parse(await response.json());
  return data.results.map((r) => ({
    title: r.title,
    url: r.url,
    content: r.content,
    score: r.score,
    publishedDate: r.published_date,
  }));
}

export async function batchSearchTavily(queries: TavilySearchOptions[]): Promise<Map<string, TavilyResult[]>> {
  const results = new Map<string, TavilyResult[]>();
  const batchSize = 8;
  for (let i = 0; i < queries.length; i += batchSize) {
    const batch = queries.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map((q) => searchTavily(q).catch(() => [] as TavilyResult[]))
    );
    batch.forEach((q, idx) => results.set(q.query, batchResults[idx]));
  }
  return results;
}
