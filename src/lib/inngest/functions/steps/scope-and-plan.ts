import { callClaudeStructured } from "@/lib/ai/anthropic";
import { ScopeAndPlanSchema } from "@/lib/ai/schemas/scope-and-plan";
import {
  SCOPE_AND_PLAN_SYSTEM,
  buildScopeAndPlanPrompt,
} from "@/lib/ai/prompts/scope-and-plan";
import type { ScopeAndPlan } from "@/lib/ai/schemas/scope-and-plan";

/**
 * Combined scope clarification + research planning in a single Claude call.
 * Replaces two sequential calls, saving ~25s of API round-trip.
 */
export async function runScopeAndPlan(input: {
  industry: string;
  geography: string;
  scopeNotes?: string;
}): Promise<ScopeAndPlan> {
  return callClaudeStructured({
    systemPrompt: SCOPE_AND_PLAN_SYSTEM,
    userPrompt: buildScopeAndPlanPrompt(input),
    schema: ScopeAndPlanSchema,
    schemaName: "scope_and_plan",
    schemaDescription: "Combined scope definition and research query plan",
    maxTokens: 8192,
  });
}
