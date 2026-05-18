"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const STAGE_LABELS = [
  "Clarifying scope",
  "Planning research",
  "Gathering sources",
  "Drafting sections",
  "Sizing market",
  "Quality check",
  "Rendering PDF",
];

type GenerationRow = {
  id: string;
  primer_id: string;
  current_stage: number;
  completed_at: string | null;
  error_log: string | null;
};

function StageIndicator({
  index,
  label,
  currentStage,
  isComplete,
}: {
  index: number;
  label: string;
  currentStage: number;
  isComplete: boolean;
}) {
  const stageNumber = index + 1;
  const isDone = currentStage > stageNumber || isComplete;
  const isActive = currentStage === stageNumber && !isComplete;

  return (
    <li className="flex items-center gap-3">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-all"
        style={{
          background: isDone
            ? "var(--color-sienna)"
            : isActive
              ? "var(--color-ochre)"
              : "var(--color-bone)",
          color: isDone || isActive ? "var(--color-paper)" : "var(--color-stone)",
        }}
      >
        {isDone ? (
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          stageNumber
        )}
      </div>
      <span
        className="text-sm font-medium transition-colors"
        style={{
          color: isDone
            ? "var(--color-sienna)"
            : isActive
              ? "var(--color-ochre)"
              : "var(--color-stone)",
        }}
      >
        {label}
        {isActive && (
          <span className="ml-2 inline-flex gap-0.5">
            <span className="h-1 w-1 animate-bounce rounded-full bg-[var(--color-ochre)] [animation-delay:-0.3s]" />
            <span className="h-1 w-1 animate-bounce rounded-full bg-[var(--color-ochre)] [animation-delay:-0.15s]" />
            <span className="h-1 w-1 animate-bounce rounded-full bg-[var(--color-ochre)]" />
          </span>
        )}
      </span>
    </li>
  );
}

export default function StatusPage() {
  const router = useRouter();
  const params = useParams();
  const primerId = params.id as string;

  const [generation, setGeneration] = useState<GenerationRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    // Initial fetch
    supabase
      .from("generations")
      .select("id, primer_id, current_stage, completed_at, error_log")
      .eq("primer_id", primerId)
      .single()
      .then(({ data, error }) => {
        if (error || !data) {
          setFailed(true);
          setLoading(false);
          return;
        }
        setGeneration(data);
        setLoading(false);

        if (data.error_log) {
          setFailed(true);
          return;
        }

        if (data.completed_at) {
          router.push(`/primers/${primerId}`);
        }
      });

    // Subscribe to realtime changes
    const channel = supabase
      .channel(`generation:${primerId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "generations",
          filter: `primer_id=eq.${primerId}`,
        },
        (payload) => {
          const updated = payload.new as GenerationRow;
          setGeneration(updated);

          if (updated.error_log) {
            setFailed(true);
            return;
          }

          if (updated.completed_at) {
            router.push(`/primers/${primerId}`);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [primerId, router]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--color-ochre)] border-t-transparent" />
      </div>
    );
  }

  if (failed) {
    return (
      <div className="max-w-md mx-auto mt-16 text-center">
        <p className="font-mono-label mb-3" style={{ color: "var(--color-sienna)" }}>
          Error
        </p>
        <h2 className="mb-2 text-2xl">
          Generation failed
        </h2>
        <p className="mb-6 text-sm leading-6" style={{ color: "var(--color-stone)" }}>
          {generation?.error_log ?? "An unexpected error occurred."}
        </p>
        <a
          href="/new"
          className="brand-button px-4 py-2 text-sm"
        >
          Try again
        </a>
      </div>
    );
  }

  const currentStage = generation?.current_stage ?? 0;
  const isComplete = Boolean(generation?.completed_at);
  const progressPercent = isComplete
    ? 100
    : Math.round((currentStage / STAGE_LABELS.length) * 100);

  return (
    <div className="max-w-lg mx-auto mt-8">
      <div className="mb-8">
        <p className="font-mono-label mb-2" style={{ color: "var(--color-stone)" }}>
          Generation
        </p>
        <h1 className="mb-2 text-3xl">
          {isComplete ? "Primer ready!" : "Generating your primer…"}
        </h1>
        <p className="text-sm leading-6" style={{ color: "var(--color-stone)" }}>
          {isComplete
            ? "Your primer has been generated."
            : "Usually takes 4-7 minutes. You can leave this page and come back."}
        </p>
      </div>

      {/* Progress bar */}
      <div className="mb-8">
        <div className="font-mono-label mb-2 flex justify-between" style={{ color: "var(--color-stone)" }}>
          <span>Progress</span>
          <span>{progressPercent}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-paper)]">
          <div
            className="h-2 rounded-full bg-[var(--color-ochre)] transition-all duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Stage list */}
      <ol className="brand-panel space-y-3 rounded-md p-6">
        {STAGE_LABELS.map((label, i) => (
          <StageIndicator
            key={label}
            index={i}
            label={label}
            currentStage={currentStage}
            isComplete={isComplete}
          />
        ))}
      </ol>
    </div>
  );
}
