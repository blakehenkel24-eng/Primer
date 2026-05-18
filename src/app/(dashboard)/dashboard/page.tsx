import { createServerSupabaseClient } from "@/lib/supabase/server";
import Link from "next/link";

type PrimerStatus = "draft" | "scope_confirmed" | "generating" | "complete" | "failed";

function StatusBadge({ status }: { status: PrimerStatus }) {
  const styles: Record<PrimerStatus, React.CSSProperties> = {
    draft: { background: "var(--color-bone)", color: "var(--color-stone)" },
    scope_confirmed: { background: "var(--color-ochre-soft)", color: "var(--color-ink)" },
    generating: { background: "var(--color-ochre-soft)", color: "var(--color-sienna)" },
    complete: { background: "var(--color-paper)", color: "var(--color-sienna)" },
    failed: { background: "rgb(122 46 31 / 10%)", color: "var(--color-sienna)" },
  };

  const labels: Record<PrimerStatus, string> = {
    draft: "Draft",
    scope_confirmed: "Scope Confirmed",
    generating: "Generating",
    complete: "Complete",
    failed: "Failed",
  };

  return (
    <span
      className="font-mono-label inline-flex items-center rounded-full px-2.5 py-1"
      style={styles[status]}
    >
      {labels[status]}
    </span>
  );
}

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: primers } = await supabase
    .from("primers")
    .select("id, title, industry, geography, status, created_at, completed_at")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false });

  const isEmpty = !primers || primers.length === 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <p className="font-mono-label mb-2" style={{ color: "var(--color-stone)" }}>
            Library
          </p>
          <h1 className="text-3xl">Your Primers</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--color-stone)" }}>
            Consulting-grade industry analyses generated for you.
          </p>
        </div>
        <Link
          href="/new"
          className="brand-button px-4 py-2 text-sm"
        >
          + New Primer
        </Link>
      </div>

      {isEmpty ? (
        <div
          className="brand-panel flex flex-col items-center justify-center rounded-md border-dashed py-24 text-center"
        >
          <p className="font-mono-label mb-3" style={{ color: "var(--color-ochre)" }}>
            Empty
          </p>
          <h2 className="mb-2 text-2xl">
            No primers yet
          </h2>
          <p className="mb-6 max-w-xs text-sm leading-6" style={{ color: "var(--color-stone)" }}>
            Generate your first consulting-grade industry primer in minutes.
          </p>
          <Link
            href="/new"
            className="brand-button px-5 py-2.5 text-sm"
          >
            Generate your first primer
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {primers.map((primer) => {
            const href =
              primer.status === "complete"
                ? `/primers/${primer.id}`
                : `/primers/${primer.id}/status`;

            const createdAt = new Date(primer.created_at).toLocaleDateString(
              "en-US",
              { month: "short", day: "numeric", year: "numeric" }
            );

            return (
              <Link
                key={primer.id}
                href={href}
                className="brand-panel block rounded-md p-5 transition-colors hover:border-[var(--color-ochre)]"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <h3 className="text-base leading-snug line-clamp-2">
                    {primer.title ?? primer.industry}
                  </h3>
                  <StatusBadge status={primer.status} />
                </div>
                <div className="space-y-1 text-xs" style={{ color: "var(--color-stone)" }}>
                  <p>
                    <span className="font-medium" style={{ color: "var(--color-ink)" }}>Industry:</span>{" "}
                    {primer.industry}
                  </p>
                  <p>
                    <span className="font-medium" style={{ color: "var(--color-ink)" }}>Geography:</span>{" "}
                    {primer.geography}
                  </p>
                  <p className="font-mono-label pt-2" style={{ color: "var(--color-stone)" }}>
                    {createdAt}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
