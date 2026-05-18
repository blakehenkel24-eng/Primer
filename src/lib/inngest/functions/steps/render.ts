import { createAdminClient } from "@/lib/supabase/admin";
import type { SectionDraft } from "@/lib/ai/schemas/section";

export interface RenderResult {
  htmlUrl: string;
  pdfUrl: string;
}

export async function runRender(
  primerId: string,
  title: string,
  sections: SectionDraft[]
): Promise<RenderResult> {
  const supabase = createAdminClient();
  const html = buildPrimerHtml(title, sections);
  const htmlPath = `primers/${primerId}/primer.html`;
  const pdfPath = `primers/${primerId}/primer.pdf`;

  // Upload HTML and generate PDF in parallel — they're independent
  const [htmlUpload, pdfBuffer] = await Promise.all([
    supabase.storage
      .from("primer-outputs")
      .upload(htmlPath, new Blob([html], { type: "text/html" }), { upsert: true }),
    generatePdf(html),
  ]);
  assertUploadSucceeded(htmlUpload.error, htmlPath);

  // Upload PDF (depends on pdfBuffer from above)
  const pdfUpload = await supabase.storage
    .from("primer-outputs")
    .upload(pdfPath, pdfBuffer, { contentType: "application/pdf", upsert: true });
  assertUploadSucceeded(pdfUpload.error, pdfPath);

  const { data: htmlUrlData } = supabase.storage
    .from("primer-outputs")
    .getPublicUrl(htmlPath);
  const { data: pdfUrlData } = supabase.storage
    .from("primer-outputs")
    .getPublicUrl(pdfPath);

  return {
    htmlUrl: htmlUrlData.publicUrl,
    pdfUrl: pdfUrlData.publicUrl,
  };
}

async function generatePdf(html: string): Promise<Buffer> {
  const apiKey = process.env.BROWSERLESS_API_KEY;
  if (!apiKey) throw new Error("BROWSERLESS_API_KEY is not set");

  const response = await fetch(
    `https://production-sfo.browserless.io/pdf?token=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        html,
        options: {
          format: "A4",
          margin: {
            top: "1in",
            right: "0.75in",
            bottom: "1in",
            left: "0.75in",
          },
          printBackground: true,
        },
      }),
    }
  );

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Browserless PDF generation failed: ${response.status} ${body.slice(0, 200)}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

function buildPrimerHtml(title: string, sections: SectionDraft[]): string {
  const sectionHtml = sections
    .slice()
    .sort((a, b) => a.sectionNumber - b.sectionNumber)
    .map(
      (s) =>
        `<section><h2>${escapeHtml(s.title)}</h2><div>${markdownToHtml(s.content)}</div></section>`
    )
    .join("\n");

  const generatedDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>${PRIMER_CSS}</style>
</head>
<body>
  <header>
    <h1>${escapeHtml(title)}</h1>
    <p>Generated: ${generatedDate}</p>
  </header>
  <main>${sectionHtml}</main>
</body>
</html>`;
}

function markdownToHtml(md: string): string {
  return escapeHtml(md)
    .replace(/^### (.+)$/gm, "<h4>$1</h4>")
    .replace(/^## (.+)$/gm, "<h3>$1</h3>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/^\- (.+)$/gm, "<li>$1</li>")
    .replace(/\[(\d+)\]/g, "<sup>[$1]</sup>")
    .replace(/\n\n/g, "</p><p>")
    .replace(/^(?!<)(.+)$/gm, "<p>$1</p>");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function assertUploadSucceeded(error: { message: string } | null, path: string): void {
  if (error) {
    throw new Error(`Failed to upload ${path}: ${error.message}`);
  }
}

const PRIMER_CSS = `
body { font-family: Georgia, serif; line-height: 1.6; color: #1a1a1a; max-width: 8.5in; margin: 0 auto; padding: 0 0.5in; }
header { text-align: center; margin-bottom: 2em; padding: 2em 0; border-bottom: 2px solid #333; }
h1 { font-size: 1.8em; margin: 0 0 0.25em; }
h2 { font-size: 1.3em; color: #1a365d; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.3em; margin-top: 1.5em; }
h3 { font-size: 1.1em; color: #2d3748; }
h4 { font-size: 1em; color: #4a5568; }
ul { margin: 0.5em 0; padding-left: 1.5em; }
li { margin-bottom: 0.3em; }
sup { font-size: 0.75em; color: #2b6cb0; }
strong { color: #1a365d; }
section { page-break-inside: avoid; margin-bottom: 2em; }
@media print { section { page-break-inside: avoid; } }
`.trim();
