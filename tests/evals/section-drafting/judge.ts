import {
  actionTitlePass,
  citationDensity,
  completenessPass,
  narrativeCoherencePass,
  portabilityPass,
  requiredSectionTypesPresent,
  sourceTierMix,
  triangulationPass,
  voicePass,
  type FixtureBundle,
  type RunScorecard,
} from "./scorecard";
import type { SectionDraft } from "@/lib/ai/schemas/section";

export interface JudgeVerdict {
  sectionNumber: number;
  scores: {
    actionTitleCompliance: { pass: boolean; reasoning: string };
    citationDensity: { value: number; pass: boolean };
    sourceTierMix: { t1: number; t2: number; t3: number; pass: boolean };
    triangulation: { pass: boolean | "n/a"; reasoning: string };
    hallucinationRate: { value: number; pass: boolean; failing_claims: string[] };
    completeness: { pass: boolean; missing: string[] };
    narrativeCoherence: { pass: boolean; reasoning: string };
    portability: { pass: boolean; portable_assets: string[] };
    voice: { pass: boolean; ai_tells: string[] };
    calibratedHumility: { pass: boolean; reasoning: string };
  };
  overall: "pass" | "fail";
  topFix: string;
}

export interface PrimerVerdict {
  fixture: string;
  sectionVerdicts: JudgeVerdict[];
  overall: "pass" | "fail";
}

export function judgeSection(section: SectionDraft, fixture: FixtureBundle, primerSections: SectionDraft[]): JudgeVerdict {
  const sectionSources = fixture.sources.filter((source) => source.sectionNumber === section.sectionNumber);
  const mix = sourceTierMix(sectionSources.length > 0 ? sectionSources : fixture.sources);
  const density = citationDensity(section.content);
  const triangulation = triangulationPass(section);
  const completeness = completenessPass(section);
  const voice = voicePass(section.content);
  const portability = portabilityPass(section.content);
  const coherent = narrativeCoherencePass(primerSections);
  const humility = /proxy|thin|sparse|disclosed|triangulat/i.test(section.content);
  const hallucinationRate = section.citations.length === 0 ? 1 : 0;

  const passes = [
    actionTitlePass(section.title),
    density >= 0.85,
    mix.pass,
    triangulation === "n/a" ? true : triangulation,
    hallucinationRate < 0.02,
    completeness.pass,
    coherent,
    portability.pass,
    voice.pass,
    humility,
  ];

  return {
    sectionNumber: section.sectionNumber,
    scores: {
      actionTitleCompliance: {
        pass: actionTitlePass(section.title),
        reasoning: actionTitlePass(section.title) ? "Title states finding." : "Title names topic.",
      },
      citationDensity: { value: density, pass: density >= 0.85 },
      sourceTierMix: mix,
      triangulation: {
        pass: triangulation,
        reasoning: triangulation === "n/a" ? "Not Section 3." : triangulation ? "Top-down, bottom-up, and reconciliation present." : "Missing sizing triangulation.",
      },
      hallucinationRate: {
        value: hallucinationRate,
        pass: hallucinationRate < 0.02,
        failing_claims: hallucinationRate === 0 ? [] : ["No citations available to support claims."],
      },
      completeness,
      narrativeCoherence: {
        pass: coherent,
        reasoning: coherent ? "Titles read as a coherent finding stack." : "Titles are topic-like or incoherent.",
      },
      portability: {
        pass: portability.pass,
        portable_assets: portability.assets,
      },
      voice: {
        pass: voice.pass,
        ai_tells: voice.aiTells,
      },
      calibratedHumility: {
        pass: humility,
        reasoning: humility ? "Acknowledges proxy limits where data is sparse." : "Does not explain uncertainty or proxies.",
      },
    },
    overall: passes.every(Boolean) ? "pass" : "fail",
    topFix: topFix({
      actionTitle: actionTitlePass(section.title),
      density,
      tier: mix.pass,
      triangulation,
      completeness: completeness.pass,
      voice: voice.pass,
      portability: portability.pass,
      humility,
    }),
  };
}

