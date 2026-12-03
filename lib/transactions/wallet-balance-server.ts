import type { SupabaseClient } from "@supabase/supabase-js";
import { getWalletTransactionDeltas } from "@/lib/transactions/wallet-balance";

const BATCH_SIZE = 1000;

function isMissingRpcError(error: unknown, rpcName: string) {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const message = "message" in error ? String((error as { message?: unknown }).message ?? "") : "";
  return code === "PGRST202" || code === "42883" || message.includes(rpcName);
}

/**
 * Fetches month-scoped wallet balances via `get_monthly_wallet_balances` RPC
 * (with paginated fallback) so Dashboard, Wallets, and Adjust Balance stay consistent.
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
