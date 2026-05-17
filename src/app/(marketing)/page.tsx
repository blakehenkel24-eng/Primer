import Link from "next/link";

export const metadata = {
  title: "Primer — Consulting-grade industry primers in 7 minutes",
  description:
    "Primer generates fully-cited, 12-section industry primers with action-oriented titles — the kind analysts spend days writing.",
};

const PILLARS = [
  {
    icon: "📎",
    title: "Cited sources",
    description:
      "Every claim is backed by Tier-1 sources: industry reports, government databases, and peer-reviewed research. No hallucinations.",
  },
  {
    icon: "📋",
    title: "12-section structure",
    description:
      "Industry overview, market sizing, competitive landscape, regulatory environment, and more — the same framework top consultants use.",
  },
  {
    icon: "✏️",
    title: "Action titles",
    description:
      "Section headers written as insights, not labels. \"Consolidation is accelerating\" instead of \"Competitive Landscape.\"",
  },
];

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className="max-w-4xl mx-auto px-6 py-24 text-center">
        <h1 className="text-5xl font-extrabold text-gray-900 leading-tight mb-6">
          Consulting-grade industry primers
          <br />
          <span className="text-blue-600">in 7 minutes</span>
        </h1>
        <p className="text-xl text-gray-500 max-w-2xl mx-auto mb-10">
          Primer uses AI to produce fully-cited, 12-section industry analyses — the
          kind that would take an analyst two days to write. You describe the
          industry; Primer does the rest.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/signup"
            className="rounded-xl bg-blue-600 px-8 py-3.5 text-base font-semibold text-white hover:bg-blue-700 transition-colors shadow-sm"
          >
            Generate your first primer free
          </Link>
          <Link
            href="/pricing"
            className="rounded-xl border border-gray-200 px-8 py-3.5 text-base font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            See pricing
          </Link>
        </div>
        <p className="mt-4 text-sm text-gray-400">No credit card required.</p>
      </section>

      {/* Pillars */}
      <section className="bg-gray-50 border-t border-b border-gray-100 py-20">
        <div className="max-w-5xl mx-auto px-6">
          <h2 className="text-2xl font-bold text-gray-900 text-center mb-12">
            Built the way consulting primers should be
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm"
              >
                <div className="text-3xl mb-4">{pillar.icon}</div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">
                  {pillar.title}
                </h3>
                <p className="text-sm text-gray-500 leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-3xl mx-auto px-6 py-24 text-center">
        <h2 className="text-3xl font-extrabold text-gray-900 mb-4">
          Your first primer is free
        </h2>
        <p className="text-lg text-gray-500 mb-8">
          Sign up in seconds and generate a full industry primer at no cost.
          No credit card needed.
        </p>
        <Link
          href="/signup"
          className="rounded-xl bg-blue-600 px-8 py-3.5 text-base font-semibold text-white hover:bg-blue-700 transition-colors shadow-sm"
        >
          Get started free
        </Link>
      </section>
    </>
  );
}
