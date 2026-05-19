import { describe, expect, it } from "vitest";
import { narrativeCoherencePass } from "../../evals/section-drafting/scorecard";
import type { SectionDraft } from "@/lib/ai/schemas/section";

function section(sectionNumber: number, title: string): SectionDraft {
  return {
    sectionNumber,
    sectionType: "executive_summary",
    title,
    content: "The section makes a cited operating claim [1].",
    citations: [{ claimText: "claim", sourceTitle: "Source", tier: 1, footnoteNumber: 1 }],
  };
}

describe("narrativeCoherencePass", () => {
  it("accepts a coherent finding stack with scoped exclusions", () => {
    expect(
      narrativeCoherencePass([
        section(1, "Demand remains durable, but margin pressure makes execution decisive"),
        section(2, "Scope centers on service revenue, with unrelated software excluded"),
        section(3, "Market is best underwritten from reconciled top-down and bottom-up estimates"),
      ])
    ).toBe(true);
  });

  it("rejects any topic-like title inside the stack", () => {
    expect(
      narrativeCoherencePass([
        section(1, "Demand remains durable, but margin pressure makes execution decisive"),
        section(2, "Industry Definition"),
        section(3, "Market is best underwritten from reconciled top-down and bottom-up estimates"),
      ])
    ).toBe(false);
  });

  it("rejects repeated titles because they do not build a story", () => {
    const repeated = "Demand remains durable, but margin pressure makes execution decisive";

    expect(
      narrativeCoherencePass([
        section(1, repeated),
        section(2, repeated),
        section(3, "Market is best underwritten from reconciled top-down and bottom-up estimates"),
      ])
    ).toBe(false);
  });
});
