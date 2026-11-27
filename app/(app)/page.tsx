import Link from "next/link";
import MonthlyExpenseTrend from "@/components/dashboard/monthly-expense-trend";
import QuickAddTransaction from "@/components/quick-add/quick-add-transaction";
import TopSpendingInsight from "@/components/dashboard/top-spending-insight";
import ExpenseChart from "@/components/dashboard/expense-chart";
import MonthlyHistory from "@/components/dashboard/monthly-history";
import BudgetProgressWidget from "@/components/dashboard/budget-progress-widget";
import DueRecurringStrip, { type DueRecurringItem } from "@/components/dashboard/due-recurring-strip";
import DashboardShortcuts from "@/components/dashboard/dashboard-shortcuts";
import { buildDashboardBudgetSummary } from "@/lib/budgets/summary";
import { addDaysYmd } from "@/lib/recurring/schedule";
import { applyRecurringNow, skipRecurringCycle } from "@/app/(app)/recurring/actions";
import LogoutButton from "@/components/auth/logout-button";
import AppShell from "@/components/layout/app-shell";
import InteractiveDotPanel from "@/components/ui/interactive-dot-panel";
import { MaskedAmountProvider } from "@/components/ui/masked-amount";
import MaskedCurrencyAmount from "@/components/ui/masked-currency-amount";
import CurrencyAmount from "@/components/ui/currency-amount";
import MonthFilter from "@/components/ui/month-filter";
import { Suspense } from "react";
import { createTransactionFromTemplate, undoQuickAddTransaction } from "@/lib/transactions/quick-add-actions";
import { getCurrentDate, getCurrentHourInTimeZone, getCurrentMonth, getMonthRange, getPreviousMonth, getRecentMonths, isMonthValue } from "@/lib/utils/date";
import { formatDate as formatDateLabel, formatMonthLabel } from "@/lib/utils/format";
import { mapQuickAddTemplateRow, byTemplateSort } from "@/lib/transactions/quick-add";
import { requireUser } from "@/lib/supabase/auth";
import {
  ArrowRightLeft,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  LayoutDashboard,
  Settings,
  Wallet,
} from "lucide-react";
import { forceRecalculateRollovers, isRolloverTransaction } from "@/lib/transactions/rollover";
import { getMonthlyWalletBalanceMap } from "@/lib/transactions/wallet-balance-server";
import SwipeableRow from "@/components/ui/swipeable-row";
import EditTransactionButton from "@/components/transactions/edit-transaction-button";
import DeleteTransactionButton from "@/components/transactions/delete-transaction-button";
import { deleteTransaction } from "@/app/(app)/transactions/actions";
import { getCategoryVisuals } from "@/lib/utils/icons";

type HomeProps = {
  searchParams?: Promise<{
    month?: string;
  }>;
};

