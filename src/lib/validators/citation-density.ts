const SUBSTANTIVE_PATTERN = /(\$[\d,.]+[BMKbmk]?|\d+\.?\d*%|\d{2,}|[A-Z][a-z]+ [A-Z][a-z]+)/;
const CITATION_PATTERN = /\[\d+\]/;

export function calculateCitationDensity(content: string): number {
  // Split on sentence-ending punctuation but not on decimal points (e.g. 4.8%)
  const sentences = content.split(/(?<!\d)[.!?]+(?!\d)/).map((s) => s.trim()).filter((s) => s.length > 10);
  const substantive = sentences.filter((s) => SUBSTANTIVE_PATTERN.test(s));
  if (substantive.length === 0) return 1.0;
  const cited = substantive.filter((s) => CITATION_PATTERN.test(s));
  return cited.length / substantive.length;
}

export function passesCitationDensityThreshold(content: string, threshold = 0.85): boolean {
  return calculateCitationDensity(content) >= threshold;
}
