import { callClaudeStructured } from "@/lib/ai/anthropic";
import { ScopeOutputSchema } from "@/lib/ai/schemas/scope";
import {
  SCOPE_CLARIFICATION_SYSTEM,
  buildScopeUserPrompt,
} from "@/lib/ai/prompts/scope-clarification";
import type { ScopeOutput } from "@/lib/ai/schemas/scope";

export async function runScopeClarification(input: {
  industry: string;
  geography: string;
  scopeNotes?: string;
}): Promise<ScopeOutput> {
  return callClaudeStructured({
    systemPrompt: SCOPE_CLARIFICATION_SYSTEM,
    userPrompt: buildScopeUserPrompt(input),
    schema: ScopeOutputSchema,
    schemaName: "scope_output",
    schemaDescription: "Structured scope definition for the industry primer",
  });
}
