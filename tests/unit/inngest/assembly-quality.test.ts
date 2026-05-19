import { describe, expect, it } from "vitest";
import { evaluateLocalQuality } from "@/lib/inngest/functions/steps/assembly-quality";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { GatheredSource } from "@/lib/inngest/functions/steps/source-gathering";

const sectionTypes: SectionDraft["sectionType"][] = [
  "executive_summary",
  "industry_definition",
  "market_sizing",
  "market_growth",
  "value_chain",
  "porters_five_forces",
  "competitive_landscape",
  "key_players",
  "ma_activity",
  "regulatory",
  "technology_disruption",
  "outlook",
];

function makeSection(sectionNumber: number, overrides: Partial<SectionDraft> = {}): SectionDraft {
  const baseContent =
    sectionNumber === 3
      ? "Top-down sizing is $120B [1]. Bottom-up sizing is $115B [2]. Reconciliation shows a 4% gap [3]."
      : "The market remains attractive because demand is durable [1]. Revenue growth is supported by recurring work [2].";

  return {
    sectionNumber,
    sectionType: sectionTypes[sectionNumber - 1],
    title: `Section ${sectionNumber} remains investable as operating discipline lifts margins`,
    content: baseContent,
    citations: [
      { claimText: "claim", sourceTitle: "Source", tier: 1, footnoteNumber: 1 },
    ],
    ...overrides,
  };
}

function makeSources(tiers: Array<1 | 2 | 3> = [1, 1, 2, 2, 3]): GatheredSource[] {
  return tiers.map((tier, index) => ({
    id: `${index}`,
    url: `https://example.com/${index}`,
    title: `Source ${index}`,
    tier,
    content: "source content",
    sectionNumber: (index % 12) + 1,
    fetchMethod: "tavily",
  }));
}

describe("evaluateLocalQuality", () => {
  it("passes when PRD quality thresholds are met", () => {
    const result = evaluateLocalQuality(
      Array.from({ length: 12 }, (_, index) => makeSection(index + 1)),
      makeSources()
    );

    expect(result.needsRegen).toBe(false);
    expect(result.qualityReport.overallPass).toBe(true);
    expect(result.failedSectionNumbers).toEqual([]);
  });

  it("fails below the 85% citation-density gate", () => {
    const sections = Array.from({ length: 12 }, (_, index) => makeSection(index + 1));
    sections[4] = makeSection(5, {
      content: [
        "The market is $100B [1].",
        "Growth is 5%.",
        "Revenue reaches $20B.",
        "Margin is 15%.",
        "Share is 10%.",
        "Demand grew 6%.",
        "Labor costs rose 8%.",
        "Pricing increased 4%.",
        "Utilization reached 75%.",
        "EBITDA totals $5B.",
      ].join(" "),
    });

    const result = evaluateLocalQuality(sections, makeSources());

    expect(result.needsRegen).toBe(true);
    expect(result.qualityReport.citationDensity).toBeLessThan(0.85);
    expect(result.failedSectionNumbers).toContain(5);
  });

  it("fails below the 90% action-title gate", () => {
    const sections = Array.from({ length: 12 }, (_, index) => makeSection(index + 1));
    sections[1] = makeSection(2, { title: "Industry Definition" });
    sections[7] = makeSection(8, { title: "Key Players" });

    const result = evaluateLocalQuality(sections, makeSources());

    expect(result.needsRegen).toBe(true);
    expect(result.qualityReport.actionTitleCompliance).toBeLessThan(0.9);
    expect(result.failedSectionNumbers).toEqual(expect.arrayContaining([2, 8]));
  });

  it("fails when section 3 lacks triangulation", () => {
    const sections = Array.from({ length: 12 }, (_, index) => makeSection(index + 1));
    sections[2] = makeSection(3, {
      content: "Market size is $120B based on reported revenue [1].",
    });

    const result = evaluateLocalQuality(sections, makeSources());

    expect(result.needsRegen).toBe(true);
    expect(result.qualityReport.triangulationComplete).toBe(false);
    expect(result.failedSectionNumbers).toContain(3);
  });

  it("fails when source tier mix falls below 60% tier 1/2", () => {
    const result = evaluateLocalQuality(
      Array.from({ length: 12 }, (_, index) => makeSection(index + 1)),
      makeSources([1, 3, 3, 3, 3])
    );

    expect(result.needsRegen).toBe(true);
    expect(result.failedSectionNumbers).toHaveLength(12);
  });
});
