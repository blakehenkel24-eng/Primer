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
        `<section><div class="section-kicker">Section ${s.sectionNumber
          .toString()
          .padStart(2, "0")}</div><h2>${escapeHtml(s.title)}</h2><div class="section-body">${markdownToHtml(s.content)}</div></section>`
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
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,300..600&display=swap" rel="stylesheet">
  <style>${PRIMER_CSS}</style>
</head>
<body>
  <header>
    <div class="eyebrow">Operator-grade industry primer</div>
    <h1>${escapeHtml(title)}</h1>
    <p>Generated ${generatedDate}</p>
  </header>
  <main>${sectionHtml}</main>
</body>
</html>`;
}

function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const output: string[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    output.push(`<p>${paragraph.join(" ")}</p>`);
    paragraph = [];
  };

  const flushList = () => {
    if (list.length === 0) return;
    output.push(`<ul>${list.join("")}</ul>`);
    list = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    if (isTableStart(lines, i)) {
      flushParagraph();
      flushList();
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i += 1;
      }
      i -= 1;
      output.push(tableToHtml(tableLines));
      continue;
    }

    if (line.startsWith("- ")) {
      flushParagraph();
      list.push(`<li>${formatInline(escapeHtml(line.slice(2).trim()))}</li>`);
      continue;
    }

    flushList();

    if (line.startsWith("### ")) {
      flushParagraph();
      output.push(`<h4>${formatInline(escapeHtml(line.slice(4).trim()))}</h4>`);
      continue;
    }

    if (line.startsWith("## ")) {
      flushParagraph();
      output.push(`<h3>${formatInline(escapeHtml(line.slice(3).trim()))}</h3>`);
      continue;
    }

    paragraph.push(formatInline(escapeHtml(line)));
  }

  flushParagraph();
  flushList();

  return output.join("\n");
}

function isTableStart(lines: string[], index: number): boolean {
  return (
    lines[index]?.trim().startsWith("|") === true &&
    index + 1 < lines.length &&
    isTableSeparator(lines[index + 1])
  );
}

function isTableSeparator(line: string): boolean {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line.trim());
}

function tableToHtml(lines: string[]): string {
  const [headerLine, , ...bodyLines] = lines;
  const headers = splitTableRow(headerLine);
  const bodyRows = bodyLines.map(splitTableRow).filter((row) => row.length > 0);

  const headerHtml = headers
    .map((cell) => `<th>${formatInline(escapeHtml(cell))}</th>`)
    .join("");
  const bodyHtml = bodyRows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => `<td>${formatInline(escapeHtml(cell))}</td>`)
          .join("")}</tr>`
    )
    .join("");

  return `<table><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function formatInline(value: string): string {
  return value
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\*)([^*]+)\*/g, "$1<em>$2</em>")
    .replace(/\[(\d+)\]/g, "<sup>[$1]</sup>");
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
@page { size: A4; margin: 0.85in 0.72in; }
:root {
  --bone: #F4EFE6;
  --paper: #FBF8F2;
  --ink: #161413;
  --stone: #928B7E;
  --ochre: #B8862F;
  --ochre-soft: #DEB870;
  --sienna: #7A2E1F;
  --line: #D7CCBA;
}
* { box-sizing: border-box; }
body {
  margin: 0 auto;
  max-width: 8.5in;
  background: var(--bone);
  color: var(--ink);
  font-family: "Geist", Arial, sans-serif;
  font-size: 10.8pt;
  line-height: 1.62;
}
header {
  margin: 0 0 0.46in;
  padding: 0 0 0.28in;
  border-bottom: 1px solid var(--line);
}
.eyebrow,
.section-kicker {
  color: var(--ochre);
  font-family: "JetBrains Mono", monospace;
  font-size: 7.5pt;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
h1,
h2,
h3,
h4 {
  color: var(--ink);
  font-family: "Newsreader", Georgia, serif;
  font-weight: 500;
  letter-spacing: 0;
}
h1 {
  margin: 0.08in 0 0.06in;
  font-size: 28pt;
  line-height: 1.05;
}
header p {
  margin: 0.12in 0 0;
  color: var(--stone);
  font-family: "JetBrains Mono", monospace;
  font-size: 7.5pt;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
section {
  page-break-inside: avoid;
  margin: 0 0 0.42in;
  padding-top: 0.22in;
  border-top: 1px solid var(--line);
}
h2 {
  margin: 0.06in 0 0.14in;
  font-size: 18pt;
  line-height: 1.18;
}
h3 {
  margin: 0.2in 0 0.06in;
  font-size: 13pt;
}
h4 {
  margin: 0.16in 0 0.04in;
  color: var(--sienna);
  font-size: 11pt;
}
p {
  margin: 0 0 0.12in;
}
ul {
  margin: 0.04in 0 0.16in;
  padding-left: 0.22in;
}
li {
  margin-bottom: 0.05in;
}
strong {
  color: var(--sienna);
  font-weight: 600;
}
em {
  color: var(--stone);
  font-style: italic;
}
sup {
  color: var(--ochre);
  font-family: "JetBrains Mono", monospace;
  font-size: 6.8pt;
  vertical-align: super;
}
table {
  width: 100%;
  margin: 0.16in 0 0.22in;
  border-collapse: collapse;
  page-break-inside: avoid;
  font-size: 9.2pt;
}
th {
  background: color-mix(in srgb, var(--ochre-soft) 42%, var(--paper));
  color: var(--ink);
  font-family: "JetBrains Mono", monospace;
  font-size: 7.4pt;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-align: left;
  text-transform: uppercase;
}
th,
td {
  border: 1px solid var(--line);
  padding: 0.08in 0.1in;
  vertical-align: top;
}
tr:nth-child(even) td {
  background: rgb(251 248 242 / 60%);
}
@media print {
  section, table { page-break-inside: avoid; }
}
`.trim();
