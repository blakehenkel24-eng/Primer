const ACTION_INDICATORS = /(\d|is|are|was|were|has|have|had|will|should|grew|grows|growing|declined|declining|reaches|reached|reaching|dominate|dominates|dominating|leads|leading|wins|win|accounts|represents|drives|driving|remains|emerges|emerging|faces|facing|exceeds|totals|generates|captures|accelerates|slows|contracts|expands|consolidates|concentrates|centers|favors|caps|shifts|rewards|disrupts|threatens|enables|requires|prevents|creates|reduces|increases|underwritten)/i;
const MIN_LENGTH = 15;

export function isActionTitle(title: string): boolean {
  if (title.length < MIN_LENGTH) return false;
  return ACTION_INDICATORS.test(title);
}

export function calculateActionTitleCompliance(titles: string[]): number {
  if (titles.length === 0) return 1.0;
  return titles.filter(isActionTitle).length / titles.length;
}
