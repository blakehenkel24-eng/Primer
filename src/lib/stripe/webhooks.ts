import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PlanId } from "./plans";

function stripePlanToPlanId(plan: string): PlanId {
  if (plan === "starter") return "starter";
  if (plan === "pro") return "pro";
  return "free";
}

export async function handleCheckoutSessionCompleted(
  session: Stripe.Checkout.Session
): Promise<void> {
  const supabase = createAdminClient();
  const userId = session.metadata?.user_id;
  if (!userId) return;

  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id ?? null;
  const plan = stripePlanToPlanId(session.metadata?.plan ?? "free");

  await supabase.from("subscriptions").upsert(
    {
      user_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: subscriptionId,
      plan,
      status: "active",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
}

export async function handleSubscriptionUpdated(
  subscription: Stripe.Subscription
): Promise<void> {
  const supabase = createAdminClient();
  const subscriptionId = subscription.id;

  const statusMap: Record<string, "active" | "canceled" | "past_due" | "trialing"> = {
    active: "active",
    canceled: "canceled",
    past_due: "past_due",
    trialing: "trialing",
  };
  const status = statusMap[subscription.status] ?? "active";

  const plan = stripePlanToPlanId(subscription.metadata?.plan ?? "free");
  const periodEnd = (subscription as unknown as { current_period_end: number })
    .current_period_end;
  const currentPeriodEnd = periodEnd
    ? new Date(periodEnd * 1000).toISOString()
    : null;

  await supabase
    .from("subscriptions")
    .update({
      plan,
      status,
      current_period_end: currentPeriodEnd,
      updated_at: new Date().toISOString(),
    })
    .eq("stripe_subscription_id", subscriptionId);
}

export async function handleSubscriptionDeleted(
  subscription: Stripe.Subscription
): Promise<void> {
  const supabase = createAdminClient();

  await supabase
    .from("subscriptions")
    .update({
      plan: "free",
      status: "canceled",
      stripe_subscription_id: null,
      updated_at: new Date().toISOString(),
    })
    .eq("stripe_subscription_id", subscription.id);
}

export async function handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
  const supabase = createAdminClient();
  // In Stripe v22+, subscription ID lives in invoice.parent.subscription_details.subscription
  const subscriptionRef = invoice.parent?.subscription_details?.subscription;
  const subscriptionId = typeof subscriptionRef === "string"
    ? subscriptionRef
    : subscriptionRef?.id ?? null;

  if (!subscriptionId) return;

  await supabase
    .from("subscriptions")
    .update({
      primers_used_this_period: 0,
      updated_at: new Date().toISOString(),
    })
    .eq("stripe_subscription_id", subscriptionId);
}
