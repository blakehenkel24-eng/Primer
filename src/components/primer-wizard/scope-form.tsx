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
          className="font-mono-label block mb-2"
          style={{ color: "var(--color-stone)" }}
        >
          Industry <span style={{ color: "var(--color-sienna)" }}>*</span>
        </label>
        <input
          id="industry"
          type="text"
          value={industry}
          onChange={(e) => setIndustry(e.target.value)}
          placeholder="e.g. Commercial Real Estate Software"
          disabled={loading}
          className="brand-input disabled:opacity-50"
          required
        />
      </div>

      <div>
        <label
          htmlFor="geography"
          className="font-mono-label block mb-2"
          style={{ color: "var(--color-stone)" }}
        >
          Geography
        </label>
        <select
          id="geography"
          value={geography}
          onChange={(e) => setGeography(e.target.value)}
          disabled={loading}
          className="brand-input disabled:opacity-50"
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
          className="font-mono-label block mb-2"
          style={{ color: "var(--color-stone)" }}
        >
          Scope Notes{" "}
          <span className="font-normal" style={{ color: "var(--color-stone)" }}>
            (optional)
          </span>
        </label>
        <textarea
          id="scope-notes"
          value={scopeNotes}
          onChange={(e) => setScopeNotes(e.target.value)}
          placeholder="Any focus areas, sub-segments, or context to guide the primer…"
          rows={4}
          disabled={loading}
          className="brand-input resize-none disabled:opacity-50"
        />
      </div>

      {error && (
        <p
          className="rounded-md border px-3 py-2 text-sm"
          style={{ borderColor: "var(--color-sienna)", color: "var(--color-sienna)" }}
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="brand-button w-full px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Generating…" : "Generate Primer"}
      </button>
    </form>
  );
}
