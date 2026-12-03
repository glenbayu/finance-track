import Link from "next/link";
import MonthlyExpenseTrend from "@/components/dashboard/monthly-expense-trend";
import QuickAddTransaction from "@/components/quick-add/quick-add-transaction";
import TopSpendingInsight from "@/components/dashboard/top-spending-insight";
import ExpenseChart from "@/components/dashboard/expense-chart";
import MonthlyHistory from "@/components/dashboard/monthly-history";
import BudgetProgressWidget from "@/components/dashboard/budget-progress-widget";
import MobileMonthlyHistoryStrip from "@/components/dashboard/mobile-monthly-history-strip";
import DueRecurringStrip, { type DueRecurringItem } from "@/components/dashboard/due-recurring-strip";
import DashboardShortcuts from "@/components/dashboard/dashboard-shortcuts";
import { buildDashboardBudgetSummary } from "@/lib/budgets/summary";
import { addDaysYmd } from "@/lib/recurring/schedule";
import { syncDueAutoRecurring } from "@/lib/recurring/sync-server";
import { applyRecurringNow, skipRecurringCycle } from "@/app/(app)/recurring/actions";
import AppShell from "@/components/layout/app-shell";
import CommandPaletteTrigger from "@/components/layout/command-palette-trigger";
import BrandLogo from "@/components/ui/brand-logo";
import PageHeaderIcon from "@/components/ui/page-header-icon";
import ThemeToggleButton from "@/components/ui/theme-toggle-button";
import InteractiveDotPanel from "@/components/ui/interactive-dot-panel";
import { MaskedAmountProvider, MaskedAmountToggleButton } from "@/components/ui/masked-amount";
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
  ArrowDownRight,
  ArrowRightLeft,
  ArrowUpRight,
  Bell,
  ChevronRight,
  LayoutDashboard,
  Plus,
  Repeat,
  Settings,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { forceRecalculateRollovers, isRolloverTransaction } from "@/lib/transactions/rollover";
