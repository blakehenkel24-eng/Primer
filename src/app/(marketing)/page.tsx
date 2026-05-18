import Link from "next/link";

export const metadata = {
  title: "Primer — Consulting-grade industry primers in 7 minutes",
  description:
    "Primer generates fully-cited, 12-section industry primers with action-oriented titles — the kind analysts spend days writing.",
};

const PILLARS = [
  {
    label: "01",
    title: "Cited sources",
    description:
      "Every claim is backed by Tier-1 sources: industry reports, government databases, and peer-reviewed research. No hallucinations.",
  },
  {
    label: "02",
    title: "12-section structure",
    description:
      "Industry overview, market sizing, competitive landscape, regulatory environment, and more — the same framework top consultants use.",
  },
  {
    label: "03",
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
        <p className="font-mono-label mb-4" style={{ color: "var(--color-ochre)" }}>
          Operator-grade briefings
        </p>
        <h1 className="mb-6 text-5xl leading-tight" style={{ color: "var(--color-ink)" }}>
          Consulting-grade industry primers
          <br />
          <span style={{ color: "var(--color-sienna)" }}>in 7 minutes</span>
        </h1>
        <p className="mx-auto mb-10 max-w-2xl text-xl leading-8" style={{ color: "var(--color-stone)" }}>
          Primer uses AI to produce fully-cited, 12-section industry analyses — the
          kind that would take an analyst two days to write. You describe the
          industry; Primer does the rest.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/signup"
            className="brand-button px-8 py-3.5 text-base"
          >
            Generate your first primer free
          </Link>
          <Link
            href="/pricing"
            className="rounded-md border px-8 py-3.5 text-base font-semibold transition-colors hover:bg-[var(--color-paper)]"
            style={{ borderColor: "var(--color-line)", color: "var(--color-ink)" }}
          >
            See pricing
          </Link>
        </div>
        <p className="font-mono-label mt-5" style={{ color: "var(--color-stone)" }}>
          No credit card required
        </p>
      </section>

      {/* Pillars */}
      <section className="border-y py-20" style={{ borderColor: "var(--color-line)", background: "rgb(251 248 242 / 55%)" }}>
        <div className="max-w-5xl mx-auto px-6">
          <h2 className="mb-12 text-center text-3xl">
            Built the way consulting primers should be
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="brand-panel rounded-md p-8"
              >
                <p className="font-mono-label mb-4" style={{ color: "var(--color-ochre)" }}>
                  {pillar.label}
                </p>
                <h3 className="mb-2 text-xl">
                  {pillar.title}
                </h3>
                <p className="text-sm leading-6" style={{ color: "var(--color-stone)" }}>
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-3xl mx-auto px-6 py-24 text-center">
        <h2 className="mb-4 text-3xl">
          Your first primer is free
        </h2>
        <p className="mb-8 text-lg leading-7" style={{ color: "var(--color-stone)" }}>
          Sign up in seconds and generate a full industry primer at no cost.
          No credit card needed.
        </p>
        <Link
          href="/signup"
          className="brand-button px-8 py-3.5 text-base"
        >
          Get started free
        </Link>
      </section>
    </>
  );
}
