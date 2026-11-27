import Link from "next/link";
import AppShell from "@/components/layout/app-shell";
import { requireUser } from "@/lib/supabase/auth";
import WalletManager from "@/components/wallets/wallet-manager";
import { forceRecalculateRollovers } from "@/lib/transactions/rollover";
import { getMonthlyWalletBalanceMap } from "@/lib/transactions/wallet-balance-server";
import {
  adjustWalletBalance,
  createWallet,
  deleteWallet,
  editWallet,
} from "@/app/(app)/wallets/actions";

import MonthFilter from "@/components/ui/month-filter";
import { getCurrentMonth, getMonthRange, isMonthValue } from "@/lib/utils/date";

export type WalletsPageProps = {
  searchParams?: Promise<{
    month?: string;
  }>;
};

export default async function WalletsPage({ searchParams }: WalletsPageProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;
  const currentMonth = getCurrentMonth();
  const selectedMonth = isMonthValue(params?.month ?? "") ? (params?.month as string) : currentMonth;
  if (selectedMonth === currentMonth) {
    await forceRecalculateRollovers(supabase, user.id);
  }
  const { start, end } = getMonthRange(selectedMonth);

  const { data: wallets, error } = await supabase
    .from("wallets")
    .select("id, name, type, created_at, is_rollover_enabled, admin_fee_amount")
    .eq("user_id", user.id)
    .order("type", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat dompet: ${error.message}`);
  }

  // Get usage to prevent deleting used wallets and to display monthly transaction counts
  const walletIds = wallets.map(w => w.id);
  const allTimeUsageMap = new Map<string, number>();
  const monthlyCountMap = new Map<string, number>();
  let balanceMap = new Map<string, number>();

  if (walletIds.length > 0) {
    walletIds.forEach(id => {
      allTimeUsageMap.set(id, 0);
      monthlyCountMap.set(id, 0);
    });

    const [resolvedBalanceMap, monthlyResult, usageResults] = await Promise.all([
      getMonthlyWalletBalanceMap(supabase, user.id, start, end),
      supabase
        .from("transactions")
        .select("wallet_id, destination_wallet_id")
        .eq("user_id", user.id)
        .gte("transaction_date", start)
        .lt("transaction_date", end),
      Promise.all(
        walletIds.map(async (walletId) => {
          const { count, error: usageError } = await supabase
            .from("transactions")
            .select("id", { head: true, count: "exact" })
            .eq("user_id", user.id)
            .or(`wallet_id.eq.${walletId},destination_wallet_id.eq.${walletId}`);
          if (usageError) {
            throw new Error("Penggunaan dompet belum dapat diperiksa. Coba lagi.");
          }
          return { walletId, count: count ?? 0 };
        }),
      ),
    ]);

    if (monthlyResult.error) {
      throw new Error("Saldo dompet belum dapat dimuat. Coba lagi setelah koneksi tersedia.");
    }

    balanceMap = resolvedBalanceMap;

    for (const usage of usageResults) {
      allTimeUsageMap.set(usage.walletId, usage.count);
    }

    monthlyResult.data?.forEach(tx => {
      if (tx.wallet_id) {
        monthlyCountMap.set(tx.wallet_id, (monthlyCountMap.get(tx.wallet_id) || 0) + 1);
      }
      if (tx.destination_wallet_id) {
        monthlyCountMap.set(tx.destination_wallet_id, (monthlyCountMap.get(tx.destination_wallet_id) || 0) + 1);
      }
    });
  }

  const walletsWithUsage = wallets.map(w => ({
    ...w,
    usageCount: allTimeUsageMap.get(w.id) || 0,
    monthlyCount: monthlyCountMap.get(w.id) || 0,
    balance: balanceMap.get(w.id) || 0
  }));

  return (
    <AppShell
      className="bg-[var(--lk-bg)]"
      activeNav="wallets"
      month={selectedMonth}
      maxWidth="7xl"
      eyebrow="Saldo & Rekening"
      title="Dompet & Rekening"
      description="Kelola daftar rekening, dompet fisik, dan saldo tertahan Anda."
      headerActionsClassName="lg:flex-nowrap"
      headerActions={
        <>
          <MonthFilter selectedMonth={selectedMonth} compact className="min-w-[170px]" />
          <Link href="/transactions/new" className="btn-primary h-10 px-5">
            + Transaksi
          </Link>
        </>
      }
      mobileActions={
        <div className="flex w-full min-w-0 items-center gap-2">
          <MonthFilter selectedMonth={selectedMonth} compact className="flex-1" />
        </div>
      }
    >
      <WalletManager
        wallets={walletsWithUsage}
        isCurrentMonth={selectedMonth === getCurrentMonth()}
        createAction={createWallet}
        editAction={editWallet}
        deleteAction={deleteWallet}
        adjustAction={adjustWalletBalance}
      />
    </AppShell>
  );
}
