import { z } from "zod";
import { callClaudeStructured } from "@/lib/ai/anthropic";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { FixtureBundle } from "./scorecard";
import type { JudgeVerdict, PrimerVerdict } from "./judge";

const BooleanPassSchema = z.object({ pass: z.boolean(), reasoning: z.string() });

export const LiveJudgeVerdictSchema = z.object({
  sectionNumber: z.number().min(1).max(12),
  scores: z.object({
    actionTitleCompliance: BooleanPassSchema,
    citationDensity: z.object({ value: z.number().min(0).max(1), pass: z.boolean() }),
    sourceTierMix: z.object({
      t1: z.number().min(0).max(1),
      t2: z.number().min(0).max(1),
      t3: z.number().min(0).max(1),
      pass: z.boolean(),
    }),
    triangulation: z.object({ pass: z.union([z.boolean(), z.literal("n/a")]), reasoning: z.string() }),
    hallucinationRate: z.object({
      value: z.number().min(0).max(1),
      pass: z.boolean(),
      failing_claims: z.array(z.string()),
    }),
    completeness: z.object({ pass: z.boolean(), missing: z.array(z.string()) }),
    narrativeCoherence: BooleanPassSchema,
    portability: z.object({ pass: z.boolean(), portable_assets: z.array(z.string()) }),
    voice: z.object({ pass: z.boolean(), ai_tells: z.array(z.string()) }),
    calibratedHumility: BooleanPassSchema,
  }),
  overall: z.enum(["pass", "fail"]),
  topFix: z.string(),
}) satisfies z.ZodType<JudgeVerdict>;

export type LiveJudgeVerdict = z.infer<typeof LiveJudgeVerdictSchema>;

export interface JudgeCallInput {
  fixture: FixtureBundle;
  section: SectionDraft;
  primerSections: SectionDraft[];
  voteIndex: number;
}

export interface LiveJudgeOptions {
  votesPerSection?: number;
  callJudge?: (input: JudgeCallInput) => Promise<JudgeVerdict>;
}

const LIVE_JUDGE_SYSTEM = `You are an LLM-as-judge for Primer section-drafting evals.

You are not the drafter. Grade as a skeptical founder and senior consulting partner.
Use the scorecard exactly:
- action titles must state a finding, not a topic
- citation density measures substantive claims with inline citations
- source tier mix should favor Tier 1 and Tier 2 evidence
- Section 3 must include top-down, bottom-up, and reconciliation
- hallucinations are claims unsupported by the provided source bundle
- completeness is section-specific coverage
- narrative coherence is fit with the whole primer
- portability means the section contains partner-ready tables, charts, profiles, or frameworks
- voice should avoid generic AI tells
- calibrated humility should name evidence gaps, proxies, or confidence limits when precision is thin

Return only the structured verdict. Be consistent and harsh; pass means a founder would trust this section in the eval loop.`;

export async function judgePrimerLive(
  fixture: FixtureBundle,
  sections: SectionDraft[],
  options: LiveJudgeOptions = {}
): Promise<PrimerVerdict> {
  const votesPerSection = options.votesPerSection ?? 3;
  const callJudge = options.callJudge ?? callLiveJudge;
  const sectionVerdicts: JudgeVerdict[] = [];

  for (const section of sections) {
    const votes: JudgeVerdict[] = [];
    for (let index = 1; index <= votesPerSection; index += 1) {
      votes.push(await callJudge({ fixture, section, primerSections: sections, voteIndex: index }));
    }
    sectionVerdicts.push(combineJudgeVotes(votes));
  }

  return {
    fixture: fixture.slug,
    sectionVerdicts,
    overall: sectionVerdicts.every((verdict) => verdict.overall === "pass") ? "pass" : "fail",
  };
}

