import { Suspense } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";
import { requireUser } from "@/lib/supabase/auth";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";
import WalletManager from "@/components/wallets/wallet-manager";
import ReceivablesPanel, { type ReceivableItem } from "@/components/wallets/receivables-panel";
import { forceRecalculateRollovers, isRolloverTransaction } from "@/lib/transactions/rollover";
import { syncDueAutoRecurring } from "@/lib/recurring/sync-server";
import { getMonthlyWalletBalanceMap } from "@/lib/transactions/wallet-balance-server";
import {
  adjustWalletBalance,
  createWallet,
  deleteWallet,
  editWallet,
} from "@/app/(app)/wallets/actions";
import {
  createReceivable,
  deleteReceivable,
  settleReceivable,
} from "@/app/(app)/wallets/receivable-actions";
import MonthFilter from "@/components/ui/month-filter";
import { getCurrentDate, getCurrentMonth, getMonthRange, isMonthValue } from "@/lib/utils/date";
import { Plus } from "lucide-react";

export type WalletsPageProps = {
  searchParams?: Promise<{
    month?: string;
  }>;
};

export default async function WalletsPage({ searchParams }: WalletsPageProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;
  const currentMonth = getCurrentMonth();
  const today = getCurrentDate();
  const selectedMonth = isMonthValue(params?.month ?? "") ? (params?.month as string) : currentMonth;
  const isViewingCurrentMonth = selectedMonth === currentMonth;
  const { start, end } = getMonthRange(selectedMonth);

  if (isViewingCurrentMonth) {
    await syncDueAutoRecurring(supabase, today);
  }

  const [
    walletsResult,
    initialBalanceMap,
    monthlyResult,
    allTimeUsageResult,
    receivablesResult,
  ] = await Promise.all([
    supabase
      .from("wallets")
      .select("id, name, type, created_at")
      .eq("user_id", user.id)
      .order("type", { ascending: true })
      .order("name", { ascending: true }),
    getMonthlyWalletBalanceMap(supabase, user.id, start, end),
    supabase
      .from("transactions")
      .select("wallet_id, destination_wallet_id, note")
      .eq("user_id", user.id)
      .gte("transaction_date", start)
      .lt("transaction_date", end),
    supabase
      .from("transactions")
      .select("wallet_id, destination_wallet_id")
      .eq("user_id", user.id),
    supabase
      .from("receivables")
      .select("id, receivable_wallet_id, counterparty_name, amount, paid_amount, status, due_date, note, settled_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  if (walletsResult.error) {
    throw new Error(`Gagal memuat dompet: ${walletsResult.error.message}`);
  }
  if (monthlyResult.error || allTimeUsageResult.error) {
    throw new Error("Saldo dompet belum dapat dimuat. Coba lagi setelah koneksi tersedia.");
  }

  const receivablesMigrationRequired = isMissingRelationError(receivablesResult.error);
  const receivables: ReceivableItem[] =
    !receivablesResult.error && receivablesResult.data
      ? receivablesResult.data.map((row) => ({
          id: row.id,
          receivable_wallet_id: row.receivable_wallet_id,
          counterparty_name: row.counterparty_name,
          amount: Number(row.amount),
          paid_amount: Number(row.paid_amount),
          status: row.status === "settled" ? "settled" : "open",
          due_date: row.due_date ?? null,
          note: row.note ?? null,
          settled_at: row.settled_at ?? null,
          created_at: row.created_at,
        }))
      : [];

  const wallets = walletsResult.data ?? [];
  let balanceMap = initialBalanceMap;

  if (isViewingCurrentMonth) {
    const currentMonthStartIso = `${currentMonth}-01T00:00:00+07:00`;
    const hasExistingWalletBeforeThisMonth = wallets.some((w) => w.created_at < currentMonthStartIso);
    const hasRolloverMarker = (monthlyResult.data ?? []).some((tx) => isRolloverTransaction(tx.note));

    if (hasExistingWalletBeforeThisMonth && !hasRolloverMarker) {
      await forceRecalculateRollovers(supabase, user.id);
      balanceMap = await getMonthlyWalletBalanceMap(supabase, user.id, start, end);
    }
  }

  const allTimeUsageMap = new Map<string, number>();
  const monthlyCountMap = new Map<string, number>();

  wallets.forEach((w) => {
    allTimeUsageMap.set(w.id, 0);
    monthlyCountMap.set(w.id, 0);
  });

  (allTimeUsageResult.data ?? []).forEach((tx) => {
    if (tx.wallet_id) {
      allTimeUsageMap.set(tx.wallet_id, (allTimeUsageMap.get(tx.wallet_id) ?? 0) + 1);
    }
    if (tx.destination_wallet_id && tx.destination_wallet_id !== tx.wallet_id) {
      allTimeUsageMap.set(
        tx.destination_wallet_id,
        (allTimeUsageMap.get(tx.destination_wallet_id) ?? 0) + 1,
      );
    }
  });

  (monthlyResult.data ?? []).forEach((tx) => {
    if (tx.wallet_id) {
      monthlyCountMap.set(tx.wallet_id, (monthlyCountMap.get(tx.wallet_id) ?? 0) + 1);
    }
    if (tx.destination_wallet_id) {
      monthlyCountMap.set(
        tx.destination_wallet_id,
        (monthlyCountMap.get(tx.destination_wallet_id) ?? 0) + 1,
      );
    }
  });

  const walletsWithUsage = wallets.map((w) => ({
    ...w,
    usageCount: allTimeUsageMap.get(w.id) ?? 0,
    monthlyCount: monthlyCountMap.get(w.id) ?? 0,
    balance: balanceMap.get(w.id) ?? 0,
  }));

  const receivableWalletTotalBalance = walletsWithUsage
    .filter((w) => w.type === "receivable")
    .reduce((sum, w) => sum + w.balance, 0);

  return (
    <AppShell
      className="bg-[var(--lk-bg)]"
      activeNav="wallets"
      month={selectedMonth}
      maxWidth="6xl"
      eyebrow="Saldo & Rekening"
      heroIcon={<PageHeaderIcon variant="wallets" />}
      title="Dompet dan rekening"
      description="Kelola daftar rekening, dompet fisik, dan saldo tertahan Anda"
      headerActionsClassName="md:flex-nowrap"
      headerActions={
        <>
          <MonthFilter
            selectedMonth={selectedMonth}
            compact
            showCalendarIcon
            className="min-w-[170px]"
            buttonClassName="btn-secondary h-9 w-full min-w-0 justify-between gap-2 rounded-xl px-3 text-[13px] font-medium transition-colors duration-150"
          />
          <Link href="/transactions/new" className="btn-primary h-9 rounded-xl px-4 gap-1.5 shadow-xs text-sm font-medium">
            <Plus size={16} />
            Catat transaksi
          </Link>
        </>
      }
      mobileHeaderRight={
        <Suspense fallback={<div className="h-8 w-[84px] animate-pulse rounded-full" style={{ backgroundColor: "var(--lk-surface-raised)" }} />}>
          <MonthFilter
            selectedMonth={selectedMonth}
            compact
            shortLabel
            buttonClassName="compact-header-control inline-flex h-8 items-center gap-1 rounded-full border border-[var(--lk-border-strong)] bg-[var(--lk-bg)] px-2.5 text-xs font-medium text-[var(--lk-text)] transition-colors hover:bg-[var(--lk-surface-hover)]"
          />
        </Suspense>
      }
    >
      <WalletManager
        wallets={walletsWithUsage}
        isCurrentMonth={isViewingCurrentMonth}
        createAction={createWallet}
        editAction={editWallet}
        deleteAction={deleteWallet}
        adjustAction={adjustWalletBalance}
      />

      <ReceivablesPanel
        receivables={receivables}
        wallets={walletsWithUsage.map((w) => ({
          id: w.id,
          name: w.name,
          type: w.type,
          balance: w.balance,
        }))}
        receivableWalletTotalBalance={receivableWalletTotalBalance}
        today={today}
        migrationRequired={receivablesMigrationRequired}
        createAction={createReceivable}
        settleAction={settleReceivable}
        deleteAction={deleteReceivable}
      />
    </AppShell>
  );
}
