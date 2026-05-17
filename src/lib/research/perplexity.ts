export interface PerplexityResult {
  answer: string;
  citations: string[];
}

export async function queryPerplexity(query: string): Promise<PerplexityResult> {
  const response = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.PERPLEXITY_API_KEY}`,
    },
    body: JSON.stringify({
      model: "sonar",
      messages: [
        { role: "system", content: "You are a research analyst. Provide detailed, factual answers with specific data points." },
        { role: "user", content: query },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Perplexity query failed: ${response.status}`);
  }

  const data = await response.json();
  return {
    answer: data.choices?.[0]?.message?.content ?? "",
    citations: data.citations ?? [],
  };
}

export async function batchQueryPerplexity(queries: string[]): Promise<Map<string, PerplexityResult>> {
  const results = new Map<string, PerplexityResult>();
  for (const query of queries) {
    try {
      results.set(query, await queryPerplexity(query));
    } catch {
      results.set(query, { answer: "", citations: [] });
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return results;
}
