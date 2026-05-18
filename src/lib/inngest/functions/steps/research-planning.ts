import { callClaudeStructured } from "@/lib/ai/anthropic";
import { ResearchPlanSchema } from "@/lib/ai/schemas/research-plan";
import {
  RESEARCH_PLANNING_SYSTEM,
  buildResearchPlanningPrompt,
} from "@/lib/ai/prompts/research-planning";
import type { ResearchPlan } from "@/lib/ai/schemas/research-plan";
import type { ScopeOutput } from "@/lib/ai/schemas/scope";

export async function runResearchPlanning(
  scope: ScopeOutput
): Promise<ResearchPlan> {
  return callClaudeStructured({
    systemPrompt: RESEARCH_PLANNING_SYSTEM,
    userPrompt: buildResearchPlanningPrompt(scope),
    schema: ResearchPlanSchema,
    schemaName: "research_plan",
    schemaDescription: "Research query plan for all 12 primer sections",
    maxTokens: 4096,
  });
}
