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

const QUALITY_THRESHOLDS = {
  citationDensity: 0.85,
  actionTitleCompliance: 0.9,
} as const;

export function evaluateLocalQuality(
  sections: SectionDraft[],
  sources: GatheredSource[]
): AssemblyResult {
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
  const tierMixPass = passesSourceTierThreshold(localTierMix);

  const failedSectionNumbers = new Set<number>();

  if (localCitationDensity < QUALITY_THRESHOLDS.citationDensity) {
    for (const section of sections) {
      if (calculateCitationDensity(section.content) < QUALITY_THRESHOLDS.citationDensity) {
        failedSectionNumbers.add(section.sectionNumber);
      }
    }
  }

  if (localTitleCompliance < QUALITY_THRESHOLDS.actionTitleCompliance) {
    for (const section of sections) {
      if (calculateActionTitleCompliance([section.title]) < 1) {
        failedSectionNumbers.add(section.sectionNumber);
      }
    }
  }

  if (!triangulationComplete) failedSectionNumbers.add(3);
  if (!tierMixPass) {
    for (const section of sections) failedSectionNumbers.add(section.sectionNumber);
  }

  const overallPass =
    localCitationDensity >= QUALITY_THRESHOLDS.citationDensity &&
    localTitleCompliance >= QUALITY_THRESHOLDS.actionTitleCompliance &&
    tierMixPass &&
    triangulationComplete;

  return {
    qualityReport: {
      citationDensity: localCitationDensity,
      actionTitleCompliance: localTitleCompliance,
      sourceTierMix: localTierMix,
      marketSizingPresent: marketSizingContent.length > 0,
      triangulationComplete,
      overallPass,
      failedSections: Array.from(failedSectionNumbers)
        .sort((a, b) => a - b)
        .map((sectionNumber) => ({
          sectionNumber,
          reason: "Failed one or more deterministic PRD quality gates",
          suggestedFix: "Re-draft section against citation, action-title, source-tier, and triangulation requirements",
        })),
    },
    needsRegen: !overallPass,
    failedSectionNumbers: Array.from(failedSectionNumbers).sort((a, b) => a - b),
  };
}

export async function runAssemblyAndQualityCheck(
  sections: SectionDraft[],
  sources: GatheredSource[]
): Promise<AssemblyResult> {
  const localResult = evaluateLocalQuality(sections, sources);

  if (!localResult.needsRegen) return localResult;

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

  const failedSectionNumbers = new Set([
    ...localResult.failedSectionNumbers,
    ...qualityReport.failedSections.map((f) => f.sectionNumber),
  ]);

  return {
    qualityReport: {
      ...qualityReport,
      overallPass: false,
    },
    needsRegen: true,
    failedSectionNumbers: Array.from(failedSectionNumbers).sort((a, b) => a - b),
  };
}
