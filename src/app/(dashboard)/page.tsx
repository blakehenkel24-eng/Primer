import { createServerSupabaseClient } from "@/lib/supabase/server";
import Link from "next/link";

type PrimerStatus = "draft" | "scope_confirmed" | "generating" | "complete" | "failed";

function StatusBadge({ status }: { status: PrimerStatus }) {
  const styles: Record<PrimerStatus, string> = {
    draft: "bg-gray-100 text-gray-600",
    scope_confirmed: "bg-yellow-100 text-yellow-700",
    generating: "bg-blue-100 text-blue-700",
    complete: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-600",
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
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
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
          <h1 className="text-2xl font-bold text-gray-900">Your Primers</h1>
          <p className="mt-1 text-sm text-gray-500">
            Consulting-grade industry analyses generated for you.
          </p>
        </div>
        <Link
          href="/new"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          + New Primer
        </Link>
      </div>

      {isEmpty ? (
        <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-gray-200 rounded-xl">
          <div className="text-4xl mb-4">📄</div>
          <h2 className="text-lg font-semibold text-gray-800 mb-2">
            No primers yet
          </h2>
          <p className="text-sm text-gray-500 mb-6 max-w-xs">
            Generate your first consulting-grade industry primer in minutes.
          </p>
          <Link
            href="/new"
            className="rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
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
                className="block rounded-xl border border-gray-200 bg-white p-5 shadow-sm hover:shadow-md hover:border-blue-200 transition-all"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <h3 className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2">
                    {primer.title ?? primer.industry}
                  </h3>
                  <StatusBadge status={primer.status} />
                </div>
                <div className="space-y-1 text-xs text-gray-500">
                  <p>
                    <span className="font-medium text-gray-700">Industry:</span>{" "}
                    {primer.industry}
                  </p>
                  <p>
                    <span className="font-medium text-gray-700">Geography:</span>{" "}
                    {primer.geography}
                  </p>
                  <p className="pt-1 text-gray-400">{createdAt}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
