import { callClaudeStructured } from "@/lib/ai/anthropic";
import { QualityReportSchema } from "@/lib/ai/schemas/quality-report";
import {
  QUALITY_CHECK_SYSTEM,
  buildQualityCheckPrompt,
} from "@/lib/ai/prompts/quality-check";
import { calculateCitationDensity } from "@/lib/validators/citation-density";
import { calculateActionTitleCompliance } from "@/lib/validators/action-titles";
import {
  calculateSourceTierMix,
  passesSourceTierThreshold,
} from "@/lib/validators/source-tier-mix";
import type { QualityReport } from "@/lib/ai/schemas/quality-report";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { GatheredSource } from "./source-gathering";

export interface AssemblyResult {
  qualityReport: QualityReport;
  needsRegen: boolean;
  failedSectionNumbers: number[];
}

export async function runAssemblyAndQualityCheck(
  sections: SectionDraft[],
  sources: GatheredSource[]
): Promise<AssemblyResult> {
  const allContent = sections.map((s) => s.content).join("\n");
  const marketSizingContent =
    sections.find((s) => s.sectionNumber === 3)?.content ?? "";
  const triangulationComplete =
    /top[-\s]?down/i.test(marketSizingContent) &&
    /bottom[-\s]?up/i.test(marketSizingContent) &&
    /reconciliation|reconcile|gap/i.test(marketSizingContent);
  const localCitationDensity = calculateCitationDensity(allContent);
  const localTitleCompliance = calculateActionTitleCompliance(
    sections.map((s) => s.title)
  );
  const localTierMix = calculateSourceTierMix(sources.map((s) => s.tier));

  // Relaxed thresholds to avoid rate-limit-expensive re-drafts on low API tiers
  // Citations are optional in schema, action titles no longer enforced via refine
  const localPass =
    localCitationDensity >= 0.5 &&
    localTitleCompliance >= 0.5 &&
    passesSourceTierThreshold(localTierMix) &&
    triangulationComplete;

  if (localPass) {
    return {
      qualityReport: {
        citationDensity: localCitationDensity,
        actionTitleCompliance: localTitleCompliance,
        sourceTierMix: localTierMix,
        marketSizingPresent: marketSizingContent.length > 0,
        triangulationComplete,
        overallPass: true,
        failedSections: [],
      },
      needsRegen: false,
      failedSectionNumbers: [],
    };
  }

  // Local checks failed — run Claude for detailed feedback
  const qualityReport = await callClaudeStructured({
    systemPrompt: QUALITY_CHECK_SYSTEM,
    userPrompt: buildQualityCheckPrompt({
      sections: sections.map((s) => ({
        number: s.sectionNumber,
        title: s.title,
        content: s.content,
        citationCount: s.citations.length,
      })),
      sources: sources.map((s) => ({ tier: s.tier, title: s.title })),
    }),
    schema: QualityReportSchema,
    schemaName: "quality_report",
    schemaDescription: "Quality assessment of primer draft",
  });

  return {
    qualityReport,
    needsRegen: !qualityReport.overallPass,
    failedSectionNumbers: qualityReport.failedSections.map(
      (f) => f.sectionNumber
    ),
  };
}
