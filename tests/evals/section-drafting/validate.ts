import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { SCORECARD_DIMENSIONS, type RunScorecard } from "./scorecard";

const base = join(process.cwd(), "tests/evals/section-drafting");
const baselinePath = join(base, "baseline.json");
const latestPath = join(base, "latest.json");
const resultPath = join(process.cwd(), ".omx/specs/autoresearch-section-drafting/result.json");

const baseline = readScorecard(baselinePath);
const latest = readScorecard(latestPath);

const deltas = Object.fromEntries(
  SCORECARD_DIMENSIONS.map((dimension) => [
    dimension,
    latest[dimension].value - baseline[dimension].value,
  ])
);
const regressed = SCORECARD_DIMENSIONS.filter(
  (dimension) => latest[dimension].value < baseline[dimension].value - 0.05
);
const improvedTarget = latest.actionTitleCompliance.value > baseline.actionTitleCompliance.value;
const pass =
  latest.overallPassRate >= baseline.overallPassRate &&
  improvedTarget &&
  regressed.length === 0;

const result = {
  status: pass ? "passed" : "failed",
  passed: pass,
  summary: pass
    ? "section drafting eval improved target dimension without material regression"
    : "section drafting eval did not satisfy acceptance criteria",
  baseline: {
    overallPassRate: baseline.overallPassRate,
    actionTitleCompliance: baseline.actionTitleCompliance.value,
  },
  latest: {
    overallPassRate: latest.overallPassRate,
    actionTitleCompliance: latest.actionTitleCompliance.value,
  },
  deltas,
  regressed,
};

writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(`${result.status}: ${result.summary}`);

function readScorecard(path: string): RunScorecard {
  if (!existsSync(path)) throw new Error(`Missing eval artifact: ${path}`);
  const parsed = JSON.parse(readFileSync(path, "utf8")) as { manifest: { scorecard: RunScorecard } };
  return parsed.manifest.scorecard;
}
