import Link from "next/link";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <header className="border-b" style={{ borderColor: "var(--color-line)" }}>
        <nav className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="font-newsreader text-2xl font-medium"
            style={{ color: "var(--color-ink)" }}
          >
            Primer
          </Link>
          <div className="flex items-center gap-6">
            <Link
              href="/pricing"
              className="text-sm font-medium transition-colors"
              style={{ color: "var(--color-stone)" }}
            >
              Pricing
            </Link>
            <Link
              href="/login"
              className="text-sm font-medium transition-colors"
              style={{ color: "var(--color-stone)" }}
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="rounded-md px-4 py-2 text-sm font-semibold text-white transition-colors"
              style={{ background: "var(--color-ochre)" }}
            >
              Try free
            </Link>
          </div>
        </nav>
      </header>
      <main>{children}</main>
    </div>
  );
}
