import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DownloadButton } from "@/components/primer-viewer/download-button";

interface PrimerPageProps {
  params: Promise<{ id: string }>;
}

export default async function PrimerPage({ params }: PrimerPageProps) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();

  const { data: primer } = await supabase
    .from("primers")
    .select("*")
    .eq("id", id)
    .single();

  if (!primer) {
    notFound();
  }

  if (primer.status !== "complete") {
    return (
      <div className="mx-auto mt-16 max-w-2xl text-center">
        <p className="font-mono-label mb-3" style={{ color: "var(--color-ochre)" }}>
          In progress
        </p>
        <h1 className="mb-2 text-3xl">
          Still generating your primer
        </h1>
        <p className="mb-6 text-sm leading-6" style={{ color: "var(--color-stone)" }}>
          This primer is not ready yet. Check back in a few minutes.
        </p>
        <a
          href={`/primers/${id}/status`}
          className="brand-button px-4 py-2 text-sm"
        >
          View progress
        </a>
      </div>
    );
  }

  const { data: sections } = await supabase
    .from("primer_sections")
    .select("*")
    .eq("primer_id", id)
    .order("section_number", { ascending: true });

  const title = primer.title ?? `${primer.industry} Primer`;
  const completedAt = primer.completed_at
    ? new Date(primer.completed_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  return (
    <div className="mx-auto max-w-4xl">
      <div
        className="mb-10 border-b pb-8"
        style={{ borderColor: "var(--color-line)" }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono-label mb-3" style={{ color: "var(--color-stone)" }}>
              Generated primer
            </p>
            <h1 className="text-4xl leading-tight">{title}</h1>
            {completedAt && (
              <p className="font-mono-label mt-4" style={{ color: "var(--color-stone)" }}>
                Generated {completedAt}
              </p>
            )}
          </div>
          {primer.pdf_url && (
            <div className="shrink-0">
              <DownloadButton
                pdfUrl={primer.pdf_url}
                fileName={`${title.replace(/\s+/g, "-").toLowerCase()}.pdf`}
              />
            </div>
          )}
        </div>
      </div>

      {sections && sections.length > 0 ? (
        <div className="space-y-12">
          {sections.map((section) => (
            <section
              key={section.id}
              className="grid gap-4 border-t pt-6 md:grid-cols-[4rem_1fr]"
              style={{ borderColor: "var(--color-line)" }}
            >
              <p className="font-mono-label" style={{ color: "var(--color-ochre)" }}>
                {String(section.section_number).padStart(2, "0")}
              </p>
              <div>
                <h2 className="mb-4 text-2xl">{section.title}</h2>
                <div
                  className="max-w-none whitespace-pre-wrap text-[15px] leading-7"
                  style={{ color: "var(--color-ink)" }}
                >
                  {section.content}
                </div>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="mt-8 text-sm" style={{ color: "var(--color-stone)" }}>
          No sections found for this primer.
        </p>
      )}
    </div>
  );
}
