import Link from "next/link";
import AppShell from "@/components/layout/app-shell";
import ReportsCharts from "@/components/reports/dynamic-reports-charts";
import CurrencyAmount from "@/components/ui/currency-amount";
import MonthFilter from "@/components/ui/month-filter";
import { Suspense } from "react";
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
import { BarChart3, Info } from "lucide-react";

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

  const [currentResult, previousResult, trendResult, historyResult] = await Promise.all([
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

  // totalIncome & previousIncome include rollover — saldo bawaan merupakan
  // pemasukan nyata. Expense tetap bersih (rollover dieksklusi) untuk insight akurat.
  const totalIncome = currentTransactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const totalExpense = currentTransactions
    .filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const netCashflow = totalIncome - totalExpense;
  const transactionCount = currentTransactions.filter((item) => !isRolloverTransaction(item.note)).length;
  const expenseTransactionCount = currentTransactions.filter((item) => item.type === "expense" && !isRolloverTransaction(item.note)).length;
  const averageExpensePerTransaction = expenseTransactionCount > 0 ? totalExpense / expenseTransactionCount : 0;

  const previousIncome = previousTransactions
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const previousExpense = previousTransactions
    .filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const previousNet = previousIncome - previousExpense;

  const incomeChange = fmtChangeText(totalIncome, previousIncome);
  const expenseChange = fmtChangeText(totalExpense, previousExpense);
  const netChange = fmtChangeText(netCashflow, previousNet);

  const currentExpenseByCategory = new Map<string, number>();
  currentTransactions
    .filter((item) => item.type === "expense" && !isRolloverTransaction(item.note))
    .forEach((item) => {
      const categoryName = getCategoryName(item.categories);
      currentExpenseByCategory.set(categoryName, (currentExpenseByCategory.get(categoryName) ?? 0) + Number(item.amount));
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
    if (row.type === "expense" && isRolloverTransaction(row.note)) return;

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
      maxWidth="7xl"
      eyebrow="Insight Keuangan"
      heroIcon={<BarChart3 size={19} strokeWidth={2.2} />}
      title="Laporan & Analisis"
      description="Lihat rekap bulanan, tren pengeluaran, dan estimasi bulan berikutnya berdasarkan data transaksi kamu."
      headerActionsClassName="lg:flex-nowrap"
      headerActions={
        <Suspense fallback={<div className="h-10 w-[170px] animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />}>
          <MonthFilter selectedMonth={selectedMonth} compact className="min-w-[170px]" />
        </Suspense>
      }
      mobileActions={
        <Suspense fallback={<div className="h-10 w-full animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />}>
          <MonthFilter selectedMonth={selectedMonth} compact className="w-full" />
        </Suspense>
      }
    >
      <section
        className="overflow-hidden rounded-2xl border shadow-xs grid sm:grid-cols-2 xl:grid-cols-4"
        style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
      >
        <article className="p-4 sm:p-5 border-b xl:border-b-0 sm:border-r" style={{ borderColor: "var(--lk-border)" }}>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>Total Pemasukan</p>
          <p className="mt-2 text-[22px] font-bold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400"><CurrencyAmount amountIDR={totalIncome} /></p>
        </article>
        <article className="p-4 sm:p-5 border-b xl:border-b-0 xl:border-r" style={{ borderColor: "var(--lk-border)" }}>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>Total Pengeluaran</p>
          <p className="mt-2 text-[22px] font-bold tracking-tight tabular-nums text-rose-600 dark:text-rose-400"><CurrencyAmount amountIDR={totalExpense} /></p>
        </article>
        <article className="p-4 sm:p-5 border-b sm:border-b-0 sm:border-r" style={{ borderColor: "var(--lk-border)" }}>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>Arus Kas Bersih</p>
          <p className={`mt-2 text-[22px] font-bold tracking-tight tabular-nums ${netCashflow >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
            <CurrencyAmount amountIDR={netCashflow} />
          </p>
        </article>
        <article className="p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>Jumlah Transaksi</p>
          <p className="mt-2 text-[22px] font-bold tracking-tight tabular-nums" style={{ color: "var(--lk-text)" }}>
            {transactionCount} <span className="text-sm font-normal" style={{ color: "var(--lk-text-muted)" }}>kali</span>
          </p>
          {transactionCount === 0 && totalIncome > 0 ? (
            <p className="mt-0.5 text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
              Di luar saldo rollover awal bulan
            </p>
          ) : null}
        </article>
      </section>

      <section className="section-card mt-6 space-y-5" aria-labelledby="monthly-comparison-title">
        <h2 id="monthly-comparison-title" className="text-lg font-semibold">Detail perbandingan bulanan</h2>
        <div className="lg:col-span-2">
          <h2 className="text-xl font-bold" style={{ color: "var(--lk-text)" }}>Bulan {formatMonthLabel(selectedMonth)}</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--lk-text-muted)" }}>
            Ringkasan bulan {formatMonthLabel(selectedMonth)} dan perbandingan dengan {formatMonthLabel(previousMonth)}.
          </p>
        </div>

        {hasNoTransactions ? (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-800/60 dark:bg-slate-900/50 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-700 dark:bg-teal-400/10 dark:text-teal-400">
                  <Info size={18} strokeWidth={2.2} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Belum ada transaksi di bulan ini
                  </h3>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    Tambahkan transaksi pemasukan atau pengeluaran terlebih dahulu untuk melihat recap analisis lengkap.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0 sm:self-center">
                <Link href="/transactions/new" className="btn-primary text-xs font-semibold py-2 px-3.5 rounded-lg whitespace-nowrap shadow-xs">
                  + Tambah Transaksi
                </Link>
                <Link href={`/transactions?month=${encodeURIComponent(selectedMonth)}`} className="btn-secondary text-xs font-semibold py-2 px-3.5 rounded-lg whitespace-nowrap">
                  Buka Daftar Transaksi
                </Link>
              </div>
            </div>
          </div>
        ) : null}

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <article className="rounded-xl border p-4 flex flex-col justify-between transition-colors" style={{ backgroundColor: "var(--lk-bg)", borderColor: "var(--lk-border)" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Rata-rata pengeluaran / transaksi</p>
            <p className="text-lg font-bold tabular-nums" style={{ color: "var(--lk-text)" }}>
              <CurrencyAmount amountIDR={averageExpensePerTransaction} />
            </p>
          </article>

          <article className="rounded-xl border p-4 flex flex-col justify-between transition-colors" style={{ backgroundColor: "var(--lk-bg)", borderColor: "var(--lk-border)" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Kategori pengeluaran terbesar</p>
            <p className="text-lg font-bold" style={{ color: "var(--lk-text)" }}>
              {biggestExpenseCategory ? biggestExpenseCategory.name : "Belum ada"}
            </p>
            {biggestExpenseCategory && (
              <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
                Mewakili {new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format((biggestExpenseCategory.value / Math.max(totalExpense, 1)) * 100)}% dari total
              </p>
            )}
          </article>

          <article className="rounded-xl border p-4 flex flex-col justify-between transition-colors" style={{ backgroundColor: "var(--lk-bg)", borderColor: "var(--lk-border)" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Transaksi pengeluaran terbesar</p>
            <p className="text-lg font-bold tabular-nums" style={{ color: "var(--lk-expense)" }}>
              {largestExpenseTransaction ? <CurrencyAmount amountIDR={Number(largestExpenseTransaction.amount)} /> : "Belum ada"}
            </p>
            <p className="text-xs font-medium mt-1 line-clamp-1" style={{ color: "var(--lk-text-muted)" }}>
              {largestExpenseTransaction ? largestExpenseTransaction.note || getCategoryName(largestExpenseTransaction.categories) : "-"}
            </p>
          </article>

          <article className="rounded-xl border p-4 flex flex-col justify-between transition-colors" style={{ backgroundColor: "var(--lk-bg)", borderColor: "var(--lk-border)" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Hari pengeluaran tertinggi</p>
            <p className="text-lg font-bold" style={{ color: "var(--lk-text)" }}>
              {highestSpendingDay ? formatDate(highestSpendingDay[0]) : "Belum ada"}
            </p>
            <p className="text-xs font-medium mt-1 tabular-nums" style={{ color: "var(--lk-text-muted)" }}>
              {highestSpendingDay ? <CurrencyAmount amountIDR={highestSpendingDay[1].total} /> : "-"}
            </p>
          </article>

          <article className="rounded-xl border p-4 flex flex-col justify-between transition-colors" style={{ backgroundColor: "var(--lk-bg)", borderColor: "var(--lk-border)" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Hari pengeluaran tersibuk</p>
            <p className="text-lg font-bold" style={{ color: "var(--lk-text)" }}>
              {busiestSpendingDay ? formatDate(busiestSpendingDay[0]) : "Belum ada"}
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {busiestSpendingDay ? `${busiestSpendingDay[1].count} transaksi dilakukan` : "-"}
            </p>
          </article>

          <article className="rounded-xl border p-4 flex flex-col justify-between transition-colors" style={{ backgroundColor: "var(--lk-bg)", borderColor: "var(--lk-border)" }}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>Perubahan arus kas</p>
              <span className={netChange.delta >= 0 ? "chip-income uppercase text-[10px]" : "chip-expense uppercase text-[10px]"}>
                {netChange.direction}
              </span>
            </div>
            <p className="text-lg font-bold tabular-nums" style={{ color: netChange.delta >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}>
              <CurrencyAmount amountIDR={netChange.delta} />
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {netChange.pct === null ? "Persentase belum tersedia" : `${netChange.pct.toFixed(1)}% vs bulan lalu`}
            </p>
          </article>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <article className="rounded-xl border p-4 flex flex-col justify-between transition-colors" style={{ backgroundColor: "var(--lk-surface-raised)", borderColor: "var(--lk-border)" }}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>Pemasukan vs bulan lalu</p>
              {incomeChange.pct !== null && (
                <span className={incomeChange.delta >= 0 ? "chip-income text-[10px]" : "chip-expense text-[10px]"}>
                  {incomeChange.delta >= 0 ? "+" : "-"}{Math.abs(incomeChange.pct).toFixed(1)}%
                </span>
              )}
            </div>
            <p className="text-lg font-bold tabular-nums" style={{ color: incomeChange.delta >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}>
              {incomeChange.delta >= 0 ? "+" : ""}<CurrencyAmount amountIDR={incomeChange.delta} />
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {incomeChange.pct === null ? "Belum ada pembanding bulan lalu" : `${incomeChange.delta >= 0 ? "Naik" : "Turun"} dibanding ${formatMonthLabel(previousMonth)}`}
            </p>
          </article>

          <article className="rounded-xl border p-4 flex flex-col justify-between transition-colors" style={{ backgroundColor: "var(--lk-surface-raised)", borderColor: "var(--lk-border)" }}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--lk-text-muted)" }}>Pengeluaran vs bulan lalu</p>
              {expenseChange.pct !== null && (
                <span className={expenseChange.delta <= 0 ? "chip-income text-[10px]" : "chip-expense text-[10px]"}>
                  {expenseChange.delta > 0 ? "+" : "-"}{Math.abs(expenseChange.pct).toFixed(1)}%
                </span>
              )}
            </div>
            <p className="text-lg font-bold tabular-nums" style={{ color: expenseChange.delta <= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}>
              {expenseChange.delta > 0 ? "+" : ""}<CurrencyAmount amountIDR={expenseChange.delta} />
            </p>
            <p className="text-xs font-medium mt-1" style={{ color: "var(--lk-text-muted)" }}>
              {expenseChange.pct === null ? "Belum ada pembanding bulan lalu" : `${expenseChange.delta >= 0 ? "Naik" : "Turun"} dibanding ${formatMonthLabel(previousMonth)}`}
            </p>
          </article>

          <article
            className="rounded-xl border p-4 flex flex-col justify-between transition-colors"
            style={{
              borderColor: totalExpense > totalIncome ? "color-mix(in srgb, var(--lk-expense) 35%, var(--lk-border))" : "color-mix(in srgb, var(--lk-income) 35%, var(--lk-border))",
              backgroundColor: totalExpense > totalIncome ? "var(--lk-expense-dim)" : "var(--lk-income-dim)",
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "var(--lk-text-muted)" }}>Status bulan ini</p>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ backgroundColor: totalExpense > totalIncome ? "var(--lk-expense)" : "var(--lk-income)" }}></span>
              </span>
              <p className="text-lg font-bold" style={{ color: totalExpense > totalIncome ? "var(--lk-expense)" : "var(--lk-income)" }}>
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
        <article className="rounded-lg p-5 shadow-sm xl:col-span-5" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border-strong)" }}>
          <h3 className="text-lg font-semibold" style={{ color: "var(--lk-text)" }}>Estimasi Pengeluaran</h3>
          {spendingForecast.forecastAmount === null ? (
            <div className="mt-3 rounded-lg p-4" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
              <p className="font-semibold" style={{ color: "var(--lk-text)" }}>Butuh lebih banyak data.</p>
              <p className="mt-1 text-sm" style={{ color: "var(--lk-text-muted)" }}>
                Estimasi butuh minimal 2 bulan pengeluaran yang sudah selesai.
              </p>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="rounded-lg p-4" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                <p className="text-sm" style={{ color: "var(--lk-text-muted)" }}>Estimasi pengeluaran bulan {nextMonthLabel}</p>
                <p className="mt-1 text-2xl font-semibold" style={{ color: "var(--lk-expense)" }}>
                  <CurrencyAmount amountIDR={spendingForecast.forecastAmount} />
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    Histori: {spendingForecast.monthCount} bulan
                  </span>
                  {spendingForecast.monthCount < 4 ? (
                    <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 border border-rose-200/40">
                      Akurasi Rendah
                    </span>
                  ) : spendingForecast.monthCount <= 5 ? (
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200/40">
                      Akurasi Sedang
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200/40">
                      Akurasi Stabil
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  Metode: weighted moving average (bobot lebih tinggi pada bulan-bulan terdekat).
                </p>
              </div>
              <div className="rounded-lg p-4" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                <p className="text-xs" style={{ color: "var(--lk-text-muted)", lineHeight: "1.4" }}>
                  💡 <strong>Info Estimasi:</strong> Estimasi ini dihitung secara matematis menggunakan data histori transaksi pengeluaran. Ini bukan angka pasti, melainkan proyeksi tren pengeluaran Anda berikutnya. Akurasi akan meningkat seiring bertambahnya data bulanan yang lengkap.
                </p>
              </div>
            </div>
          )}
        </article>

        <article className="rounded-lg p-5 shadow-sm xl:col-span-4" aria-labelledby="forecast-reading-title" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border-strong)" }}>
          <h3 id="forecast-reading-title" className="font-semibold">Cara membaca estimasi</h3>
          <div className="mt-3 rounded-lg p-4" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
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

        <article className="rounded-lg p-5 shadow-sm xl:col-span-3" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border-strong)" }}>
          <h3 className="text-lg font-semibold" style={{ color: "var(--lk-text)" }}>Proyeksi Bulan Ini</h3>
          {monthProjection ? (
            <div className="mt-3 space-y-2 text-sm">
              <div className="rounded-lg p-4" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                <p style={{ color: "var(--lk-text-muted)" }}>Pengeluaran sejauh ini</p>
                <p className="mt-1 font-semibold" style={{ color: "var(--lk-expense)" }}><CurrencyAmount amountIDR={totalExpense} /></p>
              </div>
              <div className="rounded-lg p-4" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                <p style={{ color: "var(--lk-text-muted)" }}>Proyeksi pengeluaran akhir bulan</p>
                <p className="mt-1 font-semibold" style={{ color: "var(--lk-text)" }}>
                  <CurrencyAmount amountIDR={monthProjection.projected} />
                </p>
                <p className="mt-1 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  Hari ke-{monthProjection.day} dari {monthProjection.daysInMonth}
                </p>
              </div>
              {projectionVsForecastInsight ? (
                <div className="rounded-lg p-4" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <p style={{ color: "var(--lk-text-muted)" }}>Perbandingan proyeksi vs estimasi</p>
                  <p className="mt-1 font-semibold" style={{ color: projectionVsForecastInsight.delta >= 0 ? "var(--lk-expense)" : "var(--lk-income)" }}>
                    <CurrencyAmount amountIDR={projectionVsForecastInsight.delta} />
                  </p>
                  <p className="mt-1 text-xs" style={{ color: "var(--lk-text-muted)" }}>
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
          <h2 id="category-forecast-title" className="text-lg font-semibold">Rincian estimasi kategori</h2>
          {!categoryForecast.length ? (
            <p className="mt-3 text-sm" style={{ color: "var(--lk-text-muted)" }}>Estimasi kategori belum tersedia.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {categoryForecast.map((item) => (
                <div key={item.category} className="rounded-lg p-3 flex min-w-0 items-start justify-between gap-2 overflow-hidden" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold" style={{ color: "var(--lk-text)" }}>{item.category}</p>
                    <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                      {(item.share * 100).toFixed(1)}% kontribusi - {confidenceLabel(item.confidence)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold sm:hidden" style={{ color: "var(--lk-expense)" }}>
                      <CurrencyAmount amountIDR={item.forecastAmount} compact />
                    </p>
                    <p className="hidden font-semibold sm:block" style={{ color: "var(--lk-expense)" }}>
                      <CurrencyAmount amountIDR={item.forecastAmount} />
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-lg p-5 shadow-sm min-w-0 w-full max-w-full overflow-hidden" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border-strong)" }}>
          <h3 className="text-lg font-semibold" style={{ color: "var(--lk-text)" }}>Aktivitas Terkini</h3>
          {!currentTransactions.length ? (
            <p className="mt-3 text-sm" style={{ color: "var(--lk-text-muted)" }}>Belum ada transaksi pada bulan ini.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {currentTransactions.slice(0, 5).map((item) => (
                <div key={item.id} className="rounded-lg p-3 min-w-0 overflow-hidden" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium" style={{ color: "var(--lk-text)" }}>{getCategoryName(item.categories)}</p>
                      <p className="truncate text-sm" style={{ color: "var(--lk-text-muted)" }}>{item.note || "Tanpa catatan"}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold sm:hidden" style={{ color: item.type === "income" ? "var(--lk-income)" : "var(--lk-expense)" }}>
                        {item.type === "income" ? "+" : "-"}
                        <CurrencyAmount amountIDR={Number(item.amount)} absolute compact />
                      </p>
                      <p className="hidden font-semibold sm:block" style={{ color: item.type === "income" ? "var(--lk-income)" : "var(--lk-expense)" }}>
                        {item.type === "income" ? "+" : "-"}
                        <CurrencyAmount amountIDR={Number(item.amount)} absolute />
                      </p>
                    </div>
                  </div>
                  <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
                    <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>{formatDate(item.transaction_date)}</p>
                    <p className="shrink-0 text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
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



