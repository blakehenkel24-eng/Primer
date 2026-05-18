export interface PerplexityResult {
  answer: string;
  citations: string[];
}

type PerplexityProvider = "perplexity" | "openrouter";

interface PerplexityRequestConfig {
  endpoint: string;
  model: string;
  headers: Record<string, string>;
}

interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string;
      annotations?: Array<{
        url_citation?: {
          url?: string;
        };
      }>;
    };
  }>;
  citations?: string[];
}

const DEFAULT_PERPLEXITY_MODEL = "sonar";
const DEFAULT_OPENROUTER_MODEL = "perplexity/sonar";

function getPerplexityProvider(): PerplexityProvider {
  const configuredProvider = process.env.PERPLEXITY_PROVIDER?.toLowerCase();
  if (configuredProvider === "openrouter" || configuredProvider === "perplexity") {
    return configuredProvider;
  }

  return process.env.OPENROUTER_API_KEY ? "openrouter" : "perplexity";
}

function getRequestConfig(provider: PerplexityProvider): PerplexityRequestConfig {
  if (provider === "openrouter") {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error("OPENROUTER_API_KEY is required when PERPLEXITY_PROVIDER=openrouter");
    }

    const configuredModel = process.env.PERPLEXITY_MODEL ?? DEFAULT_OPENROUTER_MODEL;
    const model = configuredModel.includes("/") ? configuredModel : `perplexity/${configuredModel}`;

    return {
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      model,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
        "X-Title": "Primer",
      },
    };
  }

  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (!apiKey) {
    throw new Error("PERPLEXITY_API_KEY is required when PERPLEXITY_PROVIDER=perplexity");
  }

  return {
    endpoint: "https://api.perplexity.ai/chat/completions",
    model: process.env.PERPLEXITY_MODEL ?? DEFAULT_PERPLEXITY_MODEL,
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  };
}

function extractCitations(data: ChatCompletionResponse): string[] {
  const topLevelCitations = data.citations ?? [];
  const annotationCitations =
    data.choices?.[0]?.message?.annotations
      ?.map((annotation) => annotation.url_citation?.url)
      .filter((url): url is string => Boolean(url)) ?? [];

  return Array.from(new Set([...topLevelCitations, ...annotationCitations]));
}

export async function queryPerplexity(query: string): Promise<PerplexityResult> {
  const provider = getPerplexityProvider();
  const config = getRequestConfig(provider);

  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...config.headers,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: "system", content: "You are a research analyst. Provide detailed, factual answers with specific data points." },
        { role: "user", content: query },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Perplexity query failed via ${provider}: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as ChatCompletionResponse;
  return {
    answer: data.choices?.[0]?.message?.content ?? "",
    citations: extractCitations(data),
  };
}

export async function batchQueryPerplexity(queries: string[]): Promise<Map<string, PerplexityResult>> {
  const results = new Map<string, PerplexityResult>();

  const settled = await Promise.allSettled(
    queries.map((query) => queryPerplexity(query))
  );

  settled.forEach((outcome, index) => {
    const query = queries[index];
    if (outcome.status === "fulfilled") {
      results.set(query, outcome.value);
    } else {
      results.set(query, { answer: "", citations: [] });
    }
  });

  return results;
}
