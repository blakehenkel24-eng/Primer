import { describe, expect, it } from "vitest";
import { buildPrimerHtml } from "@/lib/inngest/functions/steps/render";
import type { SectionDraft } from "@/lib/ai/schemas/section";

describe("buildPrimerHtml", () => {
  it("renders an Ops2EBITDA-branded primer shell with contents, exhibits, callouts, and sources", () => {
    const sections: SectionDraft[] = [
      {
        sectionNumber: 1,
        sectionType: "executive_summary",
        title: "Demand remains durable as operators convert workflow discipline into EBITDA",
        content: [
          "## Operating read-through",
          "Service demand remains recurring and route-density sensitive [1].",
          "1. Underwrite local density before national scale.",
          "2. Tie growth plan to branch-level labor capacity.",
          "",
          "> Margin upside comes from technician utilization, price discipline, and fewer repeat visits [1].",
          "",
          "| Lever | KPI | EBITDA implication |",
          "| --- | --- | --- |",
          "| Dispatch quality | First-time fix rate | Higher gross margin [1] |",
          "Source: Industry operating benchmark [1].",
          "",
          "```chart",
          "type: bar",
          "title: Segment growth favors recurring service",
          "source: Industry operating benchmark [1].",
          "data:",
          "  Residential service: 4.8",
          "  Commercial service: 5.6",
          "  New install: 2.1",
          "```",
        ].join("\n"),
        citations: [
          {
            claimText: "route-density sensitive",
            sourceTitle: "Industry operating benchmark",
            sourceUrl: "https://example.com/report",
            tier: 1,
            footnoteNumber: 1,
          },
          {
            claimText: "duplicate source",
            sourceTitle: "Industry operating benchmark",
            sourceUrl: "https://example.com/report",
            tier: 1,
            footnoteNumber: 1,
          },
        ],
      },
    ];

    const html = buildPrimerHtml("U.S. Field Services <script>alert(1)</script>", sections);

    expect(html).toContain('<div class="wordmark">Ops<span>2</span>EBITDA</div>');
    expect(html).toContain('class="toc"');
    expect(html).toContain("Operator-grade industry primer");
    expect(html).toContain("Exhibit 1:");
    expect(html).toContain("Exhibit 2: Segment growth favors recurring service");
    expect(html).toContain('class="chart-svg"');
    expect(html).toContain('class="chart-bar"');
    expect(html).toContain("<ol><li>Underwrite local density before national scale.</li>");
    expect(html).toContain('class="source-line"');
    expect(html).toContain('class="insight-callout"');
    expect(html).toContain("Source Notes");
    expect(html).toContain("Industry operating benchmark");
    expect(html.match(/Industry operating benchmark/g)).toHaveLength(3);
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>alert(1)</script>");
  });

  it("renders line and waterfall chart blocks as inline SVG", () => {
    const sections: SectionDraft[] = [
      {
        sectionNumber: 4,
        sectionType: "market_growth",
        title: "Growth remains positive as recurring demand offsets installation softness",
        content: [
          "```chart",
          "type: line",
          "title: Revenue growth normalizes after peak replacement demand",
          "source: Market model [1].",
          "data:",
          "  2022: 8.2",
          "  2023: 6.1",
          "  2024: 4.9",
          "```",
          "",
          "```chart",
          "type: waterfall",
          "title: EBITDA bridge depends on labor productivity",
          "source: Operator interviews [2].",
          "data:",
          "  Price: 2.5",
          "  Utilization: 1.8",
          "  Wage inflation: -1.1",
          "```",
        ].join("\n"),
        citations: [],
      },
    ];

    const html = buildPrimerHtml("U.S. Field Services", sections);

    expect(html).toContain("Revenue growth normalizes after peak replacement demand");
    expect(html).toContain('class="chart-line"');
    expect(html).toContain("EBITDA bridge depends on labor productivity");
    expect(html).toContain('class="chart-bar-negative"');
    expect(html).toContain('class="chart-connector"');
  });
});
