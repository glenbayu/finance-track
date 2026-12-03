import { SupabaseClient } from "@supabase/supabase-js";

export function isRolloverTransaction(note: string | null | undefined): boolean {
  if (!note) return false;
  return (
    note.includes("(Rollover)") ||
    note === "Sisa uang bulan kemarin (Rollover)" ||
    note === "Defisit uang bulan kemarin (Rollover)"
  );
}

/** Serializes per-user rollover recalculation inside a PostgreSQL transaction to prevent duplicate rows. */
export async function forceRecalculateRollovers(
  supabase: SupabaseClient,
  userId: string,
): Promise<void> {
  const { error } = await supabase.rpc("recalculate_monthly_rollovers", {
    p_user_id: userId,
  });

  if (error) {
    throw new Error(`Gagal menghitung ulang rollover: ${error.message}`);
  }
}