export function combineJudgeVotes(votes: JudgeVerdict[]): JudgeVerdict {
  if (votes.length === 0) throw new Error("Cannot combine zero judge votes");
  const first = votes[0];
  const overall = majority(votes.map((vote) => vote.overall === "pass")) ? "pass" : "fail";

  return {
    sectionNumber: first.sectionNumber,
    scores: {
      actionTitleCompliance: combineBooleanReason(votes, (vote) => vote.scores.actionTitleCompliance),
      citationDensity: combineNumeric(votes, (vote) => vote.scores.citationDensity.value, 0.85, "gte"),
      sourceTierMix: {
        t1: mean(votes.map((vote) => vote.scores.sourceTierMix.t1)),
        t2: mean(votes.map((vote) => vote.scores.sourceTierMix.t2)),
        t3: mean(votes.map((vote) => vote.scores.sourceTierMix.t3)),
        pass: mean(votes.map((vote) => vote.scores.sourceTierMix.t1 + vote.scores.sourceTierMix.t2)) >= 0.6,
      },
      triangulation: {
        pass: combineTriangulation(votes),
        reasoning: combineText(votes.map((vote) => vote.scores.triangulation.reasoning)),
      },
      hallucinationRate: {
        ...combineNumeric(votes, (vote) => vote.scores.hallucinationRate.value, 0.02, "lt"),
        failing_claims: unique(votes.flatMap((vote) => vote.scores.hallucinationRate.failing_claims)),
      },
      completeness: {
        pass: majority(votes.map((vote) => vote.scores.completeness.pass)),
        missing: unique(votes.flatMap((vote) => vote.scores.completeness.missing)),
      },
      narrativeCoherence: combineBooleanReason(votes, (vote) => vote.scores.narrativeCoherence),
      portability: {
        pass: majority(votes.map((vote) => vote.scores.portability.pass)),
        portable_assets: unique(votes.flatMap((vote) => vote.scores.portability.portable_assets)),
      },
      voice: {
        pass: majority(votes.map((vote) => vote.scores.voice.pass)),
        ai_tells: unique(votes.flatMap((vote) => vote.scores.voice.ai_tells)),
      },
      calibratedHumility: combineBooleanReason(votes, (vote) => vote.scores.calibratedHumility),
    },
    overall,
    topFix: mostCommon(votes.filter((vote) => vote.overall === overall).map((vote) => vote.topFix)) ?? first.topFix,
  };
}

async function callLiveJudge(input: JudgeCallInput): Promise<JudgeVerdict> {
  return callClaudeStructured({
    systemPrompt: LIVE_JUDGE_SYSTEM,
    userPrompt: buildLiveJudgePrompt(input),
    schema: LiveJudgeVerdictSchema,
    schemaName: "section_judge_verdict",
    schemaDescription: `Live judge verdict for ${input.fixture.slug} section ${input.section.sectionNumber}`,
    maxTokens: 2048,
  });
}

function buildLiveJudgePrompt(input: JudgeCallInput): string {
  const sectionSources = input.fixture.sources.filter(
    (source) => source.sectionNumber === input.section.sectionNumber
  );
  const sources = sectionSources.length > 0 ? sectionSources : input.fixture.sources.slice(0, 12);
  const primerTitles = input.primerSections
    .slice()
    .sort((a, b) => a.sectionNumber - b.sectionNumber)
    .map((section) => `${section.sectionNumber}. ${section.title}`)
    .join("\n");

  return `Fixture: ${input.fixture.slug}
Industry: ${input.fixture.industry}
Geography: ${input.fixture.geography}
Vote: ${input.voteIndex}

Primer title stack:
${primerTitles}

Section to judge:
${JSON.stringify(input.section, null, 2)}

Relevant source bundle:
${JSON.stringify(sources, null, 2)}

For Section 3 only, market sizing ground truth:
${input.section.sectionNumber === 3 ? JSON.stringify(input.fixture.marketSizing, null, 2) : "n/a"}`;
}

function combineBooleanReason(
  votes: JudgeVerdict[],
  getScore: (vote: JudgeVerdict) => { pass: boolean; reasoning: string }
): { pass: boolean; reasoning: string } {
  return {
    pass: majority(votes.map((vote) => getScore(vote).pass)),
    reasoning: combineText(votes.map((vote) => getScore(vote).reasoning)),
  };
}

function combineNumeric(
  votes: JudgeVerdict[],
  getValue: (vote: JudgeVerdict) => number,
  threshold: number,
  direction: "gte" | "lt"
): { value: number; pass: boolean } {
  const value = mean(votes.map(getValue));
  return { value, pass: direction === "gte" ? value >= threshold : value < threshold };
}

function combineTriangulation(votes: JudgeVerdict[]): boolean | "n/a" {
  if (votes.every((vote) => vote.scores.triangulation.pass === "n/a")) return "n/a";
  return majority(votes.map((vote) => vote.scores.triangulation.pass === true));
}

function majority(values: boolean[]): boolean {
  return values.filter(Boolean).length > values.length / 2;
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function combineText(values: string[]): string {
  return unique(values).join(" | ");
}

function mostCommon(values: string[]): string | undefined {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
}
