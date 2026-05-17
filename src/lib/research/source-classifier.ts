const TIER_1_DOMAINS = [
  "ibisworld.com", "capitaliq.com", "spglobal.com", "census.gov",
  "bls.gov", "bea.gov", "euromonitor.com", "bloomberg.com",
  "pitchbook.com", "statcan.gc.ca", "ons.gov.uk", "federalreserve.gov",
  "sec.gov", "data.worldbank.org",
];

const TIER_2_DOMAINS = [
  "mckinsey.com", "bcg.com", "bain.com", "deloitte.com", "pwc.com",
  "ey.com", "kpmg.com", "gartner.com", "forrester.com", "idc.com",
  "grandviewresearch.com", "marketsandmarkets.com", "frost.com",
];

const TIER_2_PATTERNS = [
  /\.org\/(statistics|data|research|report)/i,
  /association|institute|foundation|society/i,
];

export function classifySource(url: string): 1 | 2 | 3 {
  const hostname = extractHostname(url);
  if (TIER_1_DOMAINS.some((d) => hostname.includes(d))) return 1;
  if (TIER_2_DOMAINS.some((d) => hostname.includes(d))) return 2;
  if (TIER_2_PATTERNS.some((p) => p.test(url))) return 2;
  return 3;
}

function extractHostname(url: string): string {
  try { return new URL(url).hostname.toLowerCase(); }
  catch { return url.toLowerCase(); }
}
