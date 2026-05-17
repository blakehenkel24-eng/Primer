import Link from "next/link";
import { PLANS } from "@/lib/stripe/plans";

export const metadata = {
  title: "Pricing — Primer",
  description: "Simple, transparent pricing for consulting-grade industry primers.",
};

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4 text-green-500 shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2.5}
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
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Simple, transparent pricing
        </h1>
        <p className="text-lg text-gray-600 max-w-xl mx-auto">
          Your first primer is free. Upgrade when you need more.
        </p>
      </div>

      {/* Pricing grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {tiers.map(({ id, plan, popular }) => (
          <div
            key={id}
            className={`relative flex flex-col rounded-2xl border p-8 ${
              popular
                ? "border-blue-600 ring-2 ring-blue-600 bg-white shadow-lg"
                : "border-gray-200 bg-white shadow-sm"
            }`}
          >
            {popular && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <span className="inline-flex items-center rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white shadow">
                  Most popular
                </span>
              </div>
            )}

            <div className="mb-6">
              <h2 className="text-xl font-bold text-gray-900 mb-1">{plan.name}</h2>
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-bold text-gray-900">
                  ${plan.priceMonthly}
                </span>
                <span className="text-gray-500 text-sm">/month</span>
              </div>
              <p className="mt-2 text-sm text-gray-500">
                {plan.primersPerMonth === 1
                  ? "1 primer per month"
                  : `${plan.primersPerMonth} primers per month`}
              </p>
            </div>

            <ul className="flex-1 space-y-3 mb-8">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm text-gray-700">
                  <CheckIcon />
                  {feature}
                </li>
              ))}
            </ul>

            <Link
              href="/signup"
              className={`block w-full rounded-lg px-4 py-2.5 text-center text-sm font-semibold transition-colors ${
                popular
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-gray-100 text-gray-900 hover:bg-gray-200"
              }`}
            >
              {plan.priceMonthly === 0 ? "Get started free" : "Start free trial"}
            </Link>
          </div>
        ))}
      </div>

      {/* Footer note */}
      <p className="text-center text-sm text-gray-400 mt-12">
        No credit card required for the free tier. Cancel anytime.
      </p>
    </div>
  );
}
