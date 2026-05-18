import Anthropic, { RateLimitError, InternalServerError } from "@anthropic-ai/sdk";
import { z } from "zod";
import { readFileSync } from "fs";
import { join } from "path";

let _client: Anthropic | null = null;

function loadApiKeyFromEnvFile(): string | undefined {
  try {
    const envPath = join(process.cwd(), ".env.local");
    const content = readFileSync(envPath, "utf-8");
    const match = content.match(/^ANTHROPIC_API_KEY=(.+)$/m);
    return match?.[1]?.trim();
  } catch {
    return undefined;
  }
}

function getClient(): Anthropic {
  if (!_client) {
    // process.env may have an empty string from parent shell — fall back to .env.local
    const apiKey = process.env.ANTHROPIC_API_KEY || loadApiKeyFromEnvFile();
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is not set in environment or .env.local");
    }
    _client = new Anthropic({ apiKey });
  }
  return _client;
}

export interface StructuredOutputOptions<T extends z.ZodType> {
  systemPrompt: string;
  userPrompt: string;
  schema: T;
  schemaName: string;
  schemaDescription: string;
  maxTokens?: number;
  cacheSystemPrompt?: boolean;
}

/** Retry with exponential backoff for rate limit (429) and overloaded (529) errors */
async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      const isRateLimit = error instanceof RateLimitError;
      const isOverloaded = error instanceof InternalServerError;
      const isRetryable = isRateLimit || isOverloaded;

      if (isRetryable && attempt < maxRetries) {
        // Use retry-after header if available, otherwise exponential backoff
        const retryAfter = isRateLimit
          ? (error as RateLimitError).headers?.get?.("retry-after")
          : undefined;
        const baseDelay = retryAfter ? parseInt(retryAfter) * 1000 : 30_000;
        const delay = baseDelay * Math.pow(1.5, attempt);
        console.warn(`Rate limited (attempt ${attempt + 1}/${maxRetries + 1}), waiting ${Math.round(delay / 1000)}s...`);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw error;
    }
  }
  throw new Error("Max retries exceeded");
}

export async function callClaudeStructured<T extends z.ZodType>(
  options: StructuredOutputOptions<T>
): Promise<z.infer<T>> {
  const {
    systemPrompt,
    userPrompt,
    schema,
    schemaName,
    schemaDescription,
    maxTokens = 4096,
    cacheSystemPrompt = true,
  } = options;

  const systemContent = cacheSystemPrompt
    ? [{ type: "text" as const, text: systemPrompt, cache_control: { type: "ephemeral" as const } }]
    : [{ type: "text" as const, text: systemPrompt }];

  // Use Zod v4's native toJSONSchema — zod-to-json-schema v3 does not support Zod v4
  const jsonSchema = schema.toJSONSchema() as Anthropic.Tool["input_schema"];

  const response = await callWithRetry(() =>
    getClient().messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: maxTokens,
      system: systemContent,
      messages: [{ role: "user", content: userPrompt }],
      tools: [
        {
          name: schemaName,
          description: schemaDescription,
          input_schema: jsonSchema,
        },
      ],
      tool_choice: { type: "tool", name: schemaName },
    })
  );

  const toolUseBlock = response.content.find((block) => block.type === "tool_use");
  if (!toolUseBlock || toolUseBlock.type !== "tool_use") {
    throw new Error("Claude did not return structured output via tool_use");
  }

  // First attempt: parse directly
  const parsed = schema.safeParse(toolUseBlock.input);
  if (parsed.success) {
    return parsed.data;
  }

  // Second attempt: coerce common issues (null arrays → [], missing fields)
  const coerced = coerceInput(toolUseBlock.input as Record<string, unknown>);
  const reParsed = schema.safeParse(coerced);
  if (reParsed.success) {
    return reParsed.data;
  }

  throw new Error(`Schema validation failed: ${parsed.error.message}`);
}

/** Coerce common Claude output quirks: null→[], single object→[object] */
function coerceInput(input: Record<string, unknown>): Record<string, unknown> {
  const result = { ...input };
  for (const [key, value] of Object.entries(result)) {
    // null or undefined → empty array (for fields that should be arrays)
    if (value === null || value === undefined) {
      result[key] = [];
    }
    // Single object where array expected → wrap in array
    else if (typeof value === "object" && !Array.isArray(value) && key !== "topDown" && key !== "bottomUp" && key !== "reconciliation" && key !== "sourceTierMix") {
      // Only wrap if the key name suggests a collection
      if (key.endsWith("s") || key === "citations" || key === "sections" || key === "queries") {
        result[key] = [value];
      }
    }
  }
  return result;
}

export { getClient as getAnthropicClient };
