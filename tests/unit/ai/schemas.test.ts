import { describe, it, expect } from "vitest";
import { ScopeOutputSchema } from "@/lib/ai/schemas/scope";
import { ResearchPlanSchema } from "@/lib/ai/schemas/research-plan";
import { ScopeAndPlanSchema } from "@/lib/ai/schemas/scope-and-plan";
import { SectionDraftSchema } from "@/lib/ai/schemas/section";
import { MarketSizingSchema } from "@/lib/ai/schemas/market-sizing";
import { QualityReportSchema } from "@/lib/ai/schemas/quality-report";

const sectionTypes = [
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

describe("ScopeOutputSchema", () => {
  it("validates a well-formed scope output", () => {
    const valid = {
      industry: "U.S. HVAC Services",
      geography: "United States",
      naicsCodes: ["238220"],
      subSegments: ["Residential HVAC", "Commercial HVAC", "Industrial HVAC"],
      inScope: ["Installation", "Maintenance", "Repair"],
      outOfScope: ["Equipment Manufacturing", "Refrigerant Production"],
      estimatedMarketSize: "$122B",
      keySearchTerms: ["HVAC services market size", "HVAC industry trends", "HVAC contractors US"],
    };
    expect(ScopeOutputSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects scope missing required fields", () => {
    const invalid = { industry: "HVAC" };
    expect(ScopeOutputSchema.safeParse(invalid).success).toBe(false);
  });
});

describe("SectionDraftSchema", () => {
  it("validates a section with action title", () => {
    const valid = {
      sectionNumber: 3,
      sectionType: "market_sizing",
      title: "U.S. HVAC services market is $122B, growing at 4.8% CAGR through 2028",
      content: "The U.S. HVAC services market represents a substantial opportunity. " + "x".repeat(200),
      citations: [
        {
          claimText: "market valued at $122B in 2024",
          sourceUrl: "https://ibisworld.com/report-123",
          sourceTitle: "IBISWorld HVAC Report",
          tier: 1,
          footnoteNumber: 1,
        },
      ],
    };
    expect(SectionDraftSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects topic-stated titles", () => {
    const invalid = {
      sectionNumber: 3,
      sectionType: "market_sizing",
      title: "Market Sizing",
      content: "x".repeat(250),
      citations: [{ claimText: "x", sourceTitle: "Source", tier: 1, footnoteNumber: 1 }],
    };
    const result = SectionDraftSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});

describe("MarketSizingSchema", () => {
  it("validates triangulated sizing with reconciliation", () => {
    const valid = {
      topDown: {
        totalMarket: "$122B",
        methodology: "IBISWorld total market size filtered by US geography and services segment",
        sources: ["IBISWorld Industry Report 238220"],
        adjustments: ["Geographic filter: US only", "Segment: services only"],
      },
      bottomUp: {
        totalMarket: "$115B",
        methodology: "Number of HVAC contractors multiplied by average revenue per contractor",
        sources: ["Census Bureau CBP 2023", "BLS OES data"],
        factors: ["520,000 establishments", "$221K avg revenue"],
      },
      reconciliation: {
        gapPercent: 5.7,
        explanation: "Top-down includes ancillary revenue streams not captured in bottom-up contractor revenue figures",
        preferredEstimate: "top_down",
        confidence: "high",
      },
    };
    expect(MarketSizingSchema.safeParse(valid).success).toBe(true);
  });

  it("requires reconciliation (always present in schema)", () => {
    const missingReconciliation = {
      topDown: { totalMarket: "$100B", methodology: "Some methodology description here", sources: ["a"], adjustments: [] },
      bottomUp: { totalMarket: "$60B", methodology: "Another methodology description here", sources: ["b"], factors: ["x", "y"] },
    };
    const result = MarketSizingSchema.safeParse(missingReconciliation);
    expect(result.success).toBe(false);
  });
});

describe("QualityReportSchema", () => {
  it("validates a passing quality report", () => {
    const valid = {
      citationDensity: 0.88,
      actionTitleCompliance: 0.92,
      sourceTierMix: { tier1: 0.35, tier2: 0.30, tier3: 0.35 },
      marketSizingPresent: true,
      triangulationComplete: true,
      overallPass: true,
      failedSections: [],
    };
    expect(QualityReportSchema.safeParse(valid).success).toBe(true);
  });
});

describe("ResearchPlanSchema", () => {
  it("validates a complete research plan", () => {
    const sections = Array.from({ length: 12 }, (_, i) => ({
      sectionNumber: i + 1,
      sectionType: sectionTypes[i],
      queries: [
        { query: "test query one for section", intent: "find market data", preferredSources: ["IBISWorld"] },
        { query: "test query two for section", intent: "find growth data", preferredSources: ["BLS"] },
        { query: "test query three for section", intent: "find competitor data", preferredSources: ["SEC"] },
      ],
    }));
    const valid = { sections, totalQueries: 36, estimatedSourceCount: 100 };
    expect(ResearchPlanSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects incomplete research plans", () => {
    const sections = Array.from({ length: 11 }, (_, i) => ({
      sectionNumber: i + 1,
      sectionType: sectionTypes[i],
      queries: [
        { query: "test query one for section", intent: "find market data", preferredSources: ["IBISWorld"] },
        { query: "test query two for section", intent: "find growth data", preferredSources: ["BLS"] },
        { query: "test query three for section", intent: "find competitor data", preferredSources: ["SEC"] },
      ],
    }));

    expect(ResearchPlanSchema.safeParse({ sections }).success).toBe(false);
  });
});

describe("ScopeAndPlanSchema", () => {
  it("requires all 12 primer sections", () => {
    const sections = Array.from({ length: 12 }, (_, i) => ({
      sectionNumber: i + 1,
      sectionType: sectionTypes[i],
      queries: [
        { query: "test query one for section", intent: "find market data", preferredSources: ["IBISWorld"] },
        { query: "test query two for section", intent: "find growth data", preferredSources: ["BLS"] },
        { query: "test query three for section", intent: "find competitor data", preferredSources: ["SEC"] },
      ],
    }));

    const valid = {
      industry: "U.S. HVAC Services",
      geography: "United States",
      naicsCodes: ["238220"],
      subSegments: ["Residential HVAC", "Commercial HVAC"],
      inScope: ["Installation", "Maintenance"],
      outOfScope: ["Equipment Manufacturing"],
      estimatedMarketSize: "$122B",
      keySearchTerms: ["HVAC services market size", "HVAC industry trends", "HVAC contractors US"],
      sections,
    };

    expect(ScopeAndPlanSchema.safeParse(valid).success).toBe(true);
    expect(ScopeAndPlanSchema.safeParse({ ...valid, sections: sections.slice(0, 11) }).success).toBe(false);
  });
});
