import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface StructuredOutputOptions<T extends z.ZodType> {
  systemPrompt: string;
  userPrompt: string;
  schema: T;
  schemaName: string;
  schemaDescription: string;
  maxTokens?: number;
  cacheSystemPrompt?: boolean;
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

  const response = await client.messages.create({
    model: "claude-sonnet-4-6-20250514",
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
  });

  const toolUseBlock = response.content.find((block) => block.type === "tool_use");
  if (!toolUseBlock || toolUseBlock.type !== "tool_use") {
    throw new Error("Claude did not return structured output via tool_use");
  }

  const parsed = schema.safeParse(toolUseBlock.input);
  if (!parsed.success) {
    throw new Error(`Schema validation failed: ${parsed.error.message}`);
  }

  return parsed.data;
}

export { client as anthropicClient };
