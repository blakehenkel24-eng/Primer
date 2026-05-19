import { createAdminClient } from "@/lib/supabase/admin";
import type { SectionDraft } from "@/lib/ai/schemas/section";

export interface RenderResult {
  htmlUrl: string;
  pdfUrl: string;
}

interface ChartDatum {
  label: string;
  value: number;
}

interface ChartSpec {
  type: "bar" | "line" | "waterfall";
  title: string;
  source?: string;
  data: ChartDatum[];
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

export function buildPrimerHtml(title: string, sections: SectionDraft[]): string {
  const orderedSections = sections
    .slice()
    .sort((a, b) => a.sectionNumber - b.sectionNumber);
  const generatedDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  let exhibitNumber = 1;
  const sectionHtml = orderedSections
    .map((section) => {
      const rendered = markdownToHtml(section.content, {
        nextExhibitNumber: () => exhibitNumber++,
        sectionTitle: section.title,
      });

      return `<section class="primer-section" id="section-${section.sectionNumber}">
    <div class="section-rule"></div>
    <div class="section-kicker">Section ${section.sectionNumber
      .toString()
      .padStart(2, "0")}</div>
    <h2>${escapeHtml(section.title)}</h2>
    <div class="section-body">${rendered}</div>
  </section>`;
    })
    .join("\n");
  const tocHtml = orderedSections
    .map(
      (section) =>
        `<li><a href="#section-${section.sectionNumber}"><span>${section.sectionNumber
          .toString()
          .padStart(2, "0")}</span>${escapeHtml(section.title)}</a></li>`
    )
    .join("");
  const citationHtml = buildCitationAppendix(orderedSections);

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
  <header class="cover">
    <div class="brand-row">
      <div class="wordmark">Ops<span>2</span>EBITDA</div>
      <div class="cover-meta">Industry Primer / ${generatedDate}</div>
    </div>
    <div class="cover-rule"></div>
    <div class="eyebrow"><span></span> Operator-grade industry primer</div>
    <h1>${escapeHtml(title)}</h1>
    <p class="dek">A data-backed operating brief for buyers, operators, and value creation teams who need to move from market structure to EBITDA levers.</p>
    <div class="cover-grid">
      <div><strong>${orderedSections.length}</strong><span>Sections</span></div>
      <div><strong>${Math.max(exhibitNumber - 1, 0)}</strong><span>Exhibits</span></div>
      <div><strong>${countCitations(orderedSections)}</strong><span>Cited claims</span></div>
      <div><strong>Ops</strong><span>to EBITDA lens</span></div>
    </div>
  </header>
  <nav class="toc" aria-label="Table of contents">
    <div class="section-kicker">Contents</div>
    <ol>${tocHtml}</ol>
  </nav>
  <main>${sectionHtml}</main>
  ${citationHtml}
</body>
</html>`;
}

function markdownToHtml(
  md: string,
  context: { nextExhibitNumber: () => number; sectionTitle: string }
): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const output: string[] = [];
  let paragraph: string[] = [];
  let list: { tag: "ol" | "ul"; items: string[] } | null = null;
  let blockquote: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    output.push(`<p>${paragraph.join(" ")}</p>`);
    paragraph = [];
  };

  const flushList = (tag?: "ol" | "ul") => {
    if (!list || (tag && list.tag !== tag)) return;
    output.push(`<${list.tag}>${list.items.join("")}</${list.tag}>`);
    list = null;
  };

  const appendListItem = (tag: "ol" | "ul", content: string) => {
    if (list && list.tag !== tag) flushList();
    list ??= { tag, items: [] };
    list.items.push(`<li>${content}</li>`);
  };

  const flushBlockquote = () => {
    if (blockquote.length === 0) return;
    output.push(
      `<aside class="insight-callout">${blockquote
        .map((line) => `<p>${line}</p>`)
        .join("")}</aside>`
    );
    blockquote = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      flushList();
      flushBlockquote();
      continue;
    }

    if (isTableStart(lines, i)) {
      flushParagraph();
      flushList();
      flushBlockquote();
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i += 1;
      }
      i -= 1;
      output.push(tableToHtml(tableLines, context.nextExhibitNumber(), context.sectionTitle));
      continue;
    }

    if (line === "```chart") {
      flushParagraph();
      flushList();
      flushBlockquote();
      const chartLines: string[] = [];
      i += 1;
      while (i < lines.length && lines[i].trim() !== "```") {
        chartLines.push(lines[i]);
        i += 1;
      }
      const chart = parseChartBlock(chartLines);
      output.push(chartToHtml(chart, context.nextExhibitNumber(), context.sectionTitle));
      continue;
    }

