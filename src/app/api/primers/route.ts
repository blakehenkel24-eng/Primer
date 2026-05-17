import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { inngest } from "@/lib/inngest/client";

export async function POST(req: NextRequest) {
  // 1. Authenticate
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 2. Validate body
  let body: { industry?: string; geography?: string; scope_notes?: string | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.industry || typeof body.industry !== "string" || !body.industry.trim()) {
    return NextResponse.json({ error: "industry is required" }, { status: 422 });
  }

  const industry = body.industry.trim();
  const geography = (body.geography ?? "US").trim();
  const scopeNotes = body.scope_notes?.trim() || null;

  // 3. Check plan limits via admin client
  const admin = createAdminClient();
  const { data: subscription, error: subError } = await admin
    .from("subscriptions")
    .select("primers_used_this_period, primers_limit, status")
    .eq("user_id", user.id)
    .single();

  if (subError || !subscription) {
    return NextResponse.json(
      { error: "Could not verify subscription. Please try again." },
      { status: 500 }
    );
  }

  if (subscription.status !== "active" && subscription.status !== "trialing") {
    return NextResponse.json(
      { error: "Your subscription is not active." },
      { status: 403 }
    );
  }

  if (subscription.primers_used_this_period >= subscription.primers_limit) {
    return NextResponse.json(
      { error: "You have reached your primer limit for this billing period." },
      { status: 403 }
    );
  }

  // 4. Create primer record
  const { data: primer, error: primerError } = await admin
    .from("primers")
    .insert({
      user_id: user.id,
      industry,
      geography,
      scope_notes: scopeNotes,
      status: "generating",
    })
    .select("id")
    .single();

  if (primerError || !primer) {
    return NextResponse.json(
      { error: "Failed to create primer record." },
      { status: 500 }
    );
  }

  // 5. Create generation tracking record
  const { error: genError } = await admin.from("generations").insert({
    primer_id: primer.id,
    current_stage: 1,
    stage_statuses: { "1": "pending", "2": "pending", "3": "pending", "4": "pending", "5": "pending", "6": "pending", "7": "pending" },
    cost_breakdown: {},
  });

  if (genError) {
    // Clean up primer if generation record fails
    await admin.from("primers").delete().eq("id", primer.id);
    return NextResponse.json(
      { error: "Failed to initialize generation tracking." },
      { status: 500 }
    );
  }

  // 6. Increment primers_used_this_period
  const { error: incrementError } = await admin
    .from("subscriptions")
    .update({
      primers_used_this_period: subscription.primers_used_this_period + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", user.id);

  if (incrementError) {
    // Non-fatal — generation can still proceed
    console.error("Failed to increment primers_used_this_period:", incrementError);
  }

  // 7. Trigger Inngest pipeline
  try {
    await inngest.send({
      name: "primer/generate.requested",
      data: { primerId: primer.id, userId: user.id },
    });
  } catch (inngestError) {
    console.error("Failed to send Inngest event:", inngestError);
    // Still return the primer — user can retry generation later
    // Mark primer as failed so it doesn't appear stuck
    await admin
      .from("primers")
      .update({ status: "failed" })
      .eq("id", primer.id);
    return NextResponse.json(
      { error: "Failed to start generation pipeline. Please try again." },
      { status: 502 }
    );
  }

  // 8. Return primerId
  return NextResponse.json({ primerId: primer.id }, { status: 201 });
}
