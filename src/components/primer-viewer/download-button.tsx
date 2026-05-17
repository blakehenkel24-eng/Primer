"use client";

interface DownloadButtonProps {
  pdfUrl: string;
  fileName?: string;
}

export function DownloadButton({ pdfUrl, fileName = "primer.pdf" }: DownloadButtonProps) {
  return (
    <a
      href={pdfUrl}
      download={fileName}
      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
    >
      <svg
        className="h-4 w-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
        />
      </svg>
      Download PDF
    </a>
  );
}