    if (line.startsWith("> ")) {
      flushParagraph();
      flushList();
      blockquote.push(formatInline(escapeHtml(line.slice(2).trim())));
      continue;
    }

    if (line.startsWith("- ")) {
      flushParagraph();
      flushBlockquote();
      appendListItem("ul", formatInline(escapeHtml(line.slice(2).trim())));
      continue;
    }

    const orderedListMatch = line.match(/^\d+\.\s+(.+)$/);
    if (orderedListMatch) {
      flushParagraph();
      flushBlockquote();
      appendListItem("ol", formatInline(escapeHtml(orderedListMatch[1].trim())));
      continue;
    }

    flushList();
    flushBlockquote();

    if (/^Source:/i.test(line)) {
      flushParagraph();
      output.push(`<p class="source-line">${formatInline(escapeHtml(line))}</p>`);
      continue;
    }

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
  flushBlockquote();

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

function tableToHtml(lines: string[], exhibitNumber: number, sectionTitle: string): string {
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

  return `<figure class="exhibit">
    <figcaption>Exhibit ${exhibitNumber}: ${escapeHtml(sectionTitle)}</figcaption>
    <table><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>
  </figure>`;
}

function parseChartBlock(lines: string[]): ChartSpec {
  let type: ChartSpec["type"] = "bar";
  let title = "Operating data snapshot";
  let source: string | undefined;
  const data: ChartDatum[] = [];
  let inData = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line === "data:") {
      inData = true;
      continue;
    }

    if (inData) {
      const datum = parseChartDatum(line);
      if (datum) data.push(datum);
      continue;
    }

    const [key, ...valueParts] = line.split(":");
    const value = valueParts.join(":").trim();
    if (!value) continue;

    if (key === "type" && isChartType(value)) type = value;
    if (key === "title") title = value;
    if (key === "source") source = value;
  }

  return { type, title, source, data };
}

function isChartType(value: string): value is ChartSpec["type"] {
  return value === "bar" || value === "line" || value === "waterfall";
}

function parseChartDatum(line: string): ChartDatum | null {
  const normalized = line.replace(/^-\s*/, "");
  const [label, ...valueParts] = normalized.split(":");
  const value = parseNumber(valueParts.join(":"));
  if (!label.trim() || value === null) return null;
  return { label: label.trim(), value };
}

