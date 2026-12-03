import Link from "next/link";
import AppShell from "@/components/layout/app-shell";
import PageHeaderIcon from "@/components/ui/page-header-icon";
import ReportsCharts from "@/components/reports/dynamic-reports-charts";
import AiReviewTrigger from "@/components/reports/ai-review-trigger";
import CurrencyAmount from "@/components/ui/currency-amount";
import MonthFilter from "@/components/ui/month-filter";
import { Suspense } from "react";
import { buildDashboardBudgetSummary } from "@/lib/budgets/summary";
import { buildAiReviewFingerprint } from "@/lib/reports/ai-review";
import {
  addMonths,
  calculateCategoryForecast,
  calculateWeightedForecast,
  getCompleteMonthWindow,
  type CategoryForecastResult,
  type ForecastConfidence,
} from "@/lib/reports/forecast";
import { getCurrentDate, getCurrentMonth, getMonthRange, getPreviousMonth, getRecentMonths, isMonthValue } from "@/lib/utils/date";
import { formatDate, formatMonthLabel } from "@/lib/utils/format";
import { requireUser } from "@/lib/supabase/auth";
import { isRolloverTransaction } from "@/lib/transactions/rollover";
import { ArrowDownRight, ArrowUpRight, Info, ReceiptText, TrendingUp } from "lucide-react";

type ReportsPageProps = {
  searchParams?: Promise<{
    month?: string;
    trend?: string;
  }>;
};

type TransactionRow = {
  id: string;
  type: "income" | "expense";
  amount: number;
  note: string | null;
  transaction_date: string;
  created_at: string | null;
  category_id: string | null;
  categories:
  | {
    id?: string;
    name?: string;
  }
  | {
    id?: string;
    name?: string;
  }[]
  | null;
};

function getCategoryName(category: TransactionRow["categories"]) {
  if (!category) return "Tanpa kategori";
  if (Array.isArray(category)) return category[0]?.name ?? "Tanpa kategori";
  return category.name ?? "Tanpa kategori";
}