export default async function Home({ searchParams }: HomeProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;
  const currentMonth = getCurrentMonth();
  const selectedMonth = isMonthValue(params?.month ?? "")
    ? (params?.month as string)
    : currentMonth;
  const today = getCurrentDate();
  const dueWindowEnd = addDaysYmd(today, 3);

  const { start, end } = getMonthRange(selectedMonth);
  const previousMonth = getPreviousMonth(selectedMonth);
  const { start: previousStart, end: previousEnd } = getMonthRange(previousMonth);
  // Anchor Riwayat Bulanan to the latest of currentMonth or selectedMonth so clicking earlier months never hides the current month
  const historyAnchorMonth = selectedMonth > currentMonth ? selectedMonth : currentMonth;
  const recentAnchorStart = getRecentMonths(8, historyAnchorMonth)[0] ?? historyAnchorMonth;
  const historyStart = selectedMonth < recentAnchorStart ? selectedMonth : recentAnchorStart;
  const { start: historyStartDate } = getMonthRange(historyStart);
  const { end: historyEndDate } = getMonthRange(historyAnchorMonth);

  const [
    templatesResult,
    recentTxResult,
    allTransactionsResult,
    walletsResult,
    previousExpensesResult,
    historyResult,
    budgetsResult,
    dueRecurringResult,
    initialWalletBalanceMap,
  ] = await Promise.all([
    supabase
      .from("quick_add_templates")
      .select(`
        id,
        user_id,
        name,
        type,
        category_id,
        amount,
        note,
        icon,
        color,
        is_active,
        sort_order,
        created_at,
        categories (
          name
        )
      `)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("transactions")
      .select(`
        id,
        type,
        amount,
        note,
        transaction_date,
        created_at,
        wallet_id,
        destination_wallet_id,
        categories (
          id,
          name
        )
      `)
      .eq("user_id", user.id)
      .gte("transaction_date", start)
      .lt("transaction_date", end)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("transactions")
      .select(`
        id,
        type,
        amount,
        note,
        transaction_date,
        category_id,
        wallet_id,
        destination_wallet_id,
        categories (
          id,
          name
        )
      `)
      .eq("user_id", user.id)
      .gte("transaction_date", start)
      .lt("transaction_date", end),
    supabase
      .from("wallets")
      .select("id, name, type, is_rollover_enabled")
      .eq("user_id", user.id)
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select(`
        id,
        amount,
        transaction_date,
        categories (
          id,
          name
        )
      `)
      .eq("user_id", user.id)
      .eq("type", "expense")
      .gte("transaction_date", previousStart)
      .lt("transaction_date", previousEnd),
    supabase
      .from("transactions")
      .select("id, type, amount, transaction_date, note")
      .eq("user_id", user.id)
      .gte("transaction_date", historyStartDate)
      .lt("transaction_date", historyEndDate),
    supabase
      .from("budgets")
      .select(`
        id,
        category_id,
        amount,
        categories (
          id,
          name
        )
      `)
      .eq("user_id", user.id)
      .eq("month", selectedMonth),
    supabase
      .from("recurring_transactions")
      .select(`
        id,
        name,
        type,
        amount,
        next_due_date,
        categories (
          name
        ),
        wallets (
          name
        )
      `)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .lte("next_due_date", dueWindowEnd)
      .order("next_due_date", { ascending: true })
      .limit(5),
    getMonthlyWalletBalanceMap(supabase, user.id, start, end),
  ]);

  const { data: quickAddTemplates, error: templatesError } = templatesResult;
  let { data: transactions } = recentTxResult;
  const { error } = recentTxResult;
  let { data: allTransactions } = allTransactionsResult;
  const { error: totalsError } = allTransactionsResult;
  const { data: wallets, error: walletsError } = walletsResult;
  const { data: previousExpenses, error: previousError } = previousExpensesResult;
  const { data: historyTransactions, error: historyError } = historyResult;
  const { data: monthlyBudgets } = budgetsResult;
  // Gracefully degrade pre-migration if recurring_transactions table doesn't exist yet
  const dueRecurringItems: DueRecurringItem[] =
    !dueRecurringResult.error && dueRecurringResult.data
      ? dueRecurringResult.data.map((row) => {
          const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
          const wal = Array.isArray(row.wallets) ? row.wallets[0] : row.wallets;
          return {
            id: row.id,
            name: row.name,
            type: row.type === "income" ? "income" : "expense",
            amount: Number(row.amount),
            categoryName: cat?.name ?? null,
            walletName: wal?.name ?? "Dompet",
            next_due_date: row.next_due_date,
          };
        })
      : [];
  let walletBalanceMap = initialWalletBalanceMap;

  if (templatesError || error || totalsError || walletsError || previousError || historyError) {
    throw new Error("Ringkasan belum dapat dimuat. Coba lagi; saldo tidak ditampilkan sampai data lengkap.");
  }

  // Only run rollover RPC on current month if a rollover-enabled wallet has not been synced yet
  if (selectedMonth === currentMonth) {
    const hasRolloverWallet = (wallets ?? []).some((w) => w.is_rollover_enabled);
    const hasRolloverOrAdminMarker =
      (allTransactions ?? []).some((tx) => isRolloverTransaction(tx.note)) ||
      (historyTransactions ?? []).some(
        (tx) =>
          tx.transaction_date?.startsWith(previousMonth) &&
          tx.note === "Biaya Admin Rekening",
      );

    if (hasRolloverWallet && !hasRolloverOrAdminMarker) {
      await forceRecalculateRollovers(supabase, user.id);
      const [refreshedBalanceMap, refreshedAllTx, refreshedRecentTx] = await Promise.all([
        getMonthlyWalletBalanceMap(supabase, user.id, start, end),
        supabase
          .from("transactions")
          .select(`
            id,
            type,
            amount,
            note,
            transaction_date,
            category_id,
            wallet_id,
            destination_wallet_id,
            categories (
              id,
              name
            )
          `)
          .eq("user_id", user.id)
          .gte("transaction_date", start)
          .lt("transaction_date", end),
        supabase
          .from("transactions")
          .select(`
            id,
            type,
            amount,
            note,
            transaction_date,
            created_at,
            wallet_id,
            destination_wallet_id,
            categories (
              id,
              name
            )
          `)
          .eq("user_id", user.id)
          .gte("transaction_date", start)
          .lt("transaction_date", end)
          .order("transaction_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      walletBalanceMap = refreshedBalanceMap;
      if (!refreshedAllTx.error && refreshedAllTx.data) allTransactions = refreshedAllTx.data;
      if (!refreshedRecentTx.error && refreshedRecentTx.data) transactions = refreshedRecentTx.data;
    }
  }

  const walletsNameMap = new Map((wallets ?? []).map((w) => [w.id, w.name]));

  const activeTemplates = ((quickAddTemplates ?? []) as Record<string, unknown>[])
    .map(mapQuickAddTemplateRow)
    .sort(byTemplateSort);

  type ExpenseGroup = {
    categoryId: string | null;
    amount: number;
    count: number;
    transactions: {
      id: string;
      amount: number;
      note: string | null;
      transaction_date: string | null;
    }[];
  };

  const expenseMap = new Map<string, ExpenseGroup>();
  const spentByCategoryId = new Map<string, number>();

  allTransactions
    ?.filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .forEach((item) => {
      const category = Array.isArray(item.categories)
        ? item.categories[0]
        : item.categories;

      const categoryName = category?.name ?? "Tanpa kategori";
      const categoryId = category?.id ?? item.category_id ?? null;
      if (categoryId) {
        spentByCategoryId.set(
          categoryId,
          (spentByCategoryId.get(categoryId) ?? 0) + Number(item.amount),
        );
      }
      const current: ExpenseGroup = expenseMap.get(categoryName) ?? {
        categoryId,
        amount: 0,
        count: 0,
        transactions: [],
      };

      current.amount += Number(item.amount);
      current.count += 1;
      current.transactions.push({
        id: item.id,
        amount: Number(item.amount),
        note: item.note,
        transaction_date: item.transaction_date,
      });
      expenseMap.set(categoryName, current);
    });

  const budgetSummary = buildDashboardBudgetSummary(
    (monthlyBudgets ?? []).map((row) => {
      const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
      return {
        id: row.id,
        category_id: row.category_id,
        amount: Number(row.amount),
        categoryName: cat?.name ?? "Kategori",
      };
    }),
    spentByCategoryId,
  );

  const expenseChartData = Array.from(expenseMap.entries())
    .map(([name, value]) => ({
      name,
      value: value.amount,
    }))
    .sort((a, b) => b.value - a.value);

  const totalIncome = allTransactions
    ?.filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0) ?? 0;
  const totalExpense = allTransactions
    ?.filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .reduce((sum, item) => sum + Number(item.amount), 0) ?? 0;
  const balance = totalIncome - totalExpense;

  const walletBalances = (wallets ?? []).reduce(
    (acc, wallet) => {
      const amount = walletBalanceMap.get(wallet.id) ?? 0;
      if (wallet.type === "cash") acc.cash += amount;
      else if (wallet.type === "receivable") acc.receivable += amount;
      else acc.bank += amount;
      return acc;
    },
    { cash: 0, bank: 0, receivable: 0 },
  );
  const totalWalletBalance =
    walletBalances.cash + walletBalances.bank + walletBalances.receivable;

  const previousExpenseMap = new Map<string, number>();
  previousExpenses?.forEach((item) => {
    const category = Array.isArray(item.categories)
      ? item.categories[0]
      : item.categories;
    const categoryName = category?.name ?? "Tanpa kategori";
    previousExpenseMap.set(
      categoryName,
      (previousExpenseMap.get(categoryName) ?? 0) + Number(item.amount),
    );
  });

  const monthlyMap = new Map<
    string,
    { month: string; income: number; expense: number; balance: number }
  >();

  historyTransactions?.forEach((item) => {
    if (!item.transaction_date) return;

    // Rollover expense tidak dihitung di history (agar insight pengeluaran murni)
    if (item.type === "expense" && isRolloverTransaction(item.note)) return;

    const monthKey = item.transaction_date.slice(0, 7);

    const current = monthlyMap.get(monthKey) ?? {
      month: monthKey,
      income: 0,
      expense: 0,
      balance: 0,
    };

    if (item.type === "income") {
      current.income += Number(item.amount);
    } else if (item.type === "expense") {
      current.expense += Number(item.amount);
    }

    current.balance = current.income - current.expense;

    monthlyMap.set(monthKey, current);
  });

  const monthlyHistoryData = Array.from(monthlyMap.values())
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 6);

  const monthlyExpenseTrendData = Array.from(monthlyMap.values())
    .map((item) => ({
      month: item.month,
      expense: item.expense,
    }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-8);

  const topSpendingData =
    Array.from(expenseMap.entries())
      .map(([category_name, value]) => ({
        previous_amount: previousExpenseMap.get(category_name) ?? 0,
        change_pct:
          (previousExpenseMap.get(category_name) ?? 0) > 0
            ? ((value.amount - (previousExpenseMap.get(category_name) ?? 0)) /
              (previousExpenseMap.get(category_name) ?? 0)) *
              100
            : null,
        category_name,
        amount: value.amount,
        transaction_count: value.count,
        transactions: [...value.transactions].sort((a, b) => {
          const amountDiff = b.amount - a.amount;
          if (amountDiff !== 0) return amountDiff;
          return (b.transaction_date ?? "").localeCompare(a.transaction_date ?? "");
        }),
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5) ?? [];

  const hour = getCurrentHourInTimeZone();
  let greeting = "Selamat Malam";
  if (hour < 11) greeting = "Selamat Pagi";
  else if (hour < 15) greeting = "Selamat Siang";
  else if (hour < 19) greeting = "Selamat Sore";

  const fullName = user.user_metadata?.full_name || user.user_metadata?.name;
  const firstName = fullName ? fullName.split(" ")[0] : user.email?.split("@")[0] || "Teman";

  const getRecentTxLabel = (tx: NonNullable<typeof transactions>[number]) => {
    const category = Array.isArray(tx.categories) ? tx.categories[0] : tx.categories;
    if (tx.type === "transfer") {
      return `${walletsNameMap.get(tx.wallet_id || "") || "Dompet"} ➔ ${walletsNameMap.get(tx.destination_wallet_id || "") || "Tujuan"}`;
    }
    if (tx.type === "adjustment") {
      return `${walletsNameMap.get(tx.wallet_id || "") || "Dompet"} (Koreksi)`;
    }
    return category?.name ?? "Tanpa kategori";
  };

  return (
    <AppShell
      className="journal-dashboard"
      activeNav="dashboard"
      month={selectedMonth}
      eyebrow="Ringkasan Bulanan"
      heroIcon={<BookOpen size={19} strokeWidth={2.2} />}
      title={`${greeting}, ${firstName}`}
      description="Pantau arus kas dan pola pengeluaran bulananmu di sini."
      headerActionsClassName="md:flex-nowrap"
      headerActions={
        <>
          <Suspense fallback={<div className="h-10 w-[170px] animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />}>
            <MonthFilter selectedMonth={selectedMonth} compact className="min-w-[165px]" />
          </Suspense>
          <Link
            href="/transactions/new"
            className="btn-primary h-10 px-5"
            title="Tambah Transaksi (Pintasan keyboard: N)"
          >
            + Transaksi
          </Link>
        </>
      }
      mobileActions={
        <div className="flex w-full min-w-0 items-center gap-2">
          <Suspense fallback={<div className="h-10 w-full animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />}>
            <MonthFilter selectedMonth={selectedMonth} compact className="flex-1" />
          </Suspense>
          <LogoutButton
            iconOnly
            className="btn-secondary h-10 w-10 shrink-0 justify-center px-0"
          />
        </div>
      }
    >
      <DashboardShortcuts />

      {(!wallets || wallets.length === 0) && (
        <div className="mb-6 rounded-lg p-5" style={{ backgroundColor: "var(--lk-primary-dim)", border: "1px solid var(--lk-primary)" }}>
          <h2 className="text-base font-bold" style={{ color: "var(--lk-primary-light)" }}>Selamat Datang di Finance Journal!</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--lk-text-muted)" }}>
            Kelihatannya kamu belum punya dompet (wallet) untuk mulai mencatat. Yuk, buat dompet pertamamu sekarang!
          </p>
          <Link href="/wallets" className="btn-primary mt-4 inline-flex">
            + Buat Dompet Pertama
          </Link>
        </div>
      )}

      <MaskedAmountProvider>
        <DueRecurringStrip
          items={dueRecurringItems}
          today={today}
          applyAction={applyRecurringNow}
          skipAction={skipRecurringCycle}
        />

        {/* Mobile & Tablet Layout (< lg) */}
        <div className="lg:hidden space-y-5">
          <section className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0 [&>*]:w-full">
            <InteractiveDotPanel className="stat-card self-stretch flex flex-col justify-between bg-gradient-to-br from-emerald-500/[0.06] via-[var(--lk-surface)] to-[var(--lk-surface)] dark:from-emerald-500/[0.10] border-emerald-500/20 dark:border-emerald-500/25">
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: "var(--lk-text-muted)" }}>Total Saldo Dompet</p>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        totalWalletBalance >= 0
                          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                          : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {totalWalletBalance >= 0 ? "Sehat" : "Defisit"}
                    </span>
                  </div>
                  <Link
                    href={`/wallets?month=${selectedMonth}`}
                    style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:opacity-85 transition-opacity"
                    aria-label="Atur Dompet"
                    title="Atur Dompet"
                  >
                    <Wallet size={15} />
                  </Link>
                </div>
                <MaskedCurrencyAmount
                  amountIDR={totalWalletBalance}
                  valueClassName="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                  showLabel="Tampilkan saldo"
                  hideLabel="Sembunyikan saldo"
                />
              </div>

              <div>
                <div className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-2 pt-3.5" style={{ borderTop: "1px solid var(--lk-border)" }}>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] sm:text-xs truncate" style={{ color: "var(--lk-text-muted)" }}>Cash</span>
                    <span className="text-xs sm:text-[13px] font-semibold tabular-nums whitespace-nowrap" style={{ color: walletBalances.cash < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
                      <MaskedCurrencyAmount amountIDR={walletBalances.cash} showToggle={false} />
                    </span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] sm:text-xs truncate" style={{ color: "var(--lk-text-muted)" }}>Bank/E-Wallet</span>
                    <span className="text-xs sm:text-[13px] font-semibold tabular-nums whitespace-nowrap" style={{ color: walletBalances.bank < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
                      <MaskedCurrencyAmount amountIDR={walletBalances.bank} showToggle={false} />
                    </span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] sm:text-xs truncate" style={{ color: "var(--lk-text-muted)" }}>Tertahan</span>
                    <span className="text-xs sm:text-[13px] font-semibold tabular-nums whitespace-nowrap" style={{ color: walletBalances.receivable < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
                      <MaskedCurrencyAmount amountIDR={walletBalances.receivable} showToggle={false} />
                    </span>
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <Link
                    href="/transactions/new"
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--lk-surface-hover)]"
                    style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)", color: "var(--lk-text)" }}
                  >
                    <ArrowRightLeft size={13} />
                    Transfer
                  </Link>
                  <Link
                    href={`/wallets?month=${selectedMonth}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--lk-surface-hover)]"
                    style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)", color: "var(--lk-text)" }}
                  >
                    <Settings size={13} />
                    Kelola Dompet
                  </Link>
                </div>
              </div>
            </InteractiveDotPanel>

            <InteractiveDotPanel className="stat-card self-stretch flex flex-col justify-between">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium" style={{ color: "var(--lk-text-muted)" }}>Pemasukan</p>
                  <span className="rounded-md p-2" style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}>
                    <ArrowUpRight size={15} />
                  </span>
                </div>
                <MaskedCurrencyAmount
                  amountIDR={totalIncome}
                  valueClassName="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                  showToggle={false}
                />
              </div>
              <div className="mt-4 flex items-center justify-between gap-2 pt-3.5" style={{ borderTop: "1px solid var(--lk-border)" }}>
                <span className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  {totalIncome >= totalExpense ? "Surplus Bulan Ini" : "Defisit Bulan Ini"}
                </span>
                <span className="text-sm font-semibold tabular-nums" style={{ color: totalIncome >= totalExpense ? "var(--lk-income)" : "var(--lk-expense)" }}>
                  <MaskedCurrencyAmount amountIDR={balance} showToggle={false} />
                </span>
              </div>
            </InteractiveDotPanel>
          </section>

          {/* Quick Add — after stats, before charts */}
          <div className="lg:hidden">
            <QuickAddTransaction
              templates={activeTemplates}
              today={today}
              createFromTemplateAction={createTransactionFromTemplate}
              undoFromTemplateAction={undoQuickAddTransaction}
            />
          </div>

          <section className="grid gap-5 md:grid-cols-2 [&>*]:min-w-0 [&>*]:w-full">
            <div className="min-w-0 w-full">
              <ExpenseChart data={expenseChartData} />
            </div>

            <div className="min-w-0 w-full">
              <TopSpendingInsight data={topSpendingData} totalExpense={totalExpense} />
            </div>

            <div className="min-w-0 w-full md:col-span-2">
              <BudgetProgressWidget
                summary={budgetSummary}
                selectedMonth={selectedMonth}
                monthLabel={formatMonthLabel(selectedMonth)}
              />
            </div>

            <div className="min-w-0 w-full md:col-span-2">
              <MonthlyExpenseTrend data={monthlyExpenseTrendData} />
            </div>
          </section>
        </div>

        {/* Desktop Bento Grid Layout (>= lg) */}
        <div className="hidden lg:grid lg:grid-cols-4 gap-4 mt-0 items-start">
          {/* Main Content Column (Left - col-span-3) */}
          <div className="lg:col-span-3 flex flex-col gap-4">
            {/* Top Row: Hero Balance and Income */}
            <div className="grid grid-cols-3 gap-4">
              {/* Tile 1: Main Balance Hero Card */}
              <div className="bento-card col-span-2 flex flex-col justify-between bg-gradient-to-br from-emerald-500/[0.06] via-[var(--lk-surface)] to-[var(--lk-surface)] dark:from-emerald-500/[0.11] border-emerald-500/20 dark:border-emerald-500/25">
                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <p className="text-sm font-semibold" style={{ color: "var(--lk-text-muted)" }}>Total Saldo Dompet</p>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          totalWalletBalance >= 0
                            ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                            : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                        }`}
                      >
                        {totalWalletBalance >= 0 ? "Saldo Positif" : "Perlu Perhatian"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href="/transactions/new"
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--lk-surface-hover)]"
                        style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)" }}
                      >
                        <ArrowRightLeft size={13} />
                        Transfer
                      </Link>
                      <Link
                        href={`/wallets?month=${selectedMonth}`}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--lk-surface-hover)]"
                        style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)" }}
                        title="Atur Dompet & Koreksi Saldo"
                      >
                        <Wallet size={13} />
                        Dompet
                      </Link>
                    </div>
                  </div>
                  <MaskedCurrencyAmount
                    amountIDR={totalWalletBalance}
                    valueClassName="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                    showLabel="Tampilkan saldo"
                    hideLabel="Sembunyikan saldo"
                  />
                </div>

                <div className="mt-7 grid grid-cols-3 gap-4 pt-4 border-t" style={{ borderColor: "var(--lk-border)" }}>
                  <div className="flex flex-col">
                    <span className="text-xs mb-1" style={{ color: "var(--lk-text-muted)" }}>Cash on Hand</span>
                    <span className="text-sm font-semibold tabular-nums" style={{ color: walletBalances.cash < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
                      <MaskedCurrencyAmount amountIDR={walletBalances.cash} showToggle={false} />
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs mb-1" style={{ color: "var(--lk-text-muted)" }}>M-Bank/E-Wallet</span>
                    <span className="text-sm font-semibold tabular-nums" style={{ color: walletBalances.bank < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
                      <MaskedCurrencyAmount amountIDR={walletBalances.bank} showToggle={false} />
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xs mb-1" style={{ color: "var(--lk-text-muted)" }}>Saldo Tertahan</span>
                    <span className="text-sm font-semibold tabular-nums" style={{ color: walletBalances.receivable < 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
                      <MaskedCurrencyAmount amountIDR={walletBalances.receivable} showToggle={false} />
                    </span>
                  </div>
                </div>
              </div>

              {/* Tile 2: Pemasukan */}
              <div className="bento-card col-span-1 flex flex-col justify-between">
                <div>
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-sm font-semibold" style={{ color: "var(--lk-text-muted)" }}>Pemasukan</p>
                    <span className="rounded-lg p-2" style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}>
                      <ArrowUpRight size={16} />
                    </span>
                  </div>
                  <MaskedCurrencyAmount
                    amountIDR={totalIncome}
                    valueClassName="text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
                    showToggle={false}
                  />
                </div>

                <div className="mt-7 pt-4 border-t" style={{ borderColor: "var(--lk-border)" }}>
                  <span className="text-xs" style={{ color: "var(--lk-text-muted)" }}>Arus Kas Bulan Ini</span>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold" style={{ color: totalIncome >= totalExpense ? "var(--lk-income)" : "var(--lk-expense)" }}>
                      {totalIncome >= totalExpense ? "Surplus" : "Defisit"}
                    </p>
                    <span className="text-sm font-bold tabular-nums" style={{ color: totalIncome >= totalExpense ? "var(--lk-income)" : "var(--lk-expense)" }}>
                      <MaskedCurrencyAmount amountIDR={balance} showToggle={false} />
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Middle Row: Pie Chart (50%) & Top Categories (50%) */}
            <div className="grid grid-cols-2 gap-4 items-stretch">
              <div className="bento-card !p-0 h-full">
                <ExpenseChart data={expenseChartData} />
              </div>
              <div className="bento-card !p-0 h-full">
                <TopSpendingInsight data={topSpendingData} totalExpense={totalExpense} />
              </div>
            </div>

            {/* Row 3: Budget Progress (50%) & Recent Transactions (50%) */}
            <div className="grid grid-cols-2 gap-4 items-stretch">
              <div className="bento-card !p-0 h-full">
                <BudgetProgressWidget
                  summary={budgetSummary}
                  selectedMonth={selectedMonth}
                  monthLabel={formatMonthLabel(selectedMonth)}
                />
              </div>

              <div className="bento-card h-full flex flex-col justify-between">
                <div>
                  <div className="mb-3.5 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold" style={{ color: "var(--lk-text)" }}>
                        5 Transaksi Terbaru
                      </h2>
                      <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                        Aktivitas terakhir di {formatMonthLabel(selectedMonth)}.
                      </p>
                    </div>
                    <Link
                      href={`/transactions?month=${selectedMonth}`}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold hover:underline underline-offset-4"
                      style={{ color: "var(--lk-primary-light)" }}
                    >
                      Lihat semua
                      <ChevronRight size={14} />
                    </Link>
                  </div>

                  {!transactions || transactions.length === 0 ? (
                    <p className="py-6 text-sm text-center" style={{ color: "var(--lk-text-muted)" }}>
                      Belum ada transaksi di bulan {formatMonthLabel(selectedMonth)}.
                    </p>
                  ) : (
                    <div className="divide-y" style={{ borderColor: "var(--lk-border)" }}>
                      {transactions.map((transaction) => {
                        const category = Array.isArray(transaction.categories)
                          ? transaction.categories[0]
                          : transaction.categories;
                        const visuals = getCategoryVisuals(category?.name || "", transaction.type);
                        const walletLabel = transaction.wallet_id ? walletsNameMap.get(transaction.wallet_id) : null;

                        return (
                          <Link
                            key={transaction.id}
                            href={`/transactions/${transaction.id}/edit`}
                            className="flex items-center justify-between gap-2.5 py-2.5 px-2 -mx-2 rounded-xl transition-colors hover:bg-[var(--lk-surface-hover)]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${visuals.bg}`}>
                                {visuals.icon}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                                    {getRecentTxLabel(transaction)}
                                  </p>
                                  {walletLabel && transaction.type !== "transfer" ? (
                                    <span className="inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold" style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}>
                                      {walletLabel}
                                    </span>
                                  ) : null}
                                </div>
                                <p className="truncate text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
                                  {transaction.note || "Tanpa catatan"} &bull; {formatDateLabel(transaction.transaction_date)}
                                </p>
                              </div>
                            </div>

                            <p
                              className={`text-xs font-semibold tabular-nums shrink-0 ${
                                transaction.type === "income"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : transaction.type === "expense"
                                    ? "text-rose-600 dark:text-rose-400"
                                    : transaction.type === "transfer"
                                      ? "text-blue-600 dark:text-blue-400"
                                      : "text-slate-900 dark:text-slate-100"
                              }`}
                            >
                              {transaction.type === "income"
                                ? "+"
                                : transaction.type === "expense"
                                  ? "-"
                                  : transaction.type === "adjustment"
                                    ? Number(transaction.amount) < 0
                                      ? "-"
                                      : "+"
                                    : ""}
                              <CurrencyAmount amountIDR={Number(transaction.amount)} absolute />
                            </p>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Row: Expense Trend - full width */}
            <div className="bento-card">
              <MonthlyExpenseTrend data={monthlyExpenseTrendData} />
            </div>
          </div>

          {/* Sidebar Column (Right - col-span-1) */}
          <div className="lg:col-span-1 flex flex-col gap-4">
            <div className="bento-card !p-0">
              <QuickAddTransaction
                templates={activeTemplates}
                today={today}
                sidebar
                createFromTemplateAction={createTransactionFromTemplate}
                undoFromTemplateAction={undoQuickAddTransaction}
              />
            </div>
            <div className="bento-card !p-0">
              <MonthlyHistory data={monthlyHistoryData} selectedMonth={selectedMonth} />
            </div>
          </div>
        </div>

        {/* Mobile & Tablet Recent Transactions */}
        <InteractiveDotPanel className="section-card min-w-0 w-full mt-5 lg:hidden">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold" style={{ color: "var(--lk-text)" }}>5 Transaksi Terbaru</h2>
            <Link
              href={`/transactions?month=${selectedMonth}`}
              className="text-sm font-semibold underline underline-offset-4"
              style={{ color: "var(--lk-primary-light)" }}
            >
              Lihat semua
            </Link>
          </div>

          {!transactions || transactions.length === 0 ? (
            <div className="rounded-2xl p-6 text-center border border-slate-200/50 bg-slate-50/50 dark:border-white/5 dark:bg-white/5">
              <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                <LayoutDashboard size={22} />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">Belum ada transaksi</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Catat pengeluaran atau pemasukan pertamamu di bulan {formatMonthLabel(selectedMonth)}.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/transactions/new" className="btn-primary py-2 px-4 text-xs font-bold">
                  + Tambah Transaksi
                </Link>
                <Link href={`/transactions?month=${selectedMonth}`} className="btn-secondary py-2 px-4 text-xs font-semibold">
                  Lihat daftar
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {transactions.map((transaction) => {
                const category = Array.isArray(transaction.categories)
                  ? transaction.categories[0]
                  : transaction.categories;
                const visuals = getCategoryVisuals(category?.name || "", transaction.type);
                const walletLabel = transaction.wallet_id ? walletsNameMap.get(transaction.wallet_id) : null;

                return (
                  <SwipeableRow
                    key={transaction.id}
                    showRevealButton
                    actions={
                      <div className="flex h-full min-w-max items-stretch rounded-2xl overflow-hidden ml-3 border border-slate-100 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
                        <EditTransactionButton id={transaction.id} className="h-full px-5 hover:bg-slate-50 dark:hover:bg-slate-800 border-r border-slate-100 dark:border-slate-800" label="Edit" />
                        <DeleteTransactionButton id={transaction.id} action={deleteTransaction} className="h-full px-5 hover:bg-rose-50 text-rose-600 dark:hover:bg-rose-500/10 dark:text-rose-400" label="Hapus" />
                      </div>
                    }
                  >
                    <Link
                      href={`/transactions/${transaction.id}/edit`}
                      className="soft-inset flex flex-row items-center justify-between gap-3 w-full h-full"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visuals.bg}`}>
                          {visuals.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate font-semibold text-sm" style={{ color: "var(--lk-text)" }}>
                              {getRecentTxLabel(transaction)}
                            </p>
                            {walletLabel && transaction.type !== "transfer" ? (
                              <span
                                className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                                style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)" }}
                              >
                                {walletLabel}
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs truncate text-slate-500 dark:text-slate-400">
                            {transaction.note || "Tanpa catatan"}
                          </p>
                          <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                            {formatDateLabel(transaction.transaction_date)}
                          </p>
                        </div>
                      </div>

                      <p
                        className="text-sm font-semibold tabular-nums shrink-0"
                        style={{
                          color:
                            transaction.type === "income"
                              ? "var(--lk-income)"
                              : transaction.type === "expense"
                                ? "var(--lk-expense)"
                                : "var(--lk-text)",
                        }}
                      >
                        {transaction.type === "income"
                          ? "+"
                          : transaction.type === "expense"
                            ? "-"
                            : transaction.type === "adjustment"
                              ? Number(transaction.amount) < 0
                                ? "-"
                                : "+"
                              : ""}
                        <CurrencyAmount amountIDR={Number(transaction.amount)} absolute />
                      </p>
                    </Link>
                  </SwipeableRow>
                );
              })}
            </div>
          )}
        </InteractiveDotPanel>
      </MaskedAmountProvider>
    </AppShell>
  );
}
