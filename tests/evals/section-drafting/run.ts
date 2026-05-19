import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { execSync } from "child_process";
import { SECTION_ORDER } from "@/types/primer";
import { buildSectionDraftingPrompt, SECTION_DRAFTING_SYSTEM } from "@/lib/ai/prompts/section-drafting";
import { callClaudeStructured } from "@/lib/ai/anthropic";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import { aggregateRun, judgePrimer } from "./judge";
import { readFounderCalibration } from "./calibration";
import { FIXTURE_SLUGS, loadFixture, promptHash, type FixtureBundle } from "./scorecard";
import { generateMockSections } from "./mock-drafter";
import { judgePrimerLive } from "./live-judge";
import { EvalSectionDraftSchema } from "./eval-section-schema";

interface Args {
  runId: string;
  mode: "mock-baseline" | "mock-current" | "live";
  judge: "deterministic" | "live";
}

const args = parseArgs();
const outputDir = join(process.cwd(), "tests/evals/section-drafting/runs", args.runId);
mkdirSync(outputDir, { recursive: true });

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

async function main(): Promise<void> {
  const started = Date.now();
  const fixtureResults = [];
  if (args.mode === "live" || args.judge === "live") {
    throwIfProjectedCostTooHigh();
  }

  for (const slug of FIXTURE_SLUGS) {
    const fixture = loadFixture(slug);
    const sections = await draftSections(fixture, args.mode);
    const fixtureDir = join(outputDir, slug);
    mkdirSync(fixtureDir, { recursive: true });
    sections.forEach((section) => {
      writeFileSync(
        join(fixtureDir, `section-${section.sectionNumber}.json`),
        `${JSON.stringify(section, null, 2)}\n`
      );
    });
    const verdict = args.judge === "live"
      ? await judgePrimerLive(fixture, sections)
      : judgePrimer(fixture, sections);
    writeFileSync(join(fixtureDir, "verdict.json"), `${JSON.stringify(verdict, null, 2)}\n`);
    fixtureResults.push(verdict);
  }

  const scorecard = aggregateRun(fixtureResults);
  const calibration = readFounderCalibration();
  const trusted = args.judge === "live" && calibration.trusted;
  const manifest = {
    runId: args.runId,
    mode: args.mode,
    judge: args.judge,
    gitSha: execSync("git rev-parse HEAD", { encoding: "utf8" }).trim(),
    promptHash: promptHash(),
    modelId: args.mode === "live" || args.judge === "live" ? "claude-sonnet-4-6" : args.mode,
    timestamp: new Date().toISOString(),
    latencyMs: Date.now() - started,
    estimatedCostUsd: estimateCostUsd(args),
    trusted,
    calibration,
    scorecard,
  };

  writeFileSync(join(outputDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(
    join(process.cwd(), "tests/evals/section-drafting", args.runId === "baseline" ? "baseline.json" : "latest.json"),
    `${JSON.stringify({ manifest, fixtureResults }, null, 2)}\n`
  );

  console.log(
    `${args.runId}: overall ${(scorecard.overallPassRate * 100).toFixed(1)}% | action ${(scorecard.actionTitleCompliance.value * 100).toFixed(1)}% | citations ${(scorecard.citationDensity.value * 100).toFixed(1)}% | judge ${args.judge} | trusted ${trusted ? "yes" : "no"} | cost $${manifest.estimatedCostUsd.toFixed(2)}`
  );
  if (!trusted) {
    console.log(`Scores are directional only: ${calibration.summary}`);
  }
}

async function draftSections(fixture: FixtureBundle, mode: Args["mode"]): Promise<SectionDraft[]> {
  if (mode === "mock-baseline") return generateMockSections(fixture, "baseline");
  if (mode === "mock-current") return generateMockSections(fixture, "current");

  const drafts: SectionDraft[] = [];
  for (const section of SECTION_ORDER) {
    const sectionSources = fixture.sources.filter((source) => source.sectionNumber === section.number);
    const prompt = buildSectionDraftingPrompt({
      sectionNumber: section.number,
      sectionType: section.type,
      industry: fixture.industry,
      geography: fixture.geography,
      sources: sectionSources.length > 0 ? sectionSources : fixture.sources.slice(0, 10),
      priorSections: drafts.map((draft) => ({
        title: draft.title,
        summary: draft.content.slice(0, 200),
      })),
      marketSizing: section.number === 3 ? fixture.marketSizing : undefined,
    });

    // Live mode intentionally runs sequentially to avoid rate-limit noise during eval.
    const draft = await callClaudeStructured({
      systemPrompt: SECTION_DRAFTING_SYSTEM,
      userPrompt: prompt,
      schema: EvalSectionDraftSchema,
      schemaName: "section_draft",
      schemaDescription: `Eval draft for section ${section.number}`,
      maxTokens: 3072,
    });
    drafts.push(draft);
  }
  return drafts;
}

function parseArgs(): Args {
  const runId = getArg("--run-id") ?? `run-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  const mode = (getArg("--mode") ?? "mock-current") as Args["mode"];
  const judge = (getArg("--judge") ?? (mode === "live" ? "live" : "deterministic")) as Args["judge"];
  if (!["mock-baseline", "mock-current", "live"].includes(mode)) {
    throw new Error(`Unsupported mode: ${mode}`);
  }
  if (!["deterministic", "live"].includes(judge)) {
    throw new Error(`Unsupported judge: ${judge}`);
  }
  return { runId, mode, judge };
}

function getArg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function throwIfProjectedCostTooHigh(): void {
  const projected = Number(process.env.SECTION_EVAL_PROJECTED_COST_USD ?? "6");
  if (projected > 10) {
    throw new Error(`Projected eval cost $${projected.toFixed(2)} exceeds $10 stop threshold`);
  }
}

function estimateCostUsd(args: Args): number {
  if (args.mode === "live" && args.judge === "live") return 9;
  if (args.mode === "live") return 6;
  if (args.judge === "live") return 3;
  return 0;
}
