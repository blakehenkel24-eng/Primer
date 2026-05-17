import { ScopeForm } from "@/components/primer-wizard/scope-form";

export default function NewPrimerPage() {
  return (
    <div className="max-w-lg">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">New Primer</h1>
        <p className="mt-2 text-sm text-gray-500">
          Describe the industry you want to analyze. Primer will generate a
          consulting-grade report with market sizing, competitive landscape,
          and strategic outlook — usually in 4–7 minutes.
        </p>
      </div>
      <ScopeForm />
    </div>
  );
}
