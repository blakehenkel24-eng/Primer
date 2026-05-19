import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { z } from "zod";

const OverallSchema = z.enum(["pass", "fail"]);

export const FounderCalibrationSampleSchema = z.object({
  fixture: z.string(),
  sectionNumber: z.number().min(1).max(12),
  judgeOverall: OverallSchema,
  founderOverall: OverallSchema,
  founderNotes: z.string().optional(),
});

export const FounderCalibrationInputSchema = z.object({
  samples: z.array(FounderCalibrationSampleSchema),
});

export type FounderCalibrationInput = z.infer<typeof FounderCalibrationInputSchema>;
export type FounderCalibrationSample = z.infer<typeof FounderCalibrationSampleSchema>;

export interface FounderCalibrationStatus {
  trusted: boolean;
  sampleCount: number;
  disagreementRate: number;
  threshold: number;
  disagreements: FounderCalibrationSample[];
  summary: string;
}

const DEFAULT_THRESHOLD = 0.2;

export function evaluateFounderCalibration(
  input: FounderCalibrationInput,
  threshold = DEFAULT_THRESHOLD
): FounderCalibrationStatus {
  const parsed = FounderCalibrationInputSchema.parse(input);
  const disagreements = parsed.samples.filter((sample) => sample.judgeOverall !== sample.founderOverall);
  const sampleCount = parsed.samples.length;
  const disagreementRate = sampleCount === 0 ? 1 : disagreements.length / sampleCount;
  const trusted = sampleCount > 0 && disagreementRate <= threshold;

  return {
    trusted,
    sampleCount,
    disagreementRate,
    threshold,
    disagreements,
    summary: trusted
      ? `founder-calibrated: ${(disagreementRate * 100).toFixed(1)}% judge/founder disagreement across ${sampleCount} samples`
      : `not founder-calibrated: ${(disagreementRate * 100).toFixed(1)}% judge/founder disagreement across ${sampleCount} samples`,
  };
}

export function readFounderCalibration(baseDir = join(process.cwd(), "tests/evals/section-drafting")): FounderCalibrationStatus {
  const path = join(baseDir, "founder-calibration.json");
  if (!existsSync(path)) {
    return {
      trusted: false,
      sampleCount: 0,
      disagreementRate: 1,
      threshold: DEFAULT_THRESHOLD,
      disagreements: [],
      summary: "not founder-calibrated: missing tests/evals/section-drafting/founder-calibration.json",
    };
  }

  const input = JSON.parse(readFileSync(path, "utf8")) as FounderCalibrationInput;
  return evaluateFounderCalibration(input);
}
