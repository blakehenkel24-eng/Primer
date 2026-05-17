import { describe, it, expect } from "vitest";
import { classifySource } from "@/lib/research/source-classifier";

describe("classifySource", () => {
  it("classifies IBISWorld as Tier 1", () => {
    expect(classifySource("https://www.ibisworld.com/industry/report-123")).toBe(1);
  });
  it("classifies Census Bureau as Tier 1", () => {
    expect(classifySource("https://www.census.gov/data/tables/2023")).toBe(1);
  });
  it("classifies BLS as Tier 1", () => {
    expect(classifySource("https://www.bls.gov/oes/current/oes123.htm")).toBe(1);
  });
  it("classifies SEC as Tier 1", () => {
    expect(classifySource("https://sec.gov/cgi-bin/browse-edgar")).toBe(1);
  });
  it("classifies McKinsey as Tier 2", () => {
    expect(classifySource("https://mckinsey.com/industries/report")).toBe(2);
  });
  it("classifies industry associations as Tier 2", () => {
    expect(classifySource("https://www.ahri.org/statistics")).toBe(2);
  });
  it("classifies Statista as Tier 3", () => {
    expect(classifySource("https://statista.com/statistics/123")).toBe(3);
  });
  it("classifies news as Tier 3", () => {
    expect(classifySource("https://reuters.com/business/article-123")).toBe(3);
  });
  it("classifies unknown domains as Tier 3", () => {
    expect(classifySource("https://random-blog.com/hvac-market")).toBe(3);
  });
});
