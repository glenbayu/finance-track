import type { SupabaseClient } from "@supabase/supabase-js";

function isMissingAutoRecurringRpc(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = error.message ?? "";
  return (
    code === "PGRST202" ||
    code === "42883" ||
    code === "42P01" ||
    msg.includes("sync_due_auto_recurring") ||
    msg.includes("Could not find the function") ||
    msg.includes("does not exist")
  );
}

/**
 * Triggers idempotent DB catch-up for due auto-recurring schedules so missed cycles
 * are recorded even if the database slept on the free tier.
 */
export async function syncDueAutoRecurring(
  supabase: SupabaseClient,
  today: string,
): Promise<number> {
  const { data, error } = await supabase.rpc("sync_due_auto_recurring", {
    p_today: today,
  });

  if (error) {
    if (isMissingAutoRecurringRpc(error)) return 0;
    console.error("Failed to sync due auto-recurring transactions:", error.message);
    return 0;
  }

  const count = Number(data ?? 0);
  return Number.isFinite(count) ? count : 0;
}
