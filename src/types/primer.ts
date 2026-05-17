import type { ScopeOutput } from "@/lib/ai/schemas/scope";
import type { SectionDraft } from "@/lib/ai/schemas/section";
import type { MarketSizing } from "@/lib/ai/schemas/market-sizing";

export type PrimerStatus = "draft" | "scope_confirmed" | "generating" | "complete" | "failed";

export type SectionType =
  | "executive_summary"
  | "industry_definition"
  | "market_sizing"
  | "market_growth"
  | "value_chain"
  | "porters_five_forces"
  | "competitive_landscape"
  | "key_players"
  | "ma_activity"
  | "regulatory"
  | "technology_disruption"
  | "outlook";

export const SECTION_ORDER: { number: number; type: SectionType; label: string }[] = [
  { number: 1, type: "executive_summary", label: "Executive Summary" },
  { number: 2, type: "industry_definition", label: "Industry Definition & Scope" },
  { number: 3, type: "market_sizing", label: "Market Sizing" },
  { number: 4, type: "market_growth", label: "Market Growth & Drivers" },
  { number: 5, type: "value_chain", label: "Value Chain Map" },
  { number: 6, type: "porters_five_forces", label: "Porter's Five Forces" },
  { number: 7, type: "competitive_landscape", label: "Competitive Landscape" },
  { number: 8, type: "key_players", label: "Key Player Profiles" },
  { number: 9, type: "ma_activity", label: "M&A Activity & Deal Flow" },
  { number: 10, type: "regulatory", label: "Regulatory Environment" },
  { number: 11, type: "technology_disruption", label: "Technology & Disruption" },
  { number: 12, type: "outlook", label: "Outlook & Strategic Implications" },
];

export interface PrimerScope extends ScopeOutput {
  confirmedByUser: boolean;
}

export interface PrimerOutput {
  sections: SectionDraft[];
  marketSizing: MarketSizing;
  htmlUrl: string;
  pdfUrl: string;
}
