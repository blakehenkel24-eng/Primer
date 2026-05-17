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
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-all ${
          isDone
            ? "bg-green-500 text-white"
            : isActive
            ? "bg-blue-600 text-white"
            : "bg-gray-100 text-gray-400"
        }`}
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
        className={`text-sm font-medium transition-colors ${
          isDone
            ? "text-green-700"
            : isActive
            ? "text-blue-700"
            : "text-gray-400"
        }`}
      >
        {label}
        {isActive && (
          <span className="ml-2 inline-flex gap-0.5">
            <span className="animate-bounce h-1 w-1 rounded-full bg-blue-500 [animation-delay:-0.3s]" />
            <span className="animate-bounce h-1 w-1 rounded-full bg-blue-500 [animation-delay:-0.15s]" />
            <span className="animate-bounce h-1 w-1 rounded-full bg-blue-500" />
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
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  if (failed) {
    return (
      <div className="max-w-md mx-auto mt-16 text-center">
        <div className="text-4xl mb-4">⚠️</div>
        <h2 className="text-lg font-semibold text-gray-800 mb-2">
          Generation failed
        </h2>
        <p className="text-sm text-gray-500 mb-6">
          {generation?.error_log ?? "An unexpected error occurred."}
        </p>
        <a
          href="/new"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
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
        <h1 className="text-2xl font-bold text-gray-900 mb-1">
          {isComplete ? "Primer ready!" : "Generating your primer…"}
        </h1>
        <p className="text-sm text-gray-500">
          {isComplete
            ? "Your primer has been generated."
            : "Usually takes 4–7 minutes. You can leave this page and come back."}
        </p>
      </div>

      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex justify-between text-xs text-gray-400 mb-1.5">
          <span>Progress</span>
          <span>{progressPercent}%</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
          <div
            className="h-2 rounded-full bg-blue-500 transition-all duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Stage list */}
      <ol className="space-y-3 bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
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