function parseYmd(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

function getDaysInMonth(monthValue: string) {
  if (!isMonthValue(monthValue)) return 30;
  const [year, month] = monthValue.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function safePctChange(current: number, previous: number) {
  if (!Number.isFinite(previous) || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function formatCappedPct(pct: number, signMode: "signed" | "positive_plus" = "signed", delta?: number) {
  const abs = Math.abs(pct);
  const isNegative = delta !== undefined ? delta < 0 : pct < 0;
  const isZero = delta !== undefined ? delta === 0 : pct === 0;
  const sign = isZero ? "" : isNegative ? "-" : signMode === "positive_plus" || pct > 0 ? "+" : "";
  if (abs > 999) return `${sign}999%+`;
  return `${sign}${abs.toFixed(1)}%`;
}

function fmtChangeText(current: number, previous: number) {
  const delta = current - previous;
  const pct = safePctChange(current, previous);
  const direction = delta > 0 ? "naik" : delta < 0 ? "turun" : "tetap";
  return { delta, pct, direction };
}

function confidenceLabel(confidence: ForecastConfidence) {
  if (confidence === "medium") return "Sedang";
  if (confidence === "medium-low") return "Sedang–rendah";
  if (confidence === "low") return "Rendah";
  return "Butuh data";
}


export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;
  const selectedMonth = isMonthValue(params?.month ?? "") ? (params?.month as string) : getCurrentMonth();
  const previousMonth = getPreviousMonth(selectedMonth);
  const currentMonthNow = getCurrentMonth();
  const today = getCurrentDate();


  const { start, end } = getMonthRange(selectedMonth);
  const { start: previousStart, end: previousEnd } = getMonthRange(previousMonth);
  const recapMonthWindow = getRecentMonths(12, selectedMonth); // Always fetch 12 months for client-side local toggle
  const trendStart = getMonthRange(recapMonthWindow[0] ?? selectedMonth).start;
  const trendEnd = getMonthRange(addMonths(selectedMonth, 1)).start;

  const forecastWindowCandidates = getCompleteMonthWindow(selectedMonth, 8);
  const forecastWindow = forecastWindowCandidates
    .filter((month) => month < currentMonthNow)
    .slice(-6);

  const historyStart = getMonthRange(forecastWindowCandidates[0] ?? selectedMonth).start;
  const historyEnd = trendEnd;

  const [currentResult, previousResult, trendResult, historyResult, budgetsResult] = await Promise.all([
    supabase
      .from("transactions")
      .select(
        `
        id,
        type,
        amount,
        note,
        transaction_date,
        created_at,
        category_id,
        categories (
          id,
          name
        )
      `,
      )
      .eq("user_id", user.id)
      .gte("transaction_date", start)
      .lt("transaction_date", end)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("transactions")
      .select(
        `
        id,
        type,
        amount,
        note,
        transaction_date,
        category_id,
        categories (
          id,
          name
        )
      `,
      )
      .eq("user_id", user.id)
      .gte("transaction_date", previousStart)
      .lt("transaction_date", previousEnd),
    supabase
      .from("transactions")
      .select("type, amount, transaction_date, note")
      .eq("user_id", user.id)
      .gte("transaction_date", trendStart)
      .lt("transaction_date", trendEnd),
    supabase
      .from("transactions")
      .select(
        `
        type,
        amount,
        note,
        transaction_date,
        categories (
          name
        )
      `,
      )
      .eq("user_id", user.id)
      .eq("type", "expense")
      .gte("transaction_date", historyStart)
      .lt("transaction_date", historyEnd),
    supabase
      .from("budgets")
      .select(
        `
        id,
        category_id,
        amount,
        categories (
          name
        )
      `,
      )
      .eq("user_id", user.id)
      .eq("month", selectedMonth),
  ]);

  if (currentResult.error) throw new Error(`Gagal memuat laporan: ${currentResult.error.message}`);
  if (previousResult.error) throw new Error(`Gagal memuat pembanding: ${previousResult.error.message}`);
  if (trendResult.error) throw new Error(`Gagal memuat trend: ${trendResult.error.message}`);
  if (historyResult.error) throw new Error(`Gagal memuat history forecast: ${historyResult.error.message}`);

  const currentTransactions = (currentResult.data ?? []) as TransactionRow[];
  const previousTransactions = (previousResult.data ?? []) as TransactionRow[];
  const historyExpenses = (historyResult.data ?? []).filter(
    (item) => !isRolloverTransaction(item.note),
  ) as Array<{
    amount: number;
    note?: string | null;
    transaction_date: string;
    categories:
    | {
      name?: string;
    }
    | {
      name?: string;
    }[]
    | null;
  }>;

  // Rollover (saldo bawaan, positif maupun negatif) bukan arus kas bulan ini, jadi dikeluarkan dari pemasukan dan pengeluaran.
  const totalIncome = currentTransactions
    .filter((item) => item.type === "income" && !isRolloverTransaction(item.note))
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const totalExpense = currentTransactions
    .filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const netCashflow = totalIncome - totalExpense;
  const transactionCount = currentTransactions.filter((item) => !isRolloverTransaction(item.note)).length;
  const expenseTransactionCount = currentTransactions.filter((item) => item.type === "expense" && !isRolloverTransaction(item.note)).length;
  const averageExpensePerTransaction = expenseTransactionCount > 0 ? totalExpense / expenseTransactionCount : 0;

  const previousIncome = previousTransactions
    .filter((item) => item.type === "income" && !isRolloverTransaction(item.note))
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const previousExpense = previousTransactions
    .filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const previousNet = previousIncome - previousExpense;

  const incomeChange = fmtChangeText(totalIncome, previousIncome);
  const expenseChange = fmtChangeText(totalExpense, previousExpense);
  const netChange = fmtChangeText(netCashflow, previousNet);

  const currentExpenseByCategory = new Map<string, number>();
  const spentByCategoryId = new Map<string, number>();
  currentTransactions
    .filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .forEach((item) => {
      const amount = Number(item.amount);
      const categoryName = getCategoryName(item.categories);
      currentExpenseByCategory.set(categoryName, (currentExpenseByCategory.get(categoryName) ?? 0) + amount);
      if (item.category_id) {
        spentByCategoryId.set(item.category_id, (spentByCategoryId.get(item.category_id) ?? 0) + amount);
      }
    });

  const budgetSummary = buildDashboardBudgetSummary(
    (budgetsResult.data ?? []).map((row) => ({
      id: row.id,
      category_id: row.category_id,
      amount: Number(row.amount),
      categoryName: getCategoryName(row.categories as TransactionRow["categories"]),
    })),
    spentByCategoryId,
  );
  const selectedMonthLabel = formatMonthLabel(selectedMonth);
  const aiReviewFingerprint = buildAiReviewFingerprint({
    month: selectedMonth,
    totalIncome,
    totalExpense,
    transactionCount,
    previousExpense,
    totalBudget: budgetSummary.totalBudget,
    totalBudgetSpent: budgetSummary.totalSpent,
    budgetCount: budgetSummary.items.length,
  });

  const expenseBreakdown = Array.from(currentExpenseByCategory.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const biggestExpenseCategory = expenseBreakdown[0] ?? null;

  const largestExpenseTransaction = currentTransactions
    .filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .sort((a, b) => Number(b.amount) - Number(a.amount))[0] ?? null;

  const expenseDayMap = new Map<string, { total: number; count: number }>();
  currentTransactions
    .filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .forEach((item) => {
      const current = expenseDayMap.get(item.transaction_date) ?? { total: 0, count: 0 };
      current.total += Number(item.amount);
      current.count += 1;
      expenseDayMap.set(item.transaction_date, current);
    });

  const highestSpendingDay = Array.from(expenseDayMap.entries())
    .sort((a, b) => b[1].total - a[1].total)[0] ?? null;
  const busiestSpendingDay = Array.from(expenseDayMap.entries())
    .sort((a, b) => b[1].count - a[1].count)[0] ?? null;

  const monthlyTrendMap = new Map<string, { month: string; income: number; expense: number; cashflow: number }>();
  recapMonthWindow.forEach((month) => {
    monthlyTrendMap.set(month, {
      month: formatMonthLabel(month),
      income: 0,
      expense: 0,
      cashflow: 0,
    });
  });

  (trendResult.data ?? []).forEach((row) => {
    if (!row.transaction_date) return;
    if ((row.type === "expense" || row.type === "income") && isRolloverTransaction(row.note)) return;

    const monthKey = row.transaction_date.slice(0, 7);
    const current = monthlyTrendMap.get(monthKey);
    if (!current) return;
    if (row.type === "income") {
      current.income += Number(row.amount);
    } else if (row.type === "expense") {
      current.expense += Number(row.amount);
    }
    current.cashflow = current.income - current.expense;
  });

  const trendData = recapMonthWindow.map((month) => {
    const current = monthlyTrendMap.get(month);
    return (
      current ?? {
        month: formatMonthLabel(month),
        income: 0,
        expense: 0,
        cashflow: 0,
      }
    );
  });

  const forecastMonthlyMap = new Map<string, number>();
  historyExpenses.forEach((item) => {
    const month = item.transaction_date.slice(0, 7);
    forecastMonthlyMap.set(month, (forecastMonthlyMap.get(month) ?? 0) + Number(item.amount));
  });

  const monthlyValues = forecastWindow.map((month) => ({
    month,
    amount: forecastMonthlyMap.get(month) ?? 0,
  }));
  const spendingForecast = calculateWeightedForecast(monthlyValues);

  const categoryMonthMap = new Map<string, Map<string, number>>();
  historyExpenses.forEach((item) => {
    const month = item.transaction_date.slice(0, 7);
    if (!forecastWindow.includes(month)) return;
    const categoryRelation = Array.isArray(item.categories) ? item.categories[0] : item.categories;
    const categoryName = categoryRelation?.name ?? "Tanpa kategori";
    const current = categoryMonthMap.get(categoryName) ?? new Map<string, number>();
    current.set(month, (current.get(month) ?? 0) + Number(item.amount));
    categoryMonthMap.set(categoryName, current);
  });

  const rawCategoryForecast = calculateCategoryForecast({
    totalForecastAmount: spendingForecast.forecastAmount,
    monthsWindow: forecastWindow,
    categoryByMonth: categoryMonthMap,
  });

  const topCategoryForecast = rawCategoryForecast.slice(0, 5);
  const restForecast = rawCategoryForecast.slice(5);
  const othersTotal = restForecast.reduce((sum, item) => sum + item.forecastAmount, 0);
  const othersShare = restForecast.reduce((sum, item) => sum + item.share, 0);

  const categoryForecast: CategoryForecastResult[] = [...topCategoryForecast];
  if (othersTotal > 0) {
    categoryForecast.push({
      category: "Lainnya",
      forecastAmount: othersTotal,
      share: othersShare,
      confidence: "low",
      activeMonthCount: 1,
    });
  }

  const hasNoTransactions = currentTransactions.length === 0;
  const nextMonthLabel = formatMonthLabel(addMonths(selectedMonth, 1));

  const monthProjection = (() => {
    if (selectedMonth !== currentMonthNow) return null;
    const { day } = parseYmd(today);
    const daysInMonth = getDaysInMonth(selectedMonth);
    if (day <= 0) return null;
    const projected = (totalExpense / day) * daysInMonth;
    return {
      day,
      daysInMonth,
      projected,
    };
  })();

  const projectionVsForecastInsight = (() => {
    if (!monthProjection || spendingForecast.forecastAmount === null) return null;
    const delta = monthProjection.projected - spendingForecast.forecastAmount;
    const pct =
      spendingForecast.forecastAmount > 0
        ? (delta / spendingForecast.forecastAmount) * 100
        : null;
    const trendWord = delta >= 0 ? "lebih tinggi" : "lebih rendah";
    const pctText = pct === null ? "" : `${Math.abs(pct).toFixed(1)}% `;
    return {
      delta,
      message: `Bulan berjalan diproyeksikan ${pctText}${trendWord} dari estimasi bulan depan.`,
    };
  })();

  return (
    <AppShell
      className="journal-dashboard"
      activeNav="reports"
      month={selectedMonth}
      maxWidth="6xl"
      eyebrow="Insight keuangan"
      heroIcon={<PageHeaderIcon variant="reports" />}
      title="Laporan dan analisis"
      mobileTitle="Laporan"
      description="Lihat rekap bulanan, tren pengeluaran, dan estimasi bulan berikutnya berdasarkan data transaksi kamu."
      headerActionsClassName="lg:flex-nowrap"
      headerActions={
        <div className="flex items-center gap-2">
          <AiReviewTrigger
            key={`desktop-${selectedMonth}`}
            variant="desktop"
            month={selectedMonth}
            monthLabel={selectedMonthLabel}
            hasTransactions={transactionCount > 0}
            fingerprint={aiReviewFingerprint}
          />
          <Suspense fallback={<div className="h-9 w-[170px] animate-pulse rounded-xl bg-[var(--lk-surface-raised)]" />}>
            <MonthFilter
              selectedMonth={selectedMonth}
              compact
              showCalendarIcon
              className="min-w-[170px]"
              buttonClassName="btn-secondary h-9 w-full min-w-0 justify-between gap-2 rounded-xl px-3 text-[13px] font-medium transition-colors duration-150"
            />
          </Suspense>
        </div>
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
          <AiReviewTrigger
            key={`mobile-${selectedMonth}`}
            variant="mobile"
            month={selectedMonth}
            monthLabel={selectedMonthLabel}
            hasTransactions={transactionCount > 0}
            fingerprint={aiReviewFingerprint}
          />
        </div>
      }
    >
      <section className="grid grid-cols-2 gap-3 sm:gap-3.5 xl:grid-cols-4">
        <article className="col-span-2 xl:col-span-1 lk-hero-balance flex flex-col justify-between !p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
              Arus kas bersih
            </p>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: netCashflow >= 0 ? "var(--lk-hero-pill-bg)" : "var(--lk-expense-bg)",
                border: "1px solid var(--lk-hero-pill-border)",
                color: netCashflow >= 0 ? "var(--lk-hero-accent)" : "var(--lk-hero-negative)",
              }}
            >
              <TrendingUp size={11} />
              {netCashflow >= 0 ? "Surplus" : "Defisit"}
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold figure text-white whitespace-nowrap">
            {netCashflow > 0 ? "+" : ""}<CurrencyAmount amountIDR={netCashflow} />
          </p>
          {totalIncome > 0 ? (
            <p className="mt-1.5 text-xs" style={{ color: "var(--lk-hero-muted)" }}>
              {netCashflow >= 0
                ? `Hemat ${Math.round((netCashflow / totalIncome) * 100)}% dari pemasukan`
                : "Pengeluaran melampaui pemasukan"}
            </p>
          ) : null}
        </article>

        <article className="stat-card min-w-0 !p-3.5 sm:!p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-wider truncate" style={{ color: "var(--lk-text-faint)" }}>
              Total pemasukan
            </p>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}>
              <ArrowUpRight size={15} />
            </span>
          </div>
          <p className="mt-2 text-base sm:text-xl xl:text-2xl font-bold figure whitespace-nowrap truncate" style={{ color: "var(--lk-income)" }}>
            {totalIncome > 0 ? "+" : ""}<CurrencyAmount amountIDR={totalIncome} />
          </p>
        </article>

        <article className="stat-card min-w-0 !p-3.5 sm:!p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-wider truncate" style={{ color: "var(--lk-text-faint)" }}>
              Total pengeluaran
            </p>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: "var(--lk-expense-bg)", color: "var(--lk-expense)" }}>
              <ArrowDownRight size={15} />
            </span>
          </div>
          <p className="mt-2 text-base sm:text-xl xl:text-2xl font-bold figure whitespace-nowrap truncate" style={{ color: totalExpense > 0 ? "var(--lk-expense)" : "var(--lk-text)" }}>
            {totalExpense > 0 ? "\u2212" : ""}<CurrencyAmount amountIDR={totalExpense} />
          </p>
        </article>

        <article className="stat-card col-span-2 xl:col-span-1 !p-3.5 sm:!p-4 flex flex-row items-center justify-between gap-3 xl:flex-col xl:items-stretch">
          <div className="flex items-center gap-2.5 min-w-0 xl:justify-between">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg xl:order-last" style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}>
              <ReceiptText size={15} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium uppercase tracking-wider truncate" style={{ color: "var(--lk-text-faint)" }}>
                Jumlah transaksi
              </p>
              {transactionCount === 0 && totalIncome > 0 ? (
                <p className="mt-0.5 text-[11px] truncate xl:hidden" style={{ color: "var(--lk-text-muted)" }}>
                  Di luar saldo rollover awal bulan
                </p>
              ) : null}
            </div>
          </div>
          <div className="shrink-0 xl:mt-2.5">
            <p className="text-lg sm:text-xl xl:text-2xl font-bold figure whitespace-nowrap" style={{ color: "var(--lk-text)" }}>
              {transactionCount} <span className="text-sm font-normal" style={{ color: "var(--lk-text-muted)" }}>kali</span>
            </p>
            {transactionCount === 0 && totalIncome > 0 ? (
              <p className="mt-1 hidden text-xs xl:block" style={{ color: "var(--lk-text-muted)" }}>
                Di luar saldo rollover awal bulan
              </p>
            ) : null}
          </div>
        </article>
      </section>

      <section className="section-card mt-6 space-y-5" aria-labelledby="monthly-comparison-title">
        <h2 id="monthly-comparison-title" className="text-base font-medium">Detail perbandingan bulanan</h2>
        <div className="lg:col-span-2">
          <h2 className="text-xl font-medium" style={{ color: "var(--lk-text)" }}>Bulan {formatMonthLabel(selectedMonth)}</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--lk-text-muted)" }}>
            Ringkasan bulan {formatMonthLabel(selectedMonth)} dan perbandingan dengan {formatMonthLabel(previousMonth)}.
          </p>
        </div>

        {hasNoTransactions ? (
          <div className="rounded-xl border border-[var(--lk-border)] bg-[var(--lk-surface-raised)] p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--lk-surface)] text-[var(--lk-text-muted)]">
                  <Info size={18}  />
                </div>
                <div>
                  <h3 className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                    Belum ada transaksi di bulan ini
                  </h3>
                  <p className="mt-0.5 text-xs sm:text-sm" style={{ color: "var(--lk-text-muted)" }}>
                    Tambahkan transaksi pemasukan atau pengeluaran terlebih dahulu untuk melihat recap analisis lengkap.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0 sm:self-center">
                <Link href="/transactions/new" className="btn-primary text-xs font-medium py-2 px-3 rounded-lg whitespace-nowrap">
                  Tambah transaksi
                </Link>
                <Link href={`/transactions?month=${encodeURIComponent(selectedMonth)}`} className="btn-secondary text-xs font-medium py-2 px-3 rounded-lg whitespace-nowrap">
                  Buka daftar transaksi
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid gap-px overflow-hidden rounded-2xl border md:grid-cols-2 xl:grid-cols-3" style={{ backgroundColor: "var(--lk-border)", borderColor: "var(--lk-border)" }}>
          <article className="flex flex-col justify-between p-4" style={{ backgroundColor: "var(--lk-surface)" }}>
            <p className="text-xs font-medium mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Rata-rata pengeluaran / transaksi</p>
            <p className="text-lg figure" style={{ color: "var(--lk-text)" }}>
              <CurrencyAmount amountIDR={averageExpensePerTransaction} />
            </p>
          </article>

          <article className="flex flex-col justify-between p-4" style={{ backgroundColor: "var(--lk-surface)" }}>
            <p className="text-xs font-medium mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Kategori pengeluaran terbesar</p>
            <p className="text-lg font-medium" style={{ color: biggestExpenseCategory ? "var(--lk-text)" : "var(--lk-text-muted)" }}>
              {biggestExpenseCategory ? biggestExpenseCategory.name : "Belum ada"}
            </p>
            {biggestExpenseCategory && (
              <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
                Mewakili {new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format((biggestExpenseCategory.value / Math.max(totalExpense, 1)) * 100)}% dari total
              </p>
            )}
          </article>

          <article className="flex flex-col justify-between p-4" style={{ backgroundColor: "var(--lk-surface)" }}>
            <p className="text-xs font-medium mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Transaksi pengeluaran terbesar</p>
            <p className="text-lg figure" style={{ color: "var(--lk-text)" }}>
              {largestExpenseTransaction ? <CurrencyAmount amountIDR={Number(largestExpenseTransaction.amount)} /> : "Belum ada"}
            </p>
            <p className="text-xs font-medium mt-1 line-clamp-1" style={{ color: "var(--lk-text-muted)" }}>
              {largestExpenseTransaction ? largestExpenseTransaction.note || getCategoryName(largestExpenseTransaction.categories) : "-"}
            </p>
          </article>

          <article className="flex flex-col justify-between p-4" style={{ backgroundColor: "var(--lk-surface)" }}>
            <p className="text-xs font-medium mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Hari pengeluaran tertinggi</p>
            <p className="text-lg font-medium" style={{ color: "var(--lk-text)" }}>
              {highestSpendingDay ? formatDate(highestSpendingDay[0]) : "Belum ada"}
            </p>
            <p className="text-xs figure mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {highestSpendingDay ? <CurrencyAmount amountIDR={highestSpendingDay[1].total} /> : "-"}
            </p>
          </article>

          <article className="flex flex-col justify-between p-4" style={{ backgroundColor: "var(--lk-surface)" }}>
            <p className="text-xs font-medium mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Hari pengeluaran tersibuk</p>
            <p className="text-lg font-medium" style={{ color: "var(--lk-text)" }}>
              {busiestSpendingDay ? formatDate(busiestSpendingDay[0]) : "Belum ada"}
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {busiestSpendingDay ? `${busiestSpendingDay[1].count} transaksi dilakukan` : "-"}
            </p>
          </article>

          <article className="flex flex-col justify-between p-4" style={{ backgroundColor: "var(--lk-surface)" }}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>Perubahan arus kas</p>
              <span className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                {netChange.direction}
              </span>
            </div>
            <p className="text-lg figure" style={{ color: netChange.delta >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}>
              <CurrencyAmount amountIDR={netChange.delta} />
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {netChange.pct === null ? "Persentase belum tersedia" : `${formatCappedPct(netChange.pct, "signed", netChange.delta)} vs bulan lalu`}
            </p>
          </article>
        </div>

        <div className="grid gap-px overflow-hidden rounded-xl border md:grid-cols-3" style={{ backgroundColor: "var(--lk-border)", borderColor: "var(--lk-border)" }}>
          <article className="flex flex-col justify-between p-4" style={{ backgroundColor: "var(--lk-surface)" }}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>Pemasukan vs bulan lalu</p>
              {incomeChange.pct !== null && (
                <span className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  {formatCappedPct(incomeChange.pct, "positive_plus", incomeChange.delta)}
                </span>
              )}
            </div>
            <p className="text-lg figure" style={{ color: incomeChange.delta >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}>
              {incomeChange.delta >= 0 ? "+" : ""}<CurrencyAmount amountIDR={incomeChange.delta} />
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {incomeChange.pct === null ? "Belum ada pembanding bulan lalu" : `${incomeChange.delta >= 0 ? "Naik" : "Turun"} dibanding ${formatMonthLabel(previousMonth)}`}
            </p>
          </article>

          <article className="flex flex-col justify-between p-4" style={{ backgroundColor: "var(--lk-surface)" }}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>Pengeluaran vs bulan lalu</p>
              {expenseChange.pct !== null && (
                <span className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  {formatCappedPct(expenseChange.pct, "positive_plus", expenseChange.delta)}
                </span>
              )}
            </div>
            <p className="text-lg figure" style={{ color: expenseChange.delta <= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}>
              {expenseChange.delta > 0 ? "+" : ""}<CurrencyAmount amountIDR={expenseChange.delta} />
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {expenseChange.pct === null ? "Belum ada pembanding bulan lalu" : `${expenseChange.delta >= 0 ? "Naik" : "Turun"} dibanding ${formatMonthLabel(previousMonth)}`}
            </p>
          </article>

          <article
            className="flex flex-col justify-between p-4"
            style={{ backgroundColor: "var(--lk-surface)" }}
          >
            <p className="text-xs font-medium mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Status bulan ini</p>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ backgroundColor: totalExpense > totalIncome ? "var(--lk-expense)" : "var(--lk-income)" }}></span>
              </span>
              <p className="text-lg font-medium" style={{ color: totalExpense > totalIncome ? "var(--lk-expense)" : "var(--lk-income)" }}>
                {totalExpense > totalIncome ? "Defisit" : "Surplus"}
              </p>
            </div>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {totalExpense > totalIncome ? "Pengeluaran melebihi pemasukan bulan ini." : "Arus kas berada dalam kondisi sehat."}
            </p>
          </article>
        </div>
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-12 w-full min-w-0 max-w-full [&>*]:min-w-0 [&>*]:max-w-full">
        <ReportsCharts
          trendData={trendData}
          forecastCategoryData={categoryForecast}
          trendMonths={12}
        />
      </section>

      <section className="mt-6 grid gap-4 xl:grid-cols-12 w-full min-w-0 max-w-full [&>*]:min-w-0 [&>*]:max-w-full">
        <article className="rounded-xl p-5 xl:col-span-5" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }}>
          <h3 className="text-base font-medium" style={{ color: "var(--lk-text)" }}>Estimasi pengeluaran</h3>
          {spendingForecast.forecastAmount === null ? (
            <div className="mt-3 rounded-lg p-4 text-center" style={{ border: "1px dashed var(--lk-border-strong)" }}>
              <p className="font-medium" style={{ color: "var(--lk-text)" }}>Butuh lebih banyak data</p>
              <p className="mt-1 text-sm" style={{ color: "var(--lk-text-muted)" }}>
                Estimasi butuh minimal 2 bulan pengeluaran yang sudah selesai.
              </p>
            </div>
          ) : (
            <div className="mt-3">
              <div className="py-4">
                <p className="text-sm" style={{ color: "var(--lk-text-muted)" }}>Estimasi pengeluaran bulan {nextMonthLabel}</p>
                <p className="mt-1 text-2xl figure" style={{ color: "var(--lk-text)" }}>
                  <CurrencyAmount amountIDR={spendingForecast.forecastAmount} />
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--lk-surface-raised)] text-[var(--lk-text-muted)]">
                    Histori: {spendingForecast.monthCount} bulan
                  </span>
                  {spendingForecast.monthCount < 4 ? (
                    <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--lk-surface-raised)] text-[var(--lk-text-muted)]">
                      Akurasi rendah
                    </span>
                  ) : spendingForecast.monthCount <= 5 ? (
                    <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--lk-surface-raised)] text-[var(--lk-text-muted)]">
                      Akurasi sedang
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium bg-[var(--lk-surface-raised)] text-[var(--lk-text-muted)]">
                      Akurasi stabil
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  Metode: weighted moving average (bobot lebih tinggi pada bulan-bulan terdekat).
                </p>
              </div>
              <div className="border-t py-4" style={{ borderColor: "var(--lk-border)" }}>
                <p className="text-xs" style={{ color: "var(--lk-text-muted)", lineHeight: "1.4" }}>
                  <strong>Info estimasi:</strong> estimasi dihitung secara matematis dari histori pengeluaran. Ini bukan angka pasti, melainkan proyeksi tren pengeluaran berikutnya. Akurasi meningkat seiring bertambahnya data bulanan yang lengkap.
                </p>
              </div>
            </div>
          )}
        </article>

        <article className="rounded-xl p-5 xl:col-span-4" aria-labelledby="forecast-reading-title" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }}>
          <h3 id="forecast-reading-title" className="font-medium">Cara membaca estimasi</h3>
          <div className="mt-3">
            <ul className="space-y-2 text-sm" style={{ color: "var(--lk-text-muted)" }}>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                <span>Estimasi menggunakan data pengeluaran dari bulan-bulan yang sudah selesai.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                <span>Bulan berjalan tidak dipakai sebagai dasar utama karena datanya belum lengkap.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                <span>Semakin banyak data bulanan, estimasi akan semakin stabil.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
                <span>Kategori yang jarang muncul diberi tingkat akurasi lebih rendah.</span>
              </li>
            </ul>
          </div>
        </article>

        <article className="rounded-xl p-5 xl:col-span-3" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }}>
          <h3 className="text-base font-medium" style={{ color: "var(--lk-text)" }}>Proyeksi bulan ini</h3>
          {monthProjection ? (
            <div className="mt-3 divide-y text-sm" style={{ borderColor: "var(--lk-border)" }}>
              <div className="py-3">
                <p className="text-[13px]" style={{ color: "var(--lk-text-muted)" }}>Pengeluaran sejauh ini</p>
                <p className="mt-1 text-base figure" style={{ color: "var(--lk-text)" }}><CurrencyAmount amountIDR={totalExpense} /></p>
              </div>
              <div className="py-3" style={{ borderColor: "var(--lk-border)" }}>
                <p className="text-[13px]" style={{ color: "var(--lk-text-muted)" }}>Proyeksi pengeluaran akhir bulan</p>
                <p className="mt-1 text-base figure" style={{ color: "var(--lk-text)" }}>
                  <CurrencyAmount amountIDR={monthProjection.projected} />
                </p>
                <p className="mt-1 text-xs" style={{ color: "var(--lk-text-faint)" }}>
                  Hari ke-{monthProjection.day} dari {monthProjection.daysInMonth}
                </p>
              </div>
              {projectionVsForecastInsight ? (
                <div className="py-3" style={{ borderColor: "var(--lk-border)" }}>
                  <p className="text-[13px]" style={{ color: "var(--lk-text-muted)" }}>Proyeksi vs estimasi</p>
                  <p className="mt-1 text-base figure" style={{ color: projectionVsForecastInsight.delta >= 0 ? "var(--lk-expense)" : "var(--lk-income)" }}>
                    <CurrencyAmount amountIDR={projectionVsForecastInsight.delta} />
                  </p>
                  <p className="mt-1 text-xs" style={{ color: "var(--lk-text-faint)" }}>
                    {projectionVsForecastInsight.message}
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="mt-3 text-sm" style={{ color: "var(--lk-text-muted)" }}>
              Proyeksi aktif saat melihat bulan berjalan.
            </p>
          )}
        </article>
      </section>

      <section className="mt-6 grid gap-5 xl:grid-cols-2 [&>*]:min-w-0 [&>*]:max-w-full">
        <article className="section-card p-5 min-w-0 w-full max-w-full overflow-hidden self-start" aria-labelledby="category-forecast-title">
          <h2 id="category-forecast-title" className="text-base font-medium">Rincian estimasi kategori</h2>
          {!categoryForecast.length ? (
            <p className="mt-3 text-sm" style={{ color: "var(--lk-text-muted)" }}>Estimasi kategori belum tersedia</p>
          ) : (
            <div className="mt-3 divide-y" style={{ borderColor: "var(--lk-border)" }}>
              {categoryForecast.map((item) => (
                <div key={item.category} className="flex min-h-12 min-w-0 items-center justify-between gap-2 overflow-hidden py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium" style={{ color: "var(--lk-text)" }}>{item.category}</p>
                    <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                      {(item.share * 100).toFixed(1)}% kontribusi - {confidenceLabel(item.confidence)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="figure sm:hidden" style={{ color: "var(--lk-text)" }}>
                      <CurrencyAmount amountIDR={item.forecastAmount} compact />
                    </p>
                    <p className="hidden figure sm:block" style={{ color: "var(--lk-text)" }}>
                      <CurrencyAmount amountIDR={item.forecastAmount} />
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-xl p-5 min-w-0 w-full max-w-full overflow-hidden" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }}>
          <h3 className="text-base font-medium" style={{ color: "var(--lk-text)" }}>Aktivitas terkini</h3>
          {!currentTransactions.length ? (
            <p className="mt-3 text-sm" style={{ color: "var(--lk-text-muted)" }}>Belum ada transaksi pada bulan ini</p>
          ) : (
            <div className="mt-3 divide-y" style={{ borderColor: "var(--lk-border)" }}>
              {currentTransactions.slice(0, 5).map((item) => (
                <div key={item.id} className="min-w-0 overflow-hidden py-2.5">
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium" style={{ color: "var(--lk-text)" }}>{getCategoryName(item.categories)}</p>
                      <p className="truncate text-sm" style={{ color: "var(--lk-text-muted)" }}>{item.note || "Tanpa catatan"}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="figure sm:hidden" style={{ color: item.type === "income" ? "var(--lk-income)" : "var(--lk-text)" }}>
                        {item.type === "income" ? "+" : "-"}
                        <CurrencyAmount amountIDR={Number(item.amount)} absolute compact />
                      </p>
                      <p className="hidden figure sm:block" style={{ color: item.type === "income" ? "var(--lk-income)" : "var(--lk-text)" }}>
                        {item.type === "income" ? "+" : "-"}
                        <CurrencyAmount amountIDR={Number(item.amount)} absolute />
                      </p>
                    </div>
                  </div>
                  <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
                    <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>{formatDate(item.transaction_date)}</p>
                    <p className="shrink-0 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                      {item.type === "income" ? "Pemasukan" : "Pengeluaran"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </AppShell>
  );
}



