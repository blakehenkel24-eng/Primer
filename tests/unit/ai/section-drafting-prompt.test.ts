import { describe, expect, it } from "vitest";
import { buildSectionDraftingPrompt } from "@/lib/ai/prompts/section-drafting";

const sources = [
  {
    title: "Industry Report",
    url: "https://example.com/report",
    content: "Market evidence with cited data.",
    tier: 1,
  },
];

describe("buildSectionDraftingPrompt", () => {
  it("includes the full prior-section narrative spine", () => {
    const prompt = buildSectionDraftingPrompt({
      sectionNumber: 7,
      sectionType: "competitive_landscape",
      industry: "U.S. HVAC Services",
      geography: "United States",
      sources,
      priorSections: [
        { title: "Demand remains durable", summary: "Recurring work supports demand." },
        { title: "Labor scarcity caps margin expansion", summary: "Technician shortages limit growth." },
        { title: "Market size is best triangulated", summary: "Top-down and bottom-up estimates converge." },
        { title: "Growth is steady", summary: "Retrofit demand offsets housing volatility." },
      ],
    });

    expect(prompt).toContain("Narrative spine from prior sections");
    expect(prompt).toContain("Demand remains durable");
    expect(prompt).toContain("Labor scarcity caps margin expansion");
    expect(prompt).toContain("Market size is best triangulated");
    expect(prompt).toContain("Growth is steady");
    expect(prompt).toContain("make Section 7's title and first paragraph additive");
  });

  it("keeps section-specific action-title examples", () => {
    const prompt = buildSectionDraftingPrompt({
      sectionNumber: 8,
      sectionType: "key_players",
      industry: "U.S. HVAC Services",
      geography: "United States",
      sources,
    });

    expect(prompt).toContain('WRONG: "Key Players"');
    expect(prompt).toContain("Leaders win through route density");
  });
});
