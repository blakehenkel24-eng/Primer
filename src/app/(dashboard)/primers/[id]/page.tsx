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
      <div className="max-w-2xl mx-auto mt-16 text-center">
        <div className="text-5xl mb-4">⏳</div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Still generating your primer
        </h1>
        <p className="text-gray-500 mb-6">
          This primer is not ready yet. Check back in a few minutes.
        </p>
        <a
          href={`/primers/${id}/status`}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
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
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-1">{title}</h1>
          {completedAt && (
            <p className="text-sm text-gray-500">Generated {completedAt}</p>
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

      {/* Sections */}
      {sections && sections.length > 0 ? (
        <div className="space-y-10">
          {sections.map((section) => (
            <section key={section.id}>
              <h2 className="text-xl font-bold text-gray-900 mb-3 border-b border-gray-200 pb-2">
                {section.section_number}. {section.title}
              </h2>
              <div className="prose prose-gray max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap">
                {section.content}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <p className="text-gray-500 mt-8">No sections found for this primer.</p>
      )}
    </div>
  );
}
