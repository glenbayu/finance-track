import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getWalletTransactionDeltas,
  isRolloverBalanceRow,
} from "@/lib/transactions/wallet-balance";

const BATCH_SIZE = 1000;

function isMissingRpcError(error: unknown, rpcName: string) {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const message = "message" in error ? String((error as { message?: unknown }).message ?? "") : "";
  return code === "PGRST202" || code === "42883" || message.includes(rpcName);
}

/**
 * Fetches month-scoped wallet balances (`startDate <= transaction_date < endDate`,
 * including rollover rows within that month) so Dashboard, Wallets, and Adjust Balance
 * always show identical numbers. Uses the `get_monthly_wallet_balances` RPC when
 * available and falls back to paginated queries.
 */
export async function getMonthlyWalletBalanceMap(
  supabase: SupabaseClient,
  userId: string,
  startDate: string,
  endDate: string,
): Promise<Map<string, number>> {
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "get_monthly_wallet_balances",
    {
      p_user_id: userId,
      p_start_date: startDate,
      p_end_date: endDate,
    },
  );

  if (!rpcError && Array.isArray(rpcData)) {
    const balanceMap = new Map<string, number>();
    for (const row of rpcData as Array<{ wallet_id: string; balance: number | string }>) {
      if (!row?.wallet_id) continue;
      const numeric = Number(row.balance ?? 0);
      if (!Number.isFinite(numeric)) {
        throw new Error("Saldo dompet tidak valid.");
      }
      balanceMap.set(row.wallet_id, numeric);
    }
    return balanceMap;
  }

  if (rpcError && !isMissingRpcError(rpcError, "get_monthly_wallet_balances")) {
    throw new Error(`Saldo dompet belum dapat dimuat: ${rpcError.message}`);
  }

  const balanceMap = new Map<string, number>();
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("transactions")
      .select("type, amount, wallet_id, destination_wallet_id")
      .eq("user_id", userId)
      .gte("transaction_date", startDate)
      .lt("transaction_date", endDate)
      .order("transaction_date", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + BATCH_SIZE - 1);

    if (error) {
      throw new Error("Saldo dompet belum dapat dimuat. Coba lagi setelah koneksi tersedia.");
    }

    const batch = data ?? [];
    for (const tx of batch) {
      for (const change of getWalletTransactionDeltas(tx)) {
        balanceMap.set(
          change.walletId,
          (balanceMap.get(change.walletId) ?? 0) + change.delta,
        );
      }
    }

    if (batch.length < BATCH_SIZE) {
      break;
    }
    offset += BATCH_SIZE;
  }

  return balanceMap;
}

/**
 * Fetches cumulative non-rollover balances per wallet up to an exclusive date.
 */
export async function getCumulativeWalletBalanceMap(
  supabase: SupabaseClient,
  userId: string,
  beforeDate?: string | null,
): Promise<Map<string, number>> {
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "get_wallet_balances",
    {
      p_user_id: userId,
      p_before_date: beforeDate ?? null,
    },
  );

  if (!rpcError && Array.isArray(rpcData)) {
    const balanceMap = new Map<string, number>();
    for (const row of rpcData as Array<{ wallet_id: string; balance: number | string }>) {
      if (!row?.wallet_id) continue;
      const numeric = Number(row.balance ?? 0);
      if (!Number.isFinite(numeric)) {
        throw new Error("Saldo dompet tidak valid.");
      }
      balanceMap.set(row.wallet_id, numeric);
    }
    return balanceMap;
  }

  if (rpcError && !isMissingRpcError(rpcError, "get_wallet_balances")) {
    throw new Error(`Saldo dompet belum dapat dimuat: ${rpcError.message}`);
  }

  const balanceMap = new Map<string, number>();
  let offset = 0;

  while (true) {
    let query = supabase
      .from("transactions")
      .select("type, amount, wallet_id, destination_wallet_id, note")
      .eq("user_id", userId)
      .order("transaction_date", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + BATCH_SIZE - 1);

    if (beforeDate) {
      query = query.lt("transaction_date", beforeDate);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error("Saldo dompet belum dapat dimuat. Coba lagi setelah koneksi tersedia.");
    }

    const batch = data ?? [];
    for (const tx of batch) {
      if (isRolloverBalanceRow(tx)) continue;
      for (const change of getWalletTransactionDeltas(tx)) {
        balanceMap.set(
          change.walletId,
          (balanceMap.get(change.walletId) ?? 0) + change.delta,
        );
      }
    }

    if (batch.length < BATCH_SIZE) {
      break;
    }
    offset += BATCH_SIZE;
  }

  return balanceMap;
}
