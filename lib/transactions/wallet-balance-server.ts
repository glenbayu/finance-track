import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getWalletTransactionDeltas,
  isRolloverBalanceRow,
} from "@/lib/transactions/wallet-balance";

const BATCH_SIZE = 1000;

function isMissingBalanceRpcError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const message = "message" in error ? String((error as { message?: unknown }).message ?? "") : "";
  return (
    code === "PGRST202" ||
    code === "42883" ||
    message.includes("get_wallet_balances")
  );
}

/**
 * Fetches cumulative non-rollover balances per wallet for a user up to an
 * optional exclusive date boundary (`transaction_date < beforeDate`).
 * Uses the PostgreSQL `get_wallet_balances` RPC when available and falls back
 * to paginated queries so balances never truncate at PostgREST's 1,000-row cap.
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

  if (rpcError && !isMissingBalanceRpcError(rpcError)) {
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
