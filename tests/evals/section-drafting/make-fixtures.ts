import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { SECTION_ORDER } from "@/types/primer";
import type { MarketSizing } from "@/lib/ai/schemas/market-sizing";
import type { GatheredSource } from "@/lib/inngest/functions/steps/source-gathering";

const fixtures = [
  ["hvac-services-us", "U.S. HVAC Services", ["238220"]],
  ["behavioral-health-us", "U.S. Behavioral Health Services", ["621330", "623220"]],
  ["mep-engineering-us", "U.S. MEP Engineering Services", ["541330"]],
  ["industrial-distribution-us", "U.S. Industrial Distribution", ["423840"]],
  ["specialty-cdd-us", "U.S. Specialty Commercial Due Diligence", ["541611"]],
] as const;

for (const [slug, industry, naics] of fixtures) {
  const dir = join(process.cwd(), "tests/evals/section-drafting/fixtures", slug);
  mkdirSync(dir, { recursive: true });
  writeJson(join(dir, "industry.json"), {
    industry,
    geography: "United States",
    naics,
  });
  writeJson(join(dir, "sources.json"), makeSources(slug, industry));
  writeJson(join(dir, "market-sizing.json"), makeMarketSizing(industry));
}

function makeSources(slug: string, industry: string): GatheredSource[] {
  return SECTION_ORDER.flatMap((section) => [
    {
      id: `${slug}-${section.number}-t1`,
      url: `https://www.census.gov/${slug}/section-${section.number}`,
      title: `Census and establishment data for ${industry} section ${section.number}`,
      tier: 1,
      content: `${industry} has measurable establishment, employment, and revenue proxies in public datasets. Section ${section.number} evidence supports market structure, growth, and operator segmentation with named data points.`,
      sectionNumber: section.number,
      fetchMethod: "tavily",
    },
    {
      id: `${slug}-${section.number}-t2`,
      url: `https://www.deloitte.com/${slug}/section-${section.number}`,
      title: `Consulting research on ${industry} operating model section ${section.number}`,
      tier: 2,
      content: `${industry} operators face labor, pricing, compliance, and technology adoption pressure. Evidence indicates scaled operators outperform when they standardize process and specialize by customer segment.`,
      sectionNumber: section.number,
      fetchMethod: "tavily",
    },
    {
      id: `${slug}-${section.number}-t3`,
      url: `https://www.industryweek.com/${slug}/section-${section.number}`,
      title: `Trade press trend examples for ${industry} section ${section.number}`,
      tier: 3,
      content: `${industry} trade coverage illustrates near-term demand, M&A, and technology themes, but is used only as supporting color rather than market-sizing proof.`,
      sectionNumber: section.number,
      fetchMethod: "perplexity",
    },
  ]);
}

function makeMarketSizing(industry: string): MarketSizing {
  return {
    topDown: {
      totalMarket: "$40B-$75B",
      methodology: `Start with reported ${industry} market revenue and filter to United States service revenue only.`,
      sources: ["Census County Business Patterns", "IBISWorld-style industry report proxy"],
      adjustments: ["Exclude manufacturing revenue", "Exclude non-U.S. revenue", "Normalize to service-only spend"],
    },
    bottomUp: {
      totalMarket: "$38B-$70B",
      methodology: `Count addressable operators or buying locations and multiply by average annual spend for ${industry}.`,
      sources: ["BLS employment data", "Census establishment counts"],
      factors: ["Addressable establishments", "Average annual spend per account"],
    },
    reconciliation: {
      gapPercent: 8,
      explanation: "Definitions differ mostly on service-only inclusion and whether small local operators are fully captured in reported revenue datasets.",
      preferredEstimate: "top_down",
      confidence: "medium",
    },
  };
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}