function parseNumber(value: string): number | null {
  const match = value.replace(/[$,%]/g, "").replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

function chartToHtml(chart: ChartSpec, exhibitNumber: number, sectionTitle: string): string {
  const title = chart.title || sectionTitle;
  return `<figure class="exhibit chart-exhibit">
    <figcaption>Exhibit ${exhibitNumber}: ${escapeHtml(title)}</figcaption>
    ${chartSvg(chart)}
    ${chart.source ? `<p class="source-line">${formatInline(escapeHtml(`Source: ${chart.source}`))}</p>` : ""}
  </figure>`;
}

function chartSvg(chart: ChartSpec): string {
  if (chart.data.length === 0) return emptyChartSvg();
  if (chart.type === "line") return lineChartSvg(chart);
  if (chart.type === "waterfall") return waterfallChartSvg(chart);
  return barChartSvg(chart);
}

function emptyChartSvg(): string {
  return `<svg class="chart-svg" viewBox="0 0 720 300" role="img" aria-label="Empty chart">
    <rect x="0" y="0" width="720" height="300" rx="6" class="chart-bg"></rect>
    <text x="360" y="155" text-anchor="middle" class="chart-muted">Chart data unavailable</text>
  </svg>`;
}

function barChartSvg(chart: ChartSpec): string {
  const width = 720;
  const height = 320;
  const left = 74;
  const top = 28;
  const bottom = 72;
  const plotWidth = width - left - 28;
  const plotHeight = height - top - bottom;
  const max = Math.max(...chart.data.map((d) => d.value), 1);
  const gap = 14;
  const barWidth = Math.max(18, (plotWidth - gap * (chart.data.length - 1)) / chart.data.length);

  const bars = chart.data
    .map((datum, index) => {
      const barHeight = (datum.value / max) * plotHeight;
      const x = left + index * (barWidth + gap);
      const y = top + plotHeight - barHeight;
      return `<g>
        <rect x="${round(x)}" y="${round(y)}" width="${round(barWidth)}" height="${round(barHeight)}" class="chart-bar"></rect>
        <text x="${round(x + barWidth / 2)}" y="${round(y - 7)}" text-anchor="middle" class="chart-value">${escapeHtml(formatChartValue(datum.value))}</text>
        <text x="${round(x + barWidth / 2)}" y="${height - 42}" text-anchor="middle" class="chart-label">${escapeHtml(truncateLabel(datum.label))}</text>
      </g>`;
    })
    .join("");

  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(chart.title)}">
    <rect x="0" y="0" width="${width}" height="${height}" rx="6" class="chart-bg"></rect>
    ${chartGrid(left, top, plotWidth, plotHeight)}
    <line x1="${left}" y1="${top + plotHeight}" x2="${left + plotWidth}" y2="${top + plotHeight}" class="chart-axis"></line>
    ${bars}
  </svg>`;
}

function lineChartSvg(chart: ChartSpec): string {
  const width = 720;
  const height = 320;
  const left = 70;
  const top = 30;
  const bottom = 76;
  const plotWidth = width - left - 34;
  const plotHeight = height - top - bottom;
  const values = chart.data.map((d) => d.value);
  const min = Math.min(...values, 0);
  const max = Math.max(...values, 1);
  const span = Math.max(max - min, 1);
  const step = chart.data.length > 1 ? plotWidth / (chart.data.length - 1) : 0;
  const points = chart.data.map((datum, index) => {
    const x = left + index * step;
    const y = top + plotHeight - ((datum.value - min) / span) * plotHeight;
    return { ...datum, x, y };
  });
  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${round(point.x)} ${round(point.y)}`)
    .join(" ");
  const markers = points
    .map(
      (point) => `<g>
        <circle cx="${round(point.x)}" cy="${round(point.y)}" r="4.5" class="chart-dot"></circle>
        <text x="${round(point.x)}" y="${round(point.y - 10)}" text-anchor="middle" class="chart-value">${escapeHtml(formatChartValue(point.value))}</text>
        <text x="${round(point.x)}" y="${height - 42}" text-anchor="middle" class="chart-label">${escapeHtml(truncateLabel(point.label))}</text>
      </g>`
    )
    .join("");

  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(chart.title)}">
    <rect x="0" y="0" width="${width}" height="${height}" rx="6" class="chart-bg"></rect>
    ${chartGrid(left, top, plotWidth, plotHeight)}
    <path d="${path}" class="chart-line"></path>
    ${markers}
  </svg>`;
}

function waterfallChartSvg(chart: ChartSpec): string {
  const width = 720;
  const height = 320;
  const left = 74;
  const top = 28;
  const bottom = 72;
  const plotWidth = width - left - 28;
  const plotHeight = height - top - bottom;
  const running = chart.data.reduce<number[]>((totals, datum, index) => {
    const prior = index === 0 ? 0 : totals[index - 1];
    totals.push(prior + datum.value);
    return totals;
  }, []);
  const min = Math.min(0, ...running, ...chart.data.map((d) => d.value));
  const max = Math.max(1, ...running, ...chart.data.map((d) => d.value));
  const span = Math.max(max - min, 1);
  const zeroY = top + plotHeight - ((0 - min) / span) * plotHeight;
  const gap = 14;
  const barWidth = Math.max(18, (plotWidth - gap * (chart.data.length - 1)) / chart.data.length);
  const bars = chart.data.map((datum, index) => {
    const prior = index === 0 ? 0 : running[index - 1];
    const total = running[index];
    const x = left + index * (barWidth + gap);
    const y1 = top + plotHeight - ((prior - min) / span) * plotHeight;
    const y2 = top + plotHeight - ((total - min) / span) * plotHeight;
    const y = Math.min(y1, y2);
    const barHeight = Math.max(Math.abs(y2 - y1), 2);
    const connectorX = x + barWidth + gap / 2;

    return `<g>
      <rect x="${round(x)}" y="${round(y)}" width="${round(barWidth)}" height="${round(barHeight)}" class="${datum.value >= 0 ? "chart-bar" : "chart-bar-negative"}"></rect>
      ${index < chart.data.length - 1 ? `<line x1="${round(x + barWidth)}" y1="${round(y2)}" x2="${round(connectorX)}" y2="${round(y2)}" class="chart-connector"></line>` : ""}
      <text x="${round(x + barWidth / 2)}" y="${round(y - 7)}" text-anchor="middle" class="chart-value">${escapeHtml(formatChartValue(datum.value))}</text>
      <text x="${round(x + barWidth / 2)}" y="${height - 42}" text-anchor="middle" class="chart-label">${escapeHtml(truncateLabel(datum.label))}</text>
    </g>`;
  }).join("");

  return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(chart.title)}">
    <rect x="0" y="0" width="${width}" height="${height}" rx="6" class="chart-bg"></rect>
    ${chartGrid(left, top, plotWidth, plotHeight)}
    <line x1="${left}" y1="${round(zeroY)}" x2="${left + plotWidth}" y2="${round(zeroY)}" class="chart-axis"></line>
    ${bars}
  </svg>`;
}

