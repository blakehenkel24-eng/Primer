export const PLANS = {
  free: {
    name: "Free",
    primersPerMonth: 1,
    priceMonthly: 0,
    stripePriceId: null,
    features: ["1 primer", "PDF download", "12-section structure"],
  },
  starter: {
    name: "Starter",
    primersPerMonth: 3,
    priceMonthly: 49,
    stripePriceId: process.env.STRIPE_STARTER_PRICE_ID ?? null,
    features: [
      "3 primers/month",
      "PDF download",
      "12-section structure",
      "Email on completion",
    ],
  },
  pro: {
    name: "Pro",
    primersPerMonth: 15,
    priceMonthly: 79,
    stripePriceId: process.env.STRIPE_PRO_PRICE_ID ?? null,
    features: [
      "15 primers/month",
      "PDF + Markdown export",
      "Deep research (Perplexity)",
      "Bring-your-own sources",
      "Priority generation",
    ],
  },
} as const;

export type PlanId = keyof typeof PLANS;

export function getPlanLimits(plan: PlanId): number {
  return PLANS[plan].primersPerMonth;
}
