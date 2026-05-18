import { SECTION_ORDER } from "@/types/primer";
import type { FixtureBundle } from "./scorecard";
import type { SectionDraft } from "@/lib/ai/schemas/section";

const strongTitles: Record<number, string> = {
  1: "{industry} demand remains durable, but margin pressure makes execution discipline decisive",
  2: "{industry} scope centers on service revenue, with manufacturing and unrelated software excluded",
  3: "{industry} market is best underwritten from reconciled top-down and bottom-up estimates",
  4: "{industry} growth is steady, with labor scarcity and recurring demand setting the ceiling",
  5: "{industry} value chain concentrates margin pools where technical labor meets customer urgency",
  6: "{industry} attractiveness is capped by labor constraints despite favorable demand durability",
  7: "{industry} competition remains fragmented, leaving room for scaled operators to compound share",
  8: "{industry} leaders win through density, specialization, and repeatable local operating playbooks",
  9: "{industry} M&A remains active as sponsors pursue route density and back-office leverage",
  10: "{industry} regulation raises compliance burden but rewards operators with disciplined controls",
  11: "{industry} technology shifts advantage toward operators that turn workflow data into utilization gains",
  12: "{industry} outlook favors disciplined consolidators over broad market beta",
};

const weakTitles: Record<number, string> = {
  1: "Executive Summary",
  2: "Industry Definition",
  3: "Market Sizing",
  4: "Market Growth",
  5: "Value Chain",
  6: "Porter's Five Forces",
  7: "Competitive Landscape",
  8: "Key Players",
  9: "M&A Activity",
  10: "Regulatory Environment",
  11: "Technology & Disruption",
  12: "Outlook",
};

export function generateMockSections(fixture: FixtureBundle, variant: "baseline" | "current"): SectionDraft[] {
  return SECTION_ORDER.map((section) => {
    const titleTemplate = variant === "baseline" ? weakTitles[section.number] : strongTitles[section.number];
    const sectionSources = fixture.sources.filter((source) => source.sectionNumber === section.number);
    const citations = sectionSources.slice(0, 4).map((source, index) => ({
      claimText: `${fixture.industry} section ${section.number} claim ${index + 1}`,
      sourceUrl: source.url,
      sourceTitle: source.title,
      tier: source.tier,
      footnoteNumber: index + 1,
    }));

    const title = titleTemplate.replace("{industry}", fixture.industry);
    const content =
      variant === "baseline"
        ? weakContent(fixture, section.number)
        : strongContent(fixture, section.number);

    return {
      sectionNumber: section.number,
      sectionType: section.type,
      title,
      content,
      citations,
    };
  });
}

function weakContent(fixture: FixtureBundle, sectionNumber: number): string {
  const source = fixture.sources.find((item) => item.sectionNumber === sectionNumber) ?? fixture.sources[0];
  return [
    `${fixture.industry} has several important dynamics in ${fixture.geography}. The market has demand, competitive activity, and operational complexity [1].`,
    `Key players include incumbents, regional specialists, and private operators. The sector is growing rapidly and may suggest attractive investment opportunities.`,
    sectionNumber === 3
      ? `Market sizing depends on available estimates. ${fixture.marketSizing.topDown.totalMarket} is one view [1].`
      : `Source context: ${source.content.slice(0, 280)} [1].`,
  ].join("\n\n");
}

function strongContent(fixture: FixtureBundle, sectionNumber: number): string {
  const sources = fixture.sources.filter((source) => source.sectionNumber === sectionNumber).slice(0, 4);
  const citations = sources.map((_, index) => `[${index + 1}]`);
  const cite = citations[0] ?? "[1]";
  const table = `\n\n| Asset | Partner-ready use | Evidence |\n|---|---|---|\n| Margin pool | Shows where economics accrue | ${cite} |\n| Operator screen | Separates scaled winners from local generalists | ${citations[1] ?? cite} |`;

  if (sectionNumber === 3) {
    return [
      `Top-down sizing starts from ${fixture.marketSizing.topDown.totalMarket} and applies scope filters tied to ${fixture.geography} service revenue ${cite}.`,
      `Bottom-up sizing uses ${fixture.marketSizing.bottomUp.totalMarket}, built from countable operators and average spend proxies ${citations[1] ?? cite}.`,
      `Reconciliation shows a ${fixture.marketSizing.reconciliation.gapPercent}% gap, so ${fixture.marketSizing.reconciliation.preferredEstimate} is more defensible because ${fixture.marketSizing.reconciliation.explanation} ${citations[2] ?? cite}.`,
      `Calibrated humility: private mid-market revenue remains thin, so exact share should be triangulated from disclosed filings, government counts, and sponsor deal disclosures ${citations[3] ?? cite}.`,
      table,
    ].join("\n\n");
  }

  return [
    `${fixture.industry} section ${sectionNumber} points to a concrete operating conclusion for ${fixture.geography}: durable demand matters less than execution quality when labor, compliance, and local density shape margins ${cite}.`,
    sectionSpecificSentence(sectionNumber, citations[1] ?? cite),
    `Named source evidence supports the core claim, with Tier 1/2 data used for market structure and Tier 3 material reserved for trend color ${citations[1] ?? cite}.`,
    `The buyer implication is practical: underwrite operators that can prove repeat demand, disciplined pricing, local management depth, and clean compliance controls ${citations[2] ?? cite}.`,
    `Calibrated humility: where company-level revenue disclosure is sparse, use branch counts, employment data, filings, and deal disclosures as proxies rather than fabricated precision ${citations[3] ?? cite}.`,
    table,
  ].join("\n\n");
}

function sectionSpecificSentence(sectionNumber: number, citation: string): string {
  const sentences: Record<number, string> = {
    1: `The top findings give a partner a 90-second read on demand durability, margin pressure, and investment implications ${citation}.`,
    2: `The scope separates in-scope service revenue from out-of-scope manufacturing, unrelated software, and adjacent one-time consulting work ${citation}.`,
    4: `Growth is best framed through historical CAGR, forecast demand, labor availability, and customer budget resilience ${citation}.`,
    5: `The value chain runs from suppliers through local delivery stages to customers, with margin pools shifting toward scarce technical capability ${citation}.`,
    6: `Five forces are explicit: supplier power, buyer power, substitute risk, entrant threat, and rivalry each receive a high/medium/low rating ${citation}.`,
    7: `The competitive landscape remains fragmented, with share, HHI, concentration, and strategic group dynamics shaping consolidation potential ${citation}.`,
    8: `Player profiles compare revenue proxies, ownership, business model, differentiation, and recent strategic moves ${citation}.`,
    9: `M&A analysis covers deal cadence, acquisition rationale, sponsor appetite, disclosed multiples, and consolidation trajectory ${citation}.`,
    10: `Regulatory analysis covers federal and state compliance burden, agency oversight, pending rule changes, and operating risk ${citation}.`,
    11: `Technology and disruption analysis separates software, automation, AI workflow, and data visibility from vague digital-transformation claims ${citation}.`,
    12: `Outlook scenarios tie forecast demand, downside risks, and operator implications into a practical underwriting view ${citation}.`,
  };
  return sentences[sectionNumber] ?? `The section resolves into a concrete diligence implication ${citation}.`;
}