function chartGrid(left: number, top: number, width: number, height: number): string {
  return Array.from({ length: 4 }, (_, index) => {
    const y = top + (height / 3) * index;
    return `<line x1="${left}" y1="${round(y)}" x2="${left + width}" y2="${round(y)}" class="chart-grid"></line>`;
  }).join("");
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatChartValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function truncateLabel(value: string): string {
  return value.length > 18 ? `${value.slice(0, 16)}...` : value;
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

function countCitations(sections: SectionDraft[]): number {
  return sections.reduce((sum, section) => sum + section.citations.length, 0);
}

function buildCitationAppendix(sections: SectionDraft[]): string {
  const citations = dedupeCitations(sections.flatMap((section) =>
    section.citations.map((citation) => ({
      ...citation,
      sectionNumber: section.sectionNumber,
    }))
  ));

  if (citations.length === 0) return "";

  const citationRows = citations
    .sort((a, b) => a.footnoteNumber - b.footnoteNumber)
    .map(
      (citation) =>
        `<li><span>[${citation.footnoteNumber}]</span><strong>Section ${citation.sectionNumber}</strong> ${escapeHtml(
          citation.sourceTitle
        )}${citation.sourceUrl ? `, ${escapeHtml(citation.sourceUrl)}` : ""}</li>`
    )
    .join("");

  return `<section class="sources">
    <div class="section-kicker">Sources</div>
    <h2>Source Notes</h2>
    <ol>${citationRows}</ol>
  </section>`;
}

function dedupeCitations<T extends { footnoteNumber: number; sourceTitle: string; sourceUrl?: string }>(
  citations: T[]
): T[] {
  const seen = new Set<string>();
  return citations.filter((citation) => {
    const key = `${citation.footnoteNumber}|${citation.sourceTitle}|${citation.sourceUrl ?? ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const PRIMER_CSS = `
@page {
  size: A4;
  margin: 0.62in 0.58in 0.7in;
  @bottom-left {
    content: "Ops2EBITDA";
    color: #928B7E;
    font-family: "JetBrains Mono", monospace;
    font-size: 7pt;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  @bottom-right {
    content: counter(page);
    color: #928B7E;
    font-family: "JetBrains Mono", monospace;
    font-size: 7pt;
  }
}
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
  line-height: 1.58;
}
.cover {
  min-height: 9.6in;
  padding: 0.06in 0 0;
  page-break-after: always;
}
.brand-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.25in;
}
.wordmark {
  color: var(--ink);
  font-family: "Newsreader", Georgia, serif;
  font-size: 18pt;
  font-weight: 500;
  letter-spacing: -0.025em;
  line-height: 1;
  white-space: nowrap;
}
.wordmark span {
  color: var(--ochre);
  font-style: italic;
  font-weight: 600;
  padding: 0 0.025em;
}
.cover-meta {
  color: var(--stone);
  font-family: "JetBrains Mono", monospace;
  font-size: 7pt;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.cover-rule {
  height: 1px;
  margin: 1.08in 0 0.24in;
  background: var(--line);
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
.eyebrow {
  display: flex;
  align-items: center;
  gap: 0.12in;
}
.eyebrow span {
  width: 0.055in;
  height: 0.055in;
  background: var(--ochre);
  border-radius: 50%;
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
  max-width: 6.7in;
  margin: 0.32in 0 0.16in;
  font-size: 48pt;
  line-height: 0.98;
}
.dek {
  max-width: 5.4in;
  margin: 0;
  color: var(--ink);
  font-family: "Newsreader", Georgia, serif;
  font-size: 14pt;
  font-style: italic;
  line-height: 1.35;
}
.cover-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.18in;
  margin-top: 0.54in;
  padding-top: 0.24in;
  border-top: 1px solid var(--line);
}
.cover-grid div {
  min-height: 0.76in;
}
.cover-grid strong {
  display: block;
  color: var(--ochre);
  font-family: "Newsreader", Georgia, serif;
  font-size: 28pt;
  font-weight: 500;
  line-height: 1;
}
.cover-grid span {
  display: block;
  margin-top: 0.08in;
  color: var(--stone);
  font-family: "JetBrains Mono", monospace;
  font-size: 6.8pt;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.toc {
  padding-top: 0.06in;
  page-break-after: always;
}
.toc ol {
  margin: 0.26in 0 0;
  padding: 0;
  list-style: none;
}
.toc li {
  margin: 0;
  border-bottom: 1px solid var(--line);
}
.toc a {
  display: grid;
  grid-template-columns: 0.42in 1fr;
  gap: 0.16in;
  padding: 0.12in 0;
  color: var(--ink);
  font-family: "Newsreader", Georgia, serif;
  font-size: 15pt;
  line-height: 1.16;
  text-decoration: none;
}
.toc a span {
  color: var(--ochre);
  font-family: "JetBrains Mono", monospace;
  font-size: 8pt;
  letter-spacing: 0.08em;
}
.sources {
  page-break-inside: avoid;
  margin: 0 0 0.38in;
  padding-top: 0.16in;
}
.primer-section {
  margin: 0 0 0.38in;
  padding-top: 0.16in;
}
.section-rule {
  height: 1px;
  margin-bottom: 0.16in;
  background: var(--line);
}
h2 {
  margin: 0.06in 0 0.16in;
  font-size: 21pt;
  line-height: 1.12;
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
.section-body {
  column-gap: 0.34in;
}
ul {
  margin: 0.04in 0 0.16in;
  padding-left: 0.22in;
}
ol {
  margin: 0.04in 0 0.16in;
  padding-left: 0.26in;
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
  margin: 0;
  border-collapse: collapse;
  font-size: 9.2pt;
}
.exhibit {
  margin: 0.18in 0 0.24in;
  page-break-inside: avoid;
}
.exhibit figcaption {
  margin: 0 0 0.06in;
  color: var(--sienna);
  font-family: "JetBrains Mono", monospace;
  font-size: 7.4pt;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.source-line {
  margin-top: -0.14in;
  color: var(--stone);
  font-family: "JetBrains Mono", monospace;
  font-size: 6.8pt;
  letter-spacing: 0.02em;
}
.chart-exhibit {
  border: 1px solid var(--line);
  background: rgb(251 248 242 / 62%);
  padding: 0.12in;
}
.chart-exhibit .source-line {
  margin: 0.08in 0 0;
}
.chart-svg {
  display: block;
  width: 100%;
  height: auto;
}
.chart-bg {
  fill: var(--paper);
}
.chart-grid {
  stroke: var(--line);
  stroke-width: 1;
}
.chart-axis {
  stroke: var(--stone);
  stroke-width: 1.2;
}
.chart-bar {
  fill: var(--ochre);
}
.chart-bar-negative {
  fill: var(--sienna);
}
.chart-connector {
  stroke: var(--stone);
  stroke-dasharray: 3 3;
  stroke-width: 1;
}
.chart-line {
  fill: none;
  stroke: var(--ochre);
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 3;
}
.chart-dot {
  fill: var(--paper);
  stroke: var(--ochre);
  stroke-width: 2.4;
}
.chart-value {
  fill: var(--sienna);
  font-family: "JetBrains Mono", monospace;
  font-size: 13px;
  font-weight: 500;
}
.chart-label,
.chart-muted {
  fill: var(--stone);
  font-family: "JetBrains Mono", monospace;
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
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
.insight-callout {
  float: right;
  width: 2.15in;
  margin: 0.03in 0 0.14in 0.2in;
  padding: 0.02in 0 0.02in 0.14in;
  border-left: 2px solid var(--ochre);
  color: var(--sienna);
  font-family: "Geist", Arial, sans-serif;
  font-size: 9.4pt;
  font-weight: 600;
  line-height: 1.36;
}
.insight-callout p {
  margin: 0 0 0.08in;
}
.sources {
  page-break-before: always;
}
.sources ol {
  margin: 0.18in 0 0;
  padding: 0;
  list-style: none;
  font-size: 8.6pt;
}
.sources li {
  display: grid;
  grid-template-columns: 0.36in 0.72in 1fr;
  gap: 0.08in;
  margin: 0;
  padding: 0.08in 0;
  border-bottom: 1px solid var(--line);
}
.sources li span,
.sources li strong {
  color: var(--ochre);
  font-family: "JetBrains Mono", monospace;
  font-size: 7pt;
  font-weight: 500;
}
@media print {
  .sources, .exhibit, table { page-break-inside: avoid; }
}
`.trim();
