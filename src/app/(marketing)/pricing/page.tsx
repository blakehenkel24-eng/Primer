import Link from "next/link";
import { PLANS } from "@/lib/stripe/plans";

export const metadata = {
  title: "Pricing — Primer",
  description: "Simple, transparent pricing for consulting-grade industry primers.",
};

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.75}
      style={{ color: "var(--color-ochre)" }}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

export default function PricingPage() {
  const tiers = [
    { id: "free" as const, plan: PLANS.free, popular: false },
    { id: "starter" as const, plan: PLANS.starter, popular: false },
    { id: "pro" as const, plan: PLANS.pro, popular: true },
  ];

  return (
    <div className="max-w-5xl mx-auto px-6 py-20">
      {/* Header */}
      <div className="text-center mb-16">
        <p className="font-mono-label mb-4" style={{ color: "var(--color-ochre)" }}>
          Pricing
        </p>
        <h1 className="mb-4 text-4xl">
          Simple, transparent pricing
        </h1>
        <p className="mx-auto max-w-xl text-lg leading-7" style={{ color: "var(--color-stone)" }}>
          Your first primer is free. Upgrade when you need more.
        </p>
      </div>

      {/* Pricing grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {tiers.map(({ id, plan, popular }) => (
          <div
            key={id}
            className="brand-panel relative flex flex-col rounded-md p-8"
            style={popular ? { borderColor: "var(--color-ochre)" } : undefined}
          >
            {popular && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="font-mono-label inline-flex items-center rounded-full px-3 py-1" style={{ background: "var(--color-ochre)", color: "var(--color-paper)" }}>
                  Most popular
                </span>
              </div>
            )}

            <div className="mb-6">
              <h2 className="mb-1 text-2xl">{plan.name}</h2>
              <div className="flex items-baseline gap-1">
                <span className="font-newsreader text-4xl">
                  ${plan.priceMonthly}
                </span>
                <span className="text-sm" style={{ color: "var(--color-stone)" }}>/month</span>
              </div>
              <p className="mt-2 text-sm" style={{ color: "var(--color-stone)" }}>
                {plan.primersPerMonth === 1
                  ? "1 primer per month"
                  : `${plan.primersPerMonth} primers per month`}
              </p>
            </div>

            <ul className="flex-1 space-y-3 mb-8">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm" style={{ color: "var(--color-ink)" }}>
                  <CheckIcon />
                  {feature}
                </li>
              ))}
            </ul>

            <Link
              href="/signup"
              className={
                popular
                  ? "brand-button block w-full px-4 py-2.5 text-center text-sm"
                  : "block w-full rounded-md border px-4 py-2.5 text-center text-sm font-semibold transition-colors hover:bg-[var(--color-paper)]"
              }
              style={popular ? undefined : { borderColor: "var(--color-line)", color: "var(--color-ink)" }}
            >
              {plan.priceMonthly === 0 ? "Get started free" : "Start free trial"}
            </Link>
          </div>
        ))}
      </div>

      {/* Footer note */}
      <p className="font-mono-label mt-12 text-center" style={{ color: "var(--color-stone)" }}>
        No credit card required for the free tier. Cancel anytime.
      </p>
    </div>
  );
}
