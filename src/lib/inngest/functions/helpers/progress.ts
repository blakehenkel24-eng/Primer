import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

export async function updateProgress(primerId: string, stage: number) {
  const supabase = createAdminClient();
  await supabase
    .from("generations")
    .update({ current_stage: stage })
    .eq("primer_id", primerId);
}

export async function markGenerationComplete(
  primerId: string,
  costBreakdown: Record<string, number>
) {
  const supabase = createAdminClient();

  // Cast cost_breakdown to Json — Supabase typed client requires exact Json type
  const breakdown: Json = costBreakdown as unknown as Json;

  await supabase
    .from("generations")
    .update({
      completed_at: new Date().toISOString(),
      cost_breakdown: breakdown,
    })
    .eq("primer_id", primerId);

  await supabase
    .from("primers")
    .update({
      status: "complete" as const,
      completed_at: new Date().toISOString(),
    })
    .eq("id", primerId);
}

export async function markGenerationFailed(primerId: string, error: string) {
  const supabase = createAdminClient();

  await supabase
    .from("generations")
    .update({ error_log: error })
    .eq("primer_id", primerId);

  await supabase
    .from("primers")
    .update({ status: "failed" as const })
    .eq("id", primerId);
}
