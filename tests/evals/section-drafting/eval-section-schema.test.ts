import { describe, expect, it } from "vitest";
import { EvalSectionDraftSchema } from "./eval-section-schema";

describe("EvalSectionDraftSchema", () => {
  it("accepts topic-like titles so live eval can judge weak drafts instead of crashing", () => {
    const parsed = EvalSectionDraftSchema.safeParse({
      sectionNumber: 3,
      sectionType: "market_sizing",
      title: "Market Sizing",
      content: "This draft is intentionally weak but long enough to be captured by the eval harness. ".repeat(3),
      citations: [{ claimText: "market size claim", sourceTitle: "Source", tier: 1, footnoteNumber: 1 }],
    });

    expect(parsed.success).toBe(true);
  });
});