export function judgePrimer(fixture: FixtureBundle, sections: SectionDraft[]): PrimerVerdict {
  const sectionVerdicts = sections.map((section) => judgeSection(section, fixture, sections));
  const allTypesPresent = requiredSectionTypesPresent(sections);
  const overall = allTypesPresent && sectionVerdicts.every((verdict) => verdict.overall === "pass") ? "pass" : "fail";
  return { fixture: fixture.slug, sectionVerdicts, overall };
}

export function aggregateRun(verdicts: PrimerVerdict[]): RunScorecard {
  const sections = verdicts.flatMap((verdict) => verdict.sectionVerdicts);
  const sectionCount = Math.max(sections.length, 1);
  const passRate = (fn: (verdict: JudgeVerdict) => boolean) =>
    sections.filter(fn).length / sectionCount;
  const mean = (fn: (verdict: JudgeVerdict) => number) =>
    sections.reduce((sum, verdict) => sum + fn(verdict), 0) / sectionCount;

  return {
    actionTitleCompliance: {
      passRate: passRate((verdict) => verdict.scores.actionTitleCompliance.pass),
      value: passRate((verdict) => verdict.scores.actionTitleCompliance.pass),
    },
    citationDensity: {
      passRate: passRate((verdict) => verdict.scores.citationDensity.pass),
      value: mean((verdict) => verdict.scores.citationDensity.value),
    },
    sourceTierMix: {
      passRate: passRate((verdict) => verdict.scores.sourceTierMix.pass),
      value: mean((verdict) => verdict.scores.sourceTierMix.t1 + verdict.scores.sourceTierMix.t2),
    },
    triangulation: {
      passRate: passRate((verdict) => verdict.scores.triangulation.pass === "n/a" || verdict.scores.triangulation.pass),
      value: passRate((verdict) => verdict.scores.triangulation.pass === "n/a" || verdict.scores.triangulation.pass),
    },
    hallucinationRate: {
      passRate: passRate((verdict) => verdict.scores.hallucinationRate.pass),
      value: mean((verdict) => verdict.scores.hallucinationRate.value),
    },
    completeness: {
      passRate: passRate((verdict) => verdict.scores.completeness.pass),
      value: passRate((verdict) => verdict.scores.completeness.pass),
    },
    narrativeCoherence: {
      passRate: passRate((verdict) => verdict.scores.narrativeCoherence.pass),
      value: passRate((verdict) => verdict.scores.narrativeCoherence.pass),
    },
    portability: {
      passRate: passRate((verdict) => verdict.scores.portability.pass),
      value: passRate((verdict) => verdict.scores.portability.pass),
    },
    voice: {
      passRate: passRate((verdict) => verdict.scores.voice.pass),
      value: passRate((verdict) => verdict.scores.voice.pass),
    },
    calibratedHumility: {
      passRate: passRate((verdict) => verdict.scores.calibratedHumility.pass),
      value: passRate((verdict) => verdict.scores.calibratedHumility.pass),
    },
    overallPassRate: passRate((verdict) => verdict.overall === "pass"),
    sectionsPassed: sections.filter((verdict) => verdict.overall === "pass").length,
    sectionsTotal: sections.length,
  };
}

function topFix(input: {
  actionTitle: boolean;
  density: number;
  tier: boolean;
  triangulation: boolean | "n/a";
  completeness: boolean;
  voice: boolean;
  portability: boolean;
  humility: boolean;
}): string {
  if (!input.actionTitle) return "Rewrite title as a finding.";
  if (input.density < 0.85) return "Add inline citations to substantive claims.";
  if (!input.tier) return "Use more Tier 1/2 sources for evidence.";
  if (input.triangulation === false) return "Add top-down, bottom-up, and reconciliation logic.";
  if (!input.completeness) return "Fill missing section-specific requirements.";
  if (!input.voice) return "Remove hedging and generic AI transitions.";
  if (!input.portability) return "Add partner-ready table/chart/profile asset.";
  if (!input.humility) return "State data limits and proxy triangulation.";
  return "No fix needed.";
}