import { getMonthlyWalletBalanceMap } from "@/lib/transactions/wallet-balance-server";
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

  await syncDueAutoRecurring(supabase, today);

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
      .select("id, name, type, created_at")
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
        auto_apply,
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
      .limit(10),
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

  type RawDueRecurringRow = {
    id: string;
    name: string;
    type: string;
    amount: number | string;
    next_due_date: string;
    auto_apply?: boolean | null;
    categories: { name: string } | { name: string }[] | null;
    wallets: { name: string } | { name: string }[] | null;
  };
  let dueRecurringRows: RawDueRecurringRow[] = (dueRecurringResult.data ?? []) as unknown as RawDueRecurringRow[];
  let dueRecurringError = dueRecurringResult.error;
  if (
    dueRecurringError &&
    (dueRecurringError.code === "42703" || dueRecurringError.message.includes("auto_apply"))
  ) {
    const legacyDueResult = await supabase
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
      .limit(5);
    dueRecurringRows = (legacyDueResult.data ?? []) as unknown as RawDueRecurringRow[];
    dueRecurringError = legacyDueResult.error;
  }

  // Gracefully degrade pre-migration if recurring_transactions table doesn't exist yet
  const dueRecurringItems: DueRecurringItem[] =
    !dueRecurringError
      ? dueRecurringRows
          .filter((row) => !row.auto_apply)
          .slice(0, 5)
          .map((row) => {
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

  // Only run rollover RPC on current month if any pre-existing wallet has not been rolled over yet.
  if (selectedMonth === currentMonth) {
    const currentMonthStartIso = `${currentMonth}-01T00:00:00+07:00`;
    const hasExistingWalletBeforeThisMonth = (wallets ?? []).some(
      (w) => w.created_at < currentMonthStartIso,
    );
    const hasRolloverMarker = (allTransactions ?? []).some((tx) => isRolloverTransaction(tx.note));

    if (hasExistingWalletBeforeThisMonth && !hasRolloverMarker) {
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
    ?.filter((item) => item.type === "income" && !isRolloverTransaction(item.note))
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

    // Rollover (saldo bawaan, positif maupun negatif) bukan arus kas bulan ini.
    if ((item.type === "expense" || item.type === "income") && isRolloverTransaction(item.note)) return;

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
  let greeting = "Selamat malam";
  if (hour < 11) greeting = "Selamat pagi";
  else if (hour < 15) greeting = "Selamat siang";
  else if (hour < 19) greeting = "Selamat sore";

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

  const positiveCash = Math.max(0, walletBalances.cash);
  const positiveBank = Math.max(0, walletBalances.bank);
  const positiveReceivable = Math.max(0, walletBalances.receivable);
  const positiveWalletSum = positiveCash + positiveBank + positiveReceivable;
  const cashPct = positiveWalletSum > 0 ? (positiveCash / positiveWalletSum) * 100 : 0;
  const bankPct = positiveWalletSum > 0 ? (positiveBank / positiveWalletSum) * 100 : 0;
  const receivablePct = positiveWalletSum > 0 ? (positiveReceivable / positiveWalletSum) * 100 : 0;
  const savingsRatePct =
    totalIncome > 0 && balance > 0 ? Math.round((balance / totalIncome) * 100) : null;
  const spendRatioPct =
    totalIncome > 0 ? Math.min(999, Math.round((totalExpense / totalIncome) * 100)) : null;
  const selectedMonthLabel = formatMonthLabel(selectedMonth);

  const heroBalanceCard = (
    <div className="lk-hero-balance flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13px] font-medium truncate" style={{ color: "var(--lk-hero-muted)" }}>
              Total saldo dompet
            </span>
            <span
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs"
              style={{
                backgroundColor: totalWalletBalance >= 0 ? "var(--lk-hero-pill-bg)" : "var(--lk-expense-bg)",
                border: "1px solid var(--lk-hero-pill-border)",
                color: totalWalletBalance >= 0 ? "var(--lk-hero-accent)" : "var(--lk-hero-negative)",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: totalWalletBalance >= 0 ? "var(--lk-hero-accent)" : "var(--lk-hero-negative)" }}
              />
              {totalWalletBalance >= 0 ? "Positif" : "Defisit"}
            </span>
          </div>

          <MaskedAmountToggleButton
            className="compact-header-control inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 active:scale-95"
            showLabel="Tampilkan saldo"
            hideLabel="Sembunyikan saldo"
            iconSize={16}
          />
        </div>

        <div className="mt-2.5 flex items-baseline gap-2 min-w-0">
          <span className="hidden sm:inline text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
            IDR
          </span>
          <div className="text-[29px] sm:text-[32px] lg:text-[34px] font-bold tracking-tight leading-none text-white">
            <MaskedCurrencyAmount amountIDR={totalWalletBalance} showToggle={false} />
          </div>
        </div>

        <div className="mt-4 hidden md:flex flex-wrap items-center gap-2">
          <Link
            href="/transactions/new?type=transfer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/20 active:scale-[0.98]"
          >
            <ArrowRightLeft size={14} />
            Transfer
          </Link>
          <Link
            href={`/wallets?month=${selectedMonth}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/20 active:scale-[0.98]"
            title="Atur dompet & koreksi saldo"
          >
            <Settings size={14} />
            Kelola dompet
          </Link>
        </div>
      </div>

      <div className="relative z-10 mt-4">
        {positiveWalletSum > 0 ? (
          <div className="mb-2.5">
            <div className="mb-1 hidden md:flex items-center justify-between text-[11px]" style={{ color: "var(--lk-hero-muted)" }}>
              <span>Alokasi aset</span>
              <span className="figure">
                Tunai {Math.round(cashPct)}% &middot; Bank {Math.round(bankPct)}%
              </span>
            </div>
            <div
              className="flex h-1.5 w-full overflow-hidden rounded-full gap-0.5 bg-black/25 p-[1px]"
              aria-hidden="true"
            >
              {cashPct > 0 ? (
                <div className="h-full rounded-full" style={{ width: `${cashPct}%`, backgroundColor: "var(--lk-hero-positive)" }} />
              ) : null}
              {bankPct > 0 ? (
                <div className="h-full rounded-full" style={{ width: `${bankPct}%`, backgroundColor: "var(--lk-transfer)" }} />
              ) : null}
              {receivablePct > 0 ? (
                <div className="h-full rounded-full" style={{ width: `${receivablePct}%`, backgroundColor: "var(--lk-hero-warn)" }} />
              ) : null}
            </div>
          </div>
        ) : null}

        <dl
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 p-2.5 sm:p-3 backdrop-blur-xs"
          style={{ backgroundColor: "var(--lk-hero-glass)" }}
        >
          <div className="min-w-0 flex flex-col">
            <dt className="text-[10.5px] sm:text-[11px] uppercase tracking-wider truncate" style={{ color: "var(--lk-hero-muted)" }}>
              Tunai
            </dt>
            <dd className="mt-0.5 text-[11.5px] sm:text-[13px] font-semibold figure whitespace-nowrap truncate" style={{ color: walletBalances.cash < 0 ? "var(--lk-hero-negative)" : "var(--lk-hero-ink)" }}>
              <MaskedCurrencyAmount amountIDR={walletBalances.cash} showToggle={false} />
            </dd>
          </div>
          <div className="min-w-0 flex flex-col border-l border-white/15 pl-2">
            <dt className="text-[10.5px] sm:text-[11px] uppercase tracking-wider truncate" style={{ color: "var(--lk-hero-muted)" }}>
              Bank &amp; E-Wallet
            </dt>
            <dd className="mt-0.5 text-[11.5px] sm:text-[13px] font-semibold figure whitespace-nowrap truncate" style={{ color: walletBalances.bank < 0 ? "var(--lk-hero-negative)" : "var(--lk-hero-ink)" }}>
              <MaskedCurrencyAmount amountIDR={walletBalances.bank} showToggle={false} />
            </dd>
          </div>
          <div className="min-w-0 flex flex-col border-l border-white/15 pl-2">
            <dt className="text-[10.5px] sm:text-[11px] uppercase tracking-wider truncate" style={{ color: "var(--lk-hero-muted)" }}>
              Tertahan
            </dt>
            <dd className="mt-0.5 text-[11.5px] sm:text-[13px] font-semibold figure whitespace-nowrap truncate" style={{ color: walletBalances.receivable < 0 ? "var(--lk-hero-negative)" : "var(--lk-hero-muted)" }}>
              <MaskedCurrencyAmount amountIDR={walletBalances.receivable} showToggle={false} />
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );

  const cashflowCard = (
    <InteractiveDotPanel className="stat-card flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary)" }}
              aria-hidden="true"
            >
              <TrendingUp size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold leading-tight truncate" style={{ color: "var(--lk-text)" }}>
                Arus kas
              </h2>
              <p className="text-[11px] leading-tight truncate" style={{ color: "var(--lk-text-faint)" }}>
                {selectedMonthLabel}
              </p>
            </div>
          </div>

          {savingsRatePct !== null ? (
            <span
              className="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
            >
              Hemat {savingsRatePct}%
            </span>
          ) : null}
        </div>

        {/* Stacked vertical KPI inset tiles prevent narrow wrapping on all widths */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <div className="min-w-0 rounded-xl p-3" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
            <div className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
              <span
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
              >
                <ArrowUpRight size={11} />
              </span>
              <span className="truncate">Pemasukan</span>
            </div>
            <div className="mt-1.5 text-sm sm:text-base font-bold figure whitespace-nowrap truncate" style={{ color: "var(--lk-income)" }}>
              {totalIncome > 0 ? "+" : ""}
              <MaskedCurrencyAmount amountIDR={totalIncome} showToggle={false} />
            </div>
          </div>

          <div className="min-w-0 rounded-xl p-3" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
            <div className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
              <span
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: "var(--lk-expense-bg)", color: "var(--lk-expense)" }}
              >
                <ArrowDownRight size={11} />
              </span>
              <span className="truncate">Pengeluaran</span>
            </div>
            <div
              className="mt-1.5 text-sm sm:text-base font-bold figure whitespace-nowrap truncate"
              style={{ color: totalExpense > 0 ? "var(--lk-expense)" : "var(--lk-text)" }}
            >
              {totalExpense > 0 ? "−" : ""}
              <MaskedCurrencyAmount amountIDR={totalExpense} showToggle={false} />
            </div>
          </div>
        </div>

        {spendRatioPct !== null ? (
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--lk-text-faint)" }}>
              <span>Rasio belanja</span>
              <span className="font-medium figure" style={{ color: "var(--lk-text-muted)" }}>
                {spendRatioPct}% dari pemasukan
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
              <div
                className="h-full rounded-full transition-[width]"
                style={{
                  width: `${Math.min(100, spendRatioPct)}%`,
                  backgroundColor: spendRatioPct > 90 ? "var(--lk-expense)" : "var(--lk-primary)",
                }}
              />
            </div>
          </div>
        ) : null}
      </div>

      <div
        className="mt-3.5 flex items-center justify-between gap-3 rounded-xl px-3 py-2.5"
        style={{
          backgroundColor: totalIncome >= totalExpense ? "var(--lk-income-bg)" : "var(--lk-expense-bg)",
        }}
      >
        <span
          className="text-xs font-medium min-w-0 truncate"
          style={{ color: totalIncome >= totalExpense ? "var(--lk-income)" : "var(--lk-expense)" }}
        >
          {totalIncome >= totalExpense ? "Surplus bulan ini" : "Defisit bulan ini"}
        </span>
        <span
          className="text-sm figure font-bold whitespace-nowrap"
          style={{ color: totalIncome >= totalExpense ? "var(--lk-income)" : "var(--lk-expense)" }}
        >
          {balance > 0 ? "+" : ""}
          <MaskedCurrencyAmount amountIDR={balance} showToggle={false} />
        </span>
      </div>
    </InteractiveDotPanel>
  );

  const recentTransactionsCard = (
    <InteractiveDotPanel className="section-card h-full min-w-0 w-full flex flex-col justify-between">
      <div>
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-medium" style={{ color: "var(--lk-text)" }}>
              Transaksi terbaru
            </h2>
            <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Aktivitas terakhir di {selectedMonthLabel}
            </p>
          </div>
          <Link
            href={`/transactions?month=${selectedMonth}`}
            className="inline-flex items-center gap-0.5 text-[13px] font-medium shrink-0 whitespace-nowrap hover:underline underline-offset-4"
            style={{ color: "var(--lk-primary-light)" }}
          >
            Lihat semua
            <ChevronRight size={15} />
          </Link>
        </div>

        {!transactions || transactions.length === 0 ? (
          <div
            className="rounded-xl p-5 text-center"
            style={{ border: "1px dashed var(--lk-border-strong)", backgroundColor: "var(--lk-surface-raised)" }}
          >
            <span
              className="mx-auto inline-flex h-9 w-9 items-center justify-center rounded-lg"
              style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-faint)" }}
            >
              <LayoutDashboard size={17} />
            </span>
            <h3 className="mt-2.5 text-sm font-medium" style={{ color: "var(--lk-text)" }}>
              Belum ada transaksi
            </h3>
            <p className="mt-0.5 text-xs" style={{ color: "var(--lk-text-faint)" }}>
              Catat pengeluaran atau pemasukan pertamamu di bulan {selectedMonthLabel}
            </p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <Link href="/transactions/new" className="btn-primary h-9 px-4 text-xs gap-1.5">
                <Plus size={14} />
                Tambah transaksi
              </Link>
              <Link href={`/transactions?month=${selectedMonth}`} className="btn-secondary h-9 px-3.5 text-xs">
                Lihat daftar
              </Link>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[var(--lk-border)]">
            {transactions.map((transaction) => {
              const category = Array.isArray(transaction.categories)
                ? transaction.categories[0]
                : transaction.categories;
              const visuals = getCategoryVisuals(category?.name || "", transaction.type, 16);
              const walletLabel = transaction.wallet_id ? walletsNameMap.get(transaction.wallet_id) : null;

              return (
                <Link
                  key={transaction.id}
                  href={`/transactions/${transaction.id}/edit`}
                  className="flex min-h-[56px] py-2.5 px-1.5 -mx-1.5 rounded-xl flex-row items-center gap-3 w-full transition-colors hover:bg-[var(--lk-surface-raised)]"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visuals.bg}`}>
                      {visuals.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-sm" style={{ color: "var(--lk-text)" }}>
                        {getRecentTxLabel(transaction)}
                      </p>
                      <p className="text-xs truncate" style={{ color: "var(--lk-text-faint)" }}>
                        {transaction.note || "Tanpa catatan"} &middot; {formatDateLabel(transaction.transaction_date)}
                        {walletLabel && transaction.type !== "transfer" ? ` · ${walletLabel}` : ""}
                      </p>
                    </div>
                  </div>

                  <p
                    className="text-sm figure font-semibold shrink-0 whitespace-nowrap"
                    style={{
                      color:
                        transaction.type === "income"
                          ? "var(--lk-income)"
                          : transaction.type === "transfer"
                            ? "var(--lk-text-muted)"
                            : "var(--lk-text)",
                    }}
                  >
                    {transaction.type === "income"
                      ? "+"
                      : transaction.type === "expense"
                        ? "−"
                        : transaction.type === "adjustment"
                          ? Number(transaction.amount) < 0
                            ? "−"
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
    </InteractiveDotPanel>
  );

  return (
    <AppShell
      className="journal-dashboard"
      activeNav="dashboard"
      month={selectedMonth}
      eyebrow="Ringkasan bulanan"
      heroIcon={
        <>
          <span className="hidden md:inline-flex">
            <PageHeaderIcon variant="dashboard" size={38} />
          </span>
          <span className="inline-flex md:hidden">
            <BrandLogo size={36} />
          </span>
        </>
      }
      title={`${greeting}, ${firstName}`}
      mobileEyebrow={greeting}
      mobileTitle={firstName}
      description={`Pantau arus kas · ${selectedMonthLabel}`}
      headerActionsClassName="md:flex-nowrap"
      headerActions={
        <>
          <CommandPaletteTrigger />
          <Suspense fallback={<div className="h-9 w-[162px] animate-pulse rounded-xl" style={{ backgroundColor: "var(--lk-surface-raised)" }} />}>
            <MonthFilter
              selectedMonth={selectedMonth}
              compact
              showCalendarIcon
              className="min-w-[162px]"
              buttonClassName="btn-secondary h-9 w-full min-w-0 justify-between gap-2 rounded-xl px-3 text-[13px] font-medium transition-colors duration-150"
            />
          </Suspense>
          <Link
            href="/recurring"
            className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--lk-border-strong)] bg-[var(--lk-surface)] text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
            aria-label={dueRecurringItems.length > 0 ? `Tagihan rutin (${dueRecurringItems.length} jatuh tempo)` : "Jadwal transaksi rutin"}
            title={dueRecurringItems.length > 0 ? `${dueRecurringItems.length} tagihan rutin jatuh tempo` : "Transaksi rutin"}
          >
            <Bell size={16} />
            {dueRecurringItems.length > 0 ? (
              <span
                className="absolute right-2 top-2 h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--lk-amber)" }}
              />
            ) : null}
          </Link>
          <Link
            href="/transactions/new"
            className="btn-primary h-9 px-4 rounded-xl gap-1.5 shadow-xs font-medium"
            title="Tambah transaksi (pintasan keyboard: N)"
          >
            <Plus size={16} />
            Catat transaksi
          </Link>
        </>
      }
      mobileHeaderRight={
        <div className="flex items-center gap-1.5">
          <Suspense fallback={<div className="h-8 w-[84px] animate-pulse rounded-full" style={{ backgroundColor: "var(--lk-surface-raised)" }} />}>
            <MonthFilter
              selectedMonth={selectedMonth}
              compact
              shortLabel
              buttonClassName="compact-header-control inline-flex h-8 items-center gap-1 rounded-full border border-[var(--lk-border-strong)] bg-[var(--lk-bg)] px-2.5 text-xs font-medium text-[var(--lk-text)] transition-colors hover:bg-[var(--lk-surface-hover)]"
            />
          </Suspense>
          <ThemeToggleButton
            showLabel={false}
            variant="pill"
            className="compact-header-control inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--lk-border-strong)] bg-[var(--lk-bg)] text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
          />
          {dueRecurringItems.length > 0 ? (
            <Link
              href="/recurring"
              className="compact-header-control relative inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--lk-border-strong)] bg-[var(--lk-bg)] text-[var(--lk-text-muted)] transition-colors hover:bg-[var(--lk-surface-hover)] hover:text-[var(--lk-text)]"
              aria-label={`${dueRecurringItems.length} tagihan rutin jatuh tempo`}
            >
              <Bell size={15} />
              <span
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--lk-amber)" }}
              />
            </Link>
          ) : null}
        </div>
      }
    >
      <DashboardShortcuts />

      {(!wallets || wallets.length === 0) && (
        <div className="section-card mb-5">
          <h2 className="text-base font-medium" style={{ color: "var(--lk-text)" }}>Belum ada dompet</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--lk-text-muted)" }}>
            Buat dompet pertama untuk mulai mencatat transaksi
          </p>
          <Link href="/wallets" className="btn-secondary mt-4 inline-flex gap-2">
            <Plus size={16} />
            Buat dompet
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

        <div className="lg:hidden space-y-4">
          <section className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0 [&>*]:w-full">
            {heroBalanceCard}

            <div className="grid grid-cols-4 gap-2.5 md:hidden" aria-label="Pintasan aksi cepat">
              <Link
                href="/transactions/new"
                className="flex flex-col items-center gap-1.5 group active:scale-[0.97] transition-transform"
              >
                <span
                  className="flex h-[52px] w-full max-w-[60px] items-center justify-center rounded-2xl shadow-sm transition-colors"
                  style={{ backgroundColor: "var(--lk-primary)", color: "var(--lk-primary-ink)" }}
                >
                  <Plus size={20} />
                </span>
                <span className="text-[11.5px] font-semibold" style={{ color: "var(--lk-text)" }}>
                  Catat
                </span>
              </Link>
              <Link
                href="/transactions/new?type=transfer"
                className="flex flex-col items-center gap-1.5 group active:scale-[0.97] transition-transform"
              >
                <span
                  className="flex h-[52px] w-full max-w-[60px] items-center justify-center rounded-2xl border shadow-2xs transition-colors"
                  style={{
                    backgroundColor: "var(--lk-surface)",
                    borderColor: "var(--lk-border)",
                    color: "var(--lk-primary)",
                  }}
                >
                  <ArrowRightLeft size={18} />
                </span>
                <span className="text-[11.5px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                  Transfer
                </span>
              </Link>
              <Link
                href={`/wallets?month=${selectedMonth}`}
                className="flex flex-col items-center gap-1.5 group active:scale-[0.97] transition-transform"
              >
                <span
                  className="flex h-[52px] w-full max-w-[60px] items-center justify-center rounded-2xl border shadow-2xs transition-colors"
                  style={{
                    backgroundColor: "var(--lk-surface)",
                    borderColor: "var(--lk-border)",
                    color: "var(--lk-primary)",
                  }}
                >
                  <Wallet size={18} />
                </span>
                <span className="text-[11.5px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                  Dompet
                </span>
              </Link>
              <Link
                href="/recurring"
                className="flex flex-col items-center gap-1.5 group active:scale-[0.97] transition-transform"
              >
                <span
                  className="flex h-[52px] w-full max-w-[60px] items-center justify-center rounded-2xl border shadow-2xs transition-colors"
                  style={{
                    backgroundColor: "var(--lk-surface)",
                    borderColor: "var(--lk-border)",
                    color: "var(--lk-primary)",
                  }}
                >
                  <Repeat size={18} />
                </span>
                <span className="text-[11.5px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
                  Rutin
                </span>
              </Link>
            </div>

            {cashflowCard}
          </section>

          <QuickAddTransaction
            templates={activeTemplates}
            today={today}
            createFromTemplateAction={createTransactionFromTemplate}
            undoFromTemplateAction={undoQuickAddTransaction}
          />

          {recentTransactionsCard}

          <BudgetProgressWidget
            summary={budgetSummary}
            selectedMonth={selectedMonth}
            monthLabel={selectedMonthLabel}
          />

          <MobileMonthlyHistoryStrip data={monthlyHistoryData} selectedMonth={selectedMonth} />

          <section className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0 [&>*]:w-full">
            <div className="min-w-0 w-full">
              <ExpenseChart data={expenseChartData} />
            </div>

            <div className="min-w-0 w-full">
              <TopSpendingInsight data={topSpendingData} totalExpense={totalExpense} />
            </div>

            <div className="section-card min-w-0 w-full md:col-span-2">
              <MonthlyExpenseTrend data={monthlyExpenseTrendData} />
            </div>
          </section>
        </div>

        <div className="hidden lg:flex lg:flex-col gap-5 mt-0">
          <div className="grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-5 min-w-0">{heroBalanceCard}</div>
            <div className="col-span-4 min-w-0">{cashflowCard}</div>
            <div className="col-span-3 min-w-0">
              <QuickAddTransaction
                templates={activeTemplates}
                today={today}
                sidebar
                createFromTemplateAction={createTransactionFromTemplate}
                undoFromTemplateAction={undoQuickAddTransaction}
              />
            </div>
          </div>

          <div className="grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-6 xl:col-span-4 min-w-0">
              <ExpenseChart data={expenseChartData} />
            </div>
            <div className="col-span-6 xl:col-span-4 min-w-0">
              <BudgetProgressWidget
                summary={budgetSummary}
                selectedMonth={selectedMonth}
                monthLabel={selectedMonthLabel}
              />
            </div>
            <div className="col-span-12 xl:col-span-4 min-w-0">
              <TopSpendingInsight data={topSpendingData} totalExpense={totalExpense} />
            </div>
          </div>

          <div className="grid grid-cols-12 gap-4 items-start">
            <div className="col-span-8 flex flex-col gap-4 min-w-0">
              {recentTransactionsCard}
              <div className="bento-card">
                <MonthlyExpenseTrend data={monthlyExpenseTrendData} />
              </div>
            </div>
            <div className="col-span-4 min-w-0">
              <MonthlyHistory data={monthlyHistoryData} selectedMonth={selectedMonth} />
            </div>
          </div>
        </div>
      </MaskedAmountProvider>
    </AppShell>
  );
}
