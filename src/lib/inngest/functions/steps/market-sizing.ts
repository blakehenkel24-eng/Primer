import { callClaudeStructured } from "@/lib/ai/anthropic";
import { MarketSizingSchema } from "@/lib/ai/schemas/market-sizing";
import {
  MARKET_SIZING_SYSTEM,
  buildMarketSizingPrompt,
} from "@/lib/ai/prompts/market-sizing";
import type { MarketSizing } from "@/lib/ai/schemas/market-sizing";
import type { GatheredSource } from "./source-gathering";

export async function runMarketSizing(
  industry: string,
  geography: string,
  sources: GatheredSource[]
): Promise<MarketSizing> {
  // Prefer market-sizing section sources and tier-1 sources
  const relevantSources = sources
    .filter((s) => s.sectionNumber === 3 || s.tier === 1)
    .slice(0, 15)
    .map((s) => ({
      title: s.title,
      url: s.url,
      content: s.content,
      tier: s.tier,
    }));

  return callClaudeStructured({
    systemPrompt: MARKET_SIZING_SYSTEM,
    userPrompt: buildMarketSizingPrompt({ industry, geography, sources: relevantSources }),
    schema: MarketSizingSchema,
    schemaName: "market_sizing",
    schemaDescription: "Triangulated market sizing",
    maxTokens: 4096,
  });
}
