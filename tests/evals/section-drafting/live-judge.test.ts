import { describe, expect, it } from "vitest";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { FixtureBundle } from "./scorecard";
import { combineJudgeVotes, judgePrimerLive } from "./live-judge";

const section: SectionDraft = {
  sectionNumber: 1,
  sectionType: "executive_summary",
  title: "HVAC services rewards operators that can prove local density",
  content:
    "HVAC services has durable replacement demand, but labor density and pricing discipline shape returns [1].",
  citations: [
    {
      claimText: "replacement demand is durable",
      sourceTitle: "Fixture source",
      tier: 1,
      footnoteNumber: 1,
    },
  ],
};

const fixture: FixtureBundle = {
  slug: "hvac-services-us",
  industry: "U.S. HVAC Services",
  geography: "United States",
  naics: ["238220"],
  sources: [
    {
      id: "source-1",
      url: "https://example.com/source-1",
      title: "Fixture source",
      tier: 1,
      content: "Evidence about durable replacement demand and local density.",
      sectionNumber: 1,
      fetchMethod: "tavily",
    },
  ],
  marketSizing: {
    topDown: {
      totalMarket: "$120B",
      methodology: "Top-down market estimate",
      sources: ["Fixture source"],
      adjustments: [],
    },
    bottomUp: {
      totalMarket: "$110B",
      methodology: "Bottom-up market estimate",
      sources: ["Fixture source"],
      factors: ["Establishments", "Revenue per establishment"],
    },
    reconciliation: {
      gapPercent: 8,
      explanation: "Fixture reconciliation",
      preferredEstimate: "top_down",
      confidence: "medium",
    },
  },
};

function vote(overall: "pass" | "fail", citationDensity: number) {
  return {
    sectionNumber: 1,
    scores: {
      actionTitleCompliance: { pass: true, reasoning: "Finding title." },
      citationDensity: { value: citationDensity, pass: citationDensity >= 0.85 },
      sourceTierMix: { t1: 1, t2: 0, t3: 0, pass: true },
      triangulation: { pass: "n/a" as const, reasoning: "Not Section 3." },
      hallucinationRate: { value: 0, pass: true, failing_claims: [] },
      completeness: { pass: true, missing: [] },
      narrativeCoherence: { pass: true, reasoning: "Coherent." },
      portability: { pass: true, portable_assets: ["table"] },
      voice: { pass: true, ai_tells: [] },
      calibratedHumility: { pass: true, reasoning: "Names proxy limits." },
    },
    overall,
    topFix: overall === "pass" ? "No fix needed." : "Add citations.",
  };
}

describe("combineJudgeVotes", () => {
  it("uses majority pass/fail while averaging numeric scores across live votes", () => {
    const combined = combineJudgeVotes([vote("pass", 1), vote("fail", 0.4), vote("pass", 0.7)]);

    expect(combined.overall).toBe("pass");
    expect(combined.scores.citationDensity.value).toBeCloseTo(0.7);
    expect(combined.scores.citationDensity.pass).toBe(false);
    expect(combined.topFix).toBe("No fix needed.");
  });
});

describe("judgePrimerLive", () => {
  it("runs three live judge votes per section and combines them", async () => {
    const calls: number[] = [];
    const verdict = await judgePrimerLive(fixture, [section], {
      votesPerSection: 3,
      callJudge: async ({ voteIndex }) => {
        calls.push(voteIndex);
        return vote(voteIndex === 2 ? "fail" : "pass", voteIndex === 2 ? 0.5 : 1);
      },
    });

    expect(calls).toEqual([1, 2, 3]);
    expect(verdict.fixture).toBe("hvac-services-us");
    expect(verdict.overall).toBe("pass");
    expect(verdict.sectionVerdicts[0].scores.citationDensity.value).toBeCloseTo(0.8333, 3);
  });
});
