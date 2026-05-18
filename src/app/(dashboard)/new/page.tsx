import { ScopeForm } from "@/components/primer-wizard/scope-form";

export default function NewPrimerPage() {
  return (
    <div className="max-w-lg">
      <div className="mb-8">
        <p className="font-mono-label mb-2" style={{ color: "var(--color-stone)" }}>
          Scope
        </p>
        <h1 className="text-3xl">New Primer</h1>
        <p className="mt-3 text-sm leading-6" style={{ color: "var(--color-stone)" }}>
          Describe the industry you want to analyze. Primer will generate a
          consulting-grade report with market sizing, competitive landscape,
          and strategic outlook, usually in 4-7 minutes.
        </p>
      </div>
      <ScopeForm />
    </div>
  );
}
