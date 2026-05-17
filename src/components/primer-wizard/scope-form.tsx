"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const GEOGRAPHY_OPTIONS = [
  { value: "US", label: "United States" },
  { value: "UK", label: "United Kingdom" },
  { value: "EU", label: "European Union" },
  { value: "Global", label: "Global" },
  { value: "Canada", label: "Canada" },
  { value: "Australia", label: "Australia" },
];

export function ScopeForm() {
  const router = useRouter();
  const [industry, setIndustry] = useState("");
  const [geography, setGeography] = useState("US");
  const [scopeNotes, setScopeNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!industry.trim()) {
      setError("Industry is required.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/primers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          industry: industry.trim(),
          geography,
          scope_notes: scopeNotes.trim() || null,
        }),
      });

      const body = await res.json();

      if (!res.ok) {
        setError(body.error ?? "Something went wrong. Please try again.");
        return;
      }

      router.push(`/primers/${body.primerId}/status`);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-lg">
      <div>
        <label
          htmlFor="industry"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Industry <span className="text-red-500">*</span>
        </label>
        <input
          id="industry"
          type="text"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          placeholder="e.g. Commercial Real Estate Software"
          disabled={loading}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
          required
        />
      </div>

      <div>
        <label
          htmlFor="geography"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Geography
        </label>
        <select
          id="geography"
          value={geography}
          onChange={(e) => setGeography(e.target.value)}
          disabled={loading}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
        >
          {GEOGRAPHY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="scope-notes"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Scope Notes{" "}
          <span className="text-gray-400 font-normal">(optional)</span>
        </label>
        <textarea
          id="scope-notes"
          value={scopeNotes}
          onChange={(e) => setScopeNotes(e.target.value)}
          placeholder="Any focus areas, sub-segments, or context to guide the primer…"
          rows={4}
          disabled={loading}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 resize-none"
        />
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-md bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? "Generating…" : "Generate Primer"}
      </button>
    </form>
  );
}
