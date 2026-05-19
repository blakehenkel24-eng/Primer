import { createHash } from "crypto";
import { readFileSync } from "fs";
import { join } from "path";
import { SECTION_ORDER } from "@/types/primer";
import type { MarketSizing } from "@/lib/ai/schemas/market-sizing";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { GatheredSource } from "@/lib/inngest/functions/steps/source-gathering";

export interface FixtureBundle {
  slug: string;
  industry: string;
  geography: string;
  naics: string[];
  sources: GatheredSource[];
  marketSizing: MarketSizing;
}

export interface DimensionScore {
  passRate: number;
  value: number;
}

export interface RunScorecard {
  actionTitleCompliance: DimensionScore;
  citationDensity: DimensionScore;
  sourceTierMix: DimensionScore;
  triangulation: DimensionScore;
  hallucinationRate: DimensionScore;
  completeness: DimensionScore;
  narrativeCoherence: DimensionScore;
  portability: DimensionScore;
  voice: DimensionScore;
  calibratedHumility: DimensionScore;
  overallPassRate: number;
  sectionsPassed: number;
  sectionsTotal: number;
}

export const SCORECARD_DIMENSIONS = [
  "actionTitleCompliance",
  "citationDensity",
  "sourceTierMix",
  "triangulation",
  "hallucinationRate",
  "completeness",
  "narrativeCoherence",
  "portability",
  "voice",
  "calibratedHumility",
] as const;

export type ScorecardDimension = (typeof SCORECARD_DIMENSIONS)[number];

export const FIXTURE_SLUGS = [
  "hvac-services-us",
  "behavioral-health-us",
  "mep-engineering-us",
  "industrial-distribution-us",
  "specialty-cdd-us",
];

export function promptHash(): string {
  const prompt = readFileSync(
    join(process.cwd(), "src/lib/ai/prompts/section-drafting.ts"),
    "utf8"
  );
  return createHash("sha256").update(prompt).digest("hex").slice(0, 12);
}

export function loadFixture(slug: string): FixtureBundle {
  const dir = join(process.cwd(), "tests/evals/section-drafting/fixtures", slug);
  const industry = JSON.parse(readFileSync(join(dir, "industry.json"), "utf8")) as {
    industry: string;
    geography: string;
    naics: string[];
  };
  const sources = JSON.parse(readFileSync(join(dir, "sources.json"), "utf8")) as GatheredSource[];
  const marketSizing = JSON.parse(
    readFileSync(join(dir, "market-sizing.json"), "utf8")
  ) as MarketSizing;

  return { slug, ...industry, sources, marketSizing };
}

export function actionTitlePass(title: string): boolean {
  return /(\d|\b(is|are|has|have|will|grew|grows|growing|declined|reaches|dominates|leads|accounts|represents|drives|remains|faces|exceeds|totals|generates|captures|concentrates|centers|wins|win|favors|caps|shifts|rewards|requires|creates|reduces|increases)\b)/i.test(
    title
  );
}

export function citationDensity(content: string): number {
  const claims = content
    .split(/(?<=[.!?])\s+/)
    .map((claim) => claim.trim())
    .filter((claim) =>
      /(\d|%|\$|CAGR|market|growth|revenue|margin|share|regulation|deal|acquisition|labor|capacity|demand|supply|rate|public|private|PE|Medicare|BLS|Census|SEC)/i.test(
        claim
      )
    );
  if (claims.length === 0) return 1;
  return claims.filter((claim) => /\[\d+\]/.test(claim)).length / claims.length;
}

export function sourceTierMix(sources: GatheredSource[]): { t1: number; t2: number; t3: number; pass: boolean } {
  if (sources.length === 0) return { t1: 0, t2: 0, t3: 1, pass: false };
  const t1 = sources.filter((source) => source.tier === 1).length / sources.length;
  const t2 = sources.filter((source) => source.tier === 2).length / sources.length;
  const t3 = sources.filter((source) => source.tier === 3).length / sources.length;
  return { t1, t2, t3, pass: t1 + t2 >= 0.6 };
}

export function triangulationPass(section: SectionDraft): boolean | "n/a" {
  if (section.sectionNumber !== 3) return "n/a";
  return /top[-\s]?down/i.test(section.content) &&
    /bottom[-\s]?up/i.test(section.content) &&
    /reconciliation|reconcile|gap/i.test(section.content);
}

export function completenessPass(section: SectionDraft): { pass: boolean; missing: string[] } {
  const checks: Record<number, Array<[string, RegExp]>> = {
    1: [["findings", /finding|takeaway|implication/i]],
    2: [["scope", /scope|in-scope|out-of-scope|NAICS/i]],
    3: [["triangulation", /top[-\s]?down|bottom[-\s]?up|reconciliation/i]],
    4: [["growth", /CAGR|growth|driver|forecast/i]],
    5: [["value chain", /value chain|margin|stage|supplier|customer/i]],
    6: [["five forces", /supplier|buyer|substitute|rivalry|entrant/i]],
    7: [["landscape", /share|HHI|fragment|concentration|strategic group/i]],
    8: [["players", /player|revenue|ownership|differentiation/i]],
    9: [["M&A", /M&A|deal|acquisition|multiple|sponsor/i]],
    10: [["regulatory", /regulation|compliance|federal|state|agency/i]],
    11: [["technology", /technology|AI|automation|software|disruption/i]],
    12: [["outlook", /outlook|scenario|risk|implication|forecast/i]],
  };
  const missing = (checks[section.sectionNumber] ?? []).filter(([, rx]) => !rx.test(section.content)).map(([label]) => label);
  return { pass: missing.length === 0, missing };
}

export function voicePass(content: string): { pass: boolean; aiTells: string[] } {
  const aiTells = [
    "In conclusion",
    "Moving forward",
    "growing rapidly",
    "key players include",
    "appears to",
    "may suggest",
    "could indicate",
  ].filter((tell) => content.toLowerCase().includes(tell.toLowerCase()));
  return { pass: aiTells.length === 0, aiTells };
}

export function portabilityPass(content: string): { pass: boolean; assets: string[] } {
  const checks: Array<[string, RegExp]> = [
    ["table", /\|.+\||table:/i],
    ["chart spec", /chart|axis|plot|2x2|matrix/i],
    ["player profile", /profile|ownership|differentiation|revenue/i],
    ["value-chain stage", /stage|margin pool|value chain/i],
  ];
  const assets = checks.filter(([, rx]) => rx.test(content)).map(([label]) => label);
  return { pass: assets.length >= 1, assets };
}

export function narrativeCoherencePass(sections: SectionDraft[]): boolean {
  const ordered = sections
    .slice()
    .sort((a, b) => a.sectionNumber - b.sectionNumber);
  const titles = ordered.map((section) => section.title);
  const joinedTitles = titles.join(" ");
  const allTitlesAreFindings = titles.every(actionTitlePass);
  const hasCoherenceWarning = /\bcontradicts?\b|\bgeneric\b/i.test(joinedTitles);
  const repeatsSameFinding =
    new Set(titles.map((title) => title.toLowerCase().replace(/\s+/g, " ").trim())).size <
    titles.length;

  return allTitlesAreFindings && !hasCoherenceWarning && !repeatsSameFinding;
}

export function requiredSectionTypesPresent(sections: SectionDraft[]): boolean {
  const expected = SECTION_ORDER.map((section) => section.type);
  return expected.every((type) => sections.some((section) => section.sectionType === type));
}
