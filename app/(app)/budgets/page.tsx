import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, Target } from "lucide-react";
import AppShell from "@/components/layout/app-shell";
import BudgetRowEditor from "@/components/budgets/budget-row-editor";
import CopyBudgetsButton from "@/components/budgets/copy-budgets-button";
import MonthFilter from "@/components/ui/month-filter";
import CurrencyAmount from "@/components/ui/currency-amount";
import { calculateBudgetPacing, type BudgetPaceStatus } from "@/lib/budgets/pacing";
import { isSystemRolloverCategory } from "@/lib/budgets/filter";
import { requireUser } from "@/lib/supabase/auth";
import { isRolloverTransaction } from "@/lib/transactions/rollover";
import { getCurrentDate, getCurrentMonth, getMonthRange, getPreviousMonth, isMonthValue } from "@/lib/utils/date";
import { formatDate, formatMonthLabel, formatRupiah } from "@/lib/utils/format";
import { getCategoryVisuals } from "@/lib/utils/icons";
import {
  copyPreviousMonthBudgetsAction,
  deleteBudgetAction,
  upsertBudgetAction,
} from "@/app/(app)/budgets/actions";

type BudgetsPageProps = {
  searchParams?: Promise<{
    month?: string;
  }>;
};

type BudgetRow = {
  id: string;
  category_id: string;
  month: string;
  amount: number;
};

type ExpenseCategory = {
  id: string;
  name: string;
  type: "expense";
  user_id: string | null;
  archived_at: string | null;
};

type BudgetCardModel = {
  category: ExpenseCategory;
  budget: BudgetRow | undefined;
  budgetAmount: number;
  spentAmount: number;
  remaining: number;
  usedPct: number;
};

function progressTone(percentage: number) {
  if (percentage >= 100) return "danger";
  if (percentage >= 75) return "warn";
  return "safe";
}

function getPaceBadgeInfo(status: BudgetPaceStatus) {
  switch (status) {
    case "over":
      return {
        label: "Melebihi anggaran",
        bg: "var(--lk-expense-bg)",
        color: "var(--lk-expense)",
      };
    case "ahead":
      return {
        label: "Lebih cepat dari laju",
        bg: "var(--lk-amber-bg)",
        color: "var(--lk-amber)",
      };
    case "warn":
      return {
        label: "Mendekati limit",
        bg: "var(--lk-amber-bg)",
        color: "var(--lk-amber)",
      };
    case "on_track":
      return {
        label: "Sesuai laju",
        bg: "var(--lk-income-bg)",
        color: "var(--lk-income)",
      };
    default:
      return {
        label: "Belum diset",
        bg: "var(--lk-surface-raised)",
        color: "var(--lk-text-muted)",
      };
  }
}

export default async function BudgetsPage({ searchParams }: BudgetsPageProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;
  const currentMonth = getCurrentMonth();
  const today = getCurrentDate();
  const selectedMonth = isMonthValue(params?.month ?? "") ? (params?.month as string) : currentMonth;
  const previousMonth = getPreviousMonth(selectedMonth);
  const { start, end } = getMonthRange(selectedMonth);

  const [categoriesResult, budgetsResult, previousBudgetsResult, expensesResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, type, user_id, archived_at")
      .or(`user_id.eq.${user.id},user_id.is.null`)
      .eq("type", "expense")
      .order("name", { ascending: true }),
    supabase
      .from("budgets")
      .select("id, category_id, month, amount")
      .eq("user_id", user.id)
      .eq("month", selectedMonth),
    supabase
      .from("budgets")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("month", previousMonth),
    supabase
      .from("transactions")
      .select("category_id, amount, note")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .gte("transaction_date", start)
      .lt("transaction_date", end),
  ]);

  if (categoriesResult.error) {
    throw new Error(`Gagal memuat kategori: ${categoriesResult.error.message}`);
  }
  if (budgetsResult.error) {
    throw new Error(`Gagal memuat anggaran: ${budgetsResult.error.message}`);
  }
  if (expensesResult.error) {
    throw new Error(`Gagal memuat pengeluaran: ${expensesResult.error.message}`);
  }

  const categories = (categoriesResult.data ?? []) as ExpenseCategory[];
  const activeCategories = categories.filter(
    (item) => !item.archived_at && !isSystemRolloverCategory(item.name),
  );
  const budgets = (budgetsResult.data ?? []) as BudgetRow[];
  const previousBudgetsCount = previousBudgetsResult.count ?? 0;
  const expenses = expensesResult.data ?? [];

  const budgetByCategory = new Map<string, BudgetRow>();
  budgets.forEach((item) => {
    budgetByCategory.set(item.category_id, item);
  });

  const spentByCategory = new Map<string, number>();
  let totalAllExpenses = 0;
  expenses.forEach((row) => {
    if (isRolloverTransaction(row.note)) return;
    const amount = Number(row.amount) || 0;
    totalAllExpenses += amount;
    const categoryId = row.category_id ?? "";
    if (!categoryId) return;
    spentByCategory.set(categoryId, (spentByCategory.get(categoryId) ?? 0) + amount);
  });

  const allCards: BudgetCardModel[] = activeCategories.map((category) => {
    const budget = budgetByCategory.get(category.id);
    const budgetAmount = Number(budget?.amount ?? 0);
    const spentAmount = spentByCategory.get(category.id) ?? 0;
    const remaining = budgetAmount - spentAmount;
    const usedPct = budgetAmount > 0 ? (spentAmount / budgetAmount) * 100 : 0;
    return {
      category,
      budget,
      budgetAmount,
      spentAmount,
      remaining,
      usedPct,
    };
  });

  const activeBudgetCards = allCards
    .filter((item) => item.budgetAmount > 0)
    .sort((a, b) => {
      if (b.usedPct !== a.usedPct) return b.usedPct - a.usedPct;
      if (b.spentAmount !== a.spentAmount) return b.spentAmount - a.spentAmount;
      return a.category.name.localeCompare(b.category.name, "id");
    });

  const unbudgetedWithSpendCards = allCards
    .filter((item) => item.budgetAmount === 0 && item.spentAmount > 0)
    .sort((a, b) => {
      if (b.spentAmount !== a.spentAmount) return b.spentAmount - a.spentAmount;
      return a.category.name.localeCompare(b.category.name, "id");
    });

  const unbudgetedUnusedCards = allCards
    .filter((item) => item.budgetAmount === 0 && item.spentAmount === 0)
    .sort((a, b) => a.category.name.localeCompare(b.category.name, "id"));

  const archivedBudgetCards = budgets
    .filter((budget) => !activeCategories.some((category) => category.id === budget.category_id))
    .map((budget) => {
      const archivedCategory = categories.find((category) => category.id === budget.category_id);
      const spentAmount = spentByCategory.get(budget.category_id) ?? 0;
      const budgetAmount = Number(budget.amount ?? 0);
      const remaining = budgetAmount - spentAmount;
      const usedPct = budgetAmount > 0 ? (spentAmount / budgetAmount) * 100 : 0;
      return {
        categoryName: archivedCategory?.name ?? "Kategori tidak ditemukan",
        archivedAt: archivedCategory?.archived_at ?? null,
        budgetAmount,
        spentAmount,
        remaining,
        usedPct,
      };
    });

  const totalBudget = activeBudgetCards.reduce((sum, item) => sum + item.budgetAmount, 0);
  const totalBudgetedSpent = activeBudgetCards.reduce((sum, item) => sum + item.spentAmount, 0);
  const totalUnbudgetedSpent = unbudgetedWithSpendCards.reduce((sum, item) => sum + item.spentAmount, 0);
  const categoriesOverBudget = activeBudgetCards.filter(
    (item) => item.spentAmount > item.budgetAmount,
  ).length;
  const hasAnyBudget = activeBudgetCards.length > 0;

  const pacing = calculateBudgetPacing({
    selectedMonth,
    currentMonth,
    today,
    totalBudget,
    totalSpent: totalBudgetedSpent,
  });
  const paceBadge = getPaceBadgeInfo(pacing.paceStatus);
  const globalBarClamped = Math.min(100, Math.max(0, pacing.spentPct));

  const renderCategoryRow = (item: BudgetCardModel, idx: number, total: number) => {
    const hasBudget = item.budgetAmount > 0;
    const tone = hasBudget ? progressTone(item.usedPct) : "neutral";
    const clampedPct = Math.min(100, Math.max(0, item.usedPct));
    const isDanger = tone === "danger";
    const isWarn = tone === "warn";
    const visuals = getCategoryVisuals(item.category.name, "expense", 16);

    return (
      <details
        key={item.category.id}
        className="group transition-colors"
        style={{
          borderBottom: idx < total - 1 ? "1px solid var(--lk-border)" : "none",
          borderLeft: isDanger
            ? "3px solid var(--lk-expense)"
            : isWarn
              ? "3px solid var(--lk-amber)"
              : "3px solid transparent",
        }}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3.5 sm:p-4 outline-none hover:bg-[var(--lk-surface-hover)] [&::-webkit-details-marker]:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visuals.bg}`}>
              {visuals.icon}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <h3
                    className="truncate text-sm font-medium"
                    style={{ color: isDanger ? "var(--lk-expense)" : "var(--lk-text)" }}
                  >
                    {item.category.name}
                  </h3>
                  {hasBudget && (isDanger || isWarn) ? (
                    <span
                      className="hidden sm:inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: isDanger ? "var(--lk-expense-bg)" : "var(--lk-amber-bg)",
                        color: isDanger ? "var(--lk-expense)" : "var(--lk-amber)",
                      }}
                    >
                      {isDanger ? "Melebihi" : "Waspada"}
                    </span>
                  ) : null}
                </div>

                {hasBudget ? (
                  <span
                    className="shrink-0 text-xs sm:text-sm figure"
                    style={{
                      color: isDanger
                        ? "var(--lk-expense)"
                        : isWarn
                          ? "var(--lk-amber)"
                          : "var(--lk-text)",
                    }}
                  >
                    {Math.round(item.usedPct)}%
                  </span>
                ) : (
                  <span className="shrink-0 text-xs font-medium" style={{ color: "var(--lk-primary-light)" }}>
                    Pasang limit
                  </span>
                )}
              </div>

              {hasBudget ? (
                <>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--lk-surface-raised)" }}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${clampedPct}%`,
                        backgroundColor: isDanger
                          ? "var(--lk-expense)"
                          : isWarn
                            ? "var(--lk-amber)"
                            : "var(--lk-primary)",
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs figure" style={{ color: "var(--lk-text-muted)" }}>
                    <span>
                      <CurrencyAmount amountIDR={item.spentAmount} /> /{" "}
                      <CurrencyAmount amountIDR={item.budgetAmount} />
                    </span>
                    <span
                      style={{
                        color: item.remaining >= 0 ? "var(--lk-income)" : "var(--lk-expense)",
                      }}
                    >
                      {item.remaining >= 0 ? "Sisa " : "Lewat "}
                      <CurrencyAmount amountIDR={Math.abs(item.remaining)} />
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-xs figure" style={{ color: "var(--lk-text-muted)" }}>
                  {item.spentAmount > 0 ? (
                    <>
                      Terpakai bulan ini: <CurrencyAmount amountIDR={item.spentAmount} />
                    </>
                  ) : (
                    "Belum ada batas anggaran"
                  )}
                </p>
              )}
            </div>
          </div>

          <ChevronRight
            size={17}
            className="shrink-0 transition-transform duration-150 group-open:rotate-90"
            style={{ color: "var(--lk-text-faint)" }}
          />
        </summary>

        <BudgetRowEditor
          categoryId={item.category.id}
          categoryName={item.category.name}
          month={selectedMonth}
          budgetId={item.budget?.id}
          budgetAmount={item.budgetAmount}
          spentAmount={item.spentAmount}
          remaining={item.remaining}
          upsertAction={upsertBudgetAction}
          deleteAction={deleteBudgetAction}
        />
      </details>
    );
  };

  return (
    <AppShell
      className="journal-dashboard"
      activeNav="budgets"
      month={selectedMonth}
      maxWidth="7xl"
      eyebrow="Rencana pengeluaran"
      heroIcon={<Target size={19} />}
      title="Anggaran"
      description="Atur limit pengeluaran per kategori agar arus kas tetap sehat"
      headerActionsClassName="md:flex-nowrap"
      headerActions={
        <div className="flex items-center gap-2">
          <Suspense fallback={<div className="h-9 w-[170px] animate-pulse rounded-xl bg-[var(--lk-surface-raised)]" />}>
            <MonthFilter
              selectedMonth={selectedMonth}
              compact
              showCalendarIcon
              className="min-w-[170px]"
              buttonClassName="btn-secondary h-9 w-full min-w-0 justify-between gap-2 rounded-xl px-3 text-[13px] font-medium transition-colors duration-150"
            />
          </Suspense>
          {previousBudgetsCount > 0 ? (
            <CopyBudgetsButton
              month={selectedMonth}
              label={hasAnyBudget ? "Lengkapi bulan lalu" : "Salin bulan lalu"}
              action={copyPreviousMonthBudgetsAction}
              className="btn-secondary h-9 rounded-xl px-3.5 text-xs font-medium gap-1.5"
            />
          ) : null}
        </div>
      }
      mobileActions={
        <div className="flex items-center gap-2">
          <Suspense fallback={<div className="h-10 w-full animate-pulse rounded-md bg-[var(--lk-surface-raised)]" />}>
            <MonthFilter selectedMonth={selectedMonth} compact className="flex-1 min-w-0" />
          </Suspense>
          {previousBudgetsCount > 0 ? (
            <CopyBudgetsButton
              month={selectedMonth}
              label={hasAnyBudget ? "Lengkapi" : "Salin"}
              action={copyPreviousMonthBudgetsAction}
              className="btn-secondary h-10 shrink-0 px-3 text-xs font-medium gap-1.5"
            />
          ) : null}
        </div>
      }
    >
      {!activeCategories.length ? (
        <section
          className="rounded-xl border border-dashed p-6 text-center"
          style={{ borderColor: "var(--lk-border-strong)", backgroundColor: "var(--lk-surface)" }}
        >
          <h2 className="text-base font-medium" style={{ color: "var(--lk-text)" }}>
            Belum ada kategori pengeluaran
          </h2>
          <p className="mt-2 text-sm max-w-md mx-auto" style={{ color: "var(--lk-text-muted)" }}>
            Buat kategori pengeluaran dulu agar kamu bisa memasang target limit pengeluaran per kategori.
          </p>
          <div className="mt-5">
            <Link href="/categories" className="btn-secondary inline-flex px-5 py-2.5 rounded-lg text-sm font-medium">
              Buka halaman kategori
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {/* 2-Part Forest Ledger Hero Pacing Row — matches Stitch V2 */}
          {hasAnyBudget ? (
            <section
              className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch"
              aria-label="Ringkasan anggaran bulanan"
            >
              {/* Left 7 cols: Deep Forest Emerald Hero Budget Pacing Card */}
              <article className="lk-hero-balance lg:col-span-7 flex flex-col justify-between">
                <div
                  className="pointer-events-none absolute -right-12 -top-14 h-44 w-44 rounded-full opacity-20 blur-2xl"
                  style={{ background: "radial-gradient(circle, #6ee7b7 0%, transparent 70%)" }}
                  aria-hidden="true"
                />

                <div className="relative z-10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--lk-hero-muted)" }}>
                      Total anggaran terpakai
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs"
                      style={{
                        backgroundColor:
                          pacing.paceStatus === "over"
                            ? "rgba(239, 91, 97, 0.22)"
                            : pacing.paceStatus === "warn" || pacing.paceStatus === "ahead"
                              ? "rgba(252, 211, 77, 0.18)"
                              : "rgba(142, 248, 190, 0.16)",
                        color:
                          pacing.paceStatus === "over"
                            ? "#fecaca"
                            : pacing.paceStatus === "warn" || pacing.paceStatus === "ahead"
                              ? "#fde68a"
                              : "var(--lk-hero-accent)",
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor:
                            pacing.paceStatus === "over"
                              ? "#f87171"
                              : pacing.paceStatus === "warn" || pacing.paceStatus === "ahead"
                                ? "#fcd34d"
                                : "var(--lk-hero-accent)",
                        }}
                      />
                      {paceBadge.label}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-baseline gap-2.5">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight text-white figure">
                      <CurrencyAmount amountIDR={totalBudgetedSpent} />
                    </span>
                    <span className="text-xs sm:text-sm figure" style={{ color: "var(--lk-hero-muted)" }}>
                      dari <CurrencyAmount amountIDR={totalBudget} /> ({Math.round(pacing.spentPct)}%)
                    </span>
                  </div>

                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-black/25 p-[1px]">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${globalBarClamped}%`,
                        backgroundColor:
                          pacing.paceStatus === "over"
                            ? "#f87171"
                            : pacing.paceStatus === "warn" || pacing.paceStatus === "ahead"
                              ? "#fcd34d"
                              : "#6ee7b7",
                      }}
                    />
                  </div>
                </div>

                <div
                  className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 px-3.5 py-2.5 text-xs backdrop-blur-xs"
                  style={{ backgroundColor: "var(--lk-hero-glass)" }}
                >
                  <span style={{ color: "var(--lk-hero-muted)" }}>
                    {pacing.isCurrentMonth
                      ? `Hari ke-${pacing.elapsedDays} dari ${pacing.daysInMonth} (${pacing.timeElapsedPct}%)`
                      : pacing.isPastMonth
                        ? `Periode ${formatMonthLabel(selectedMonth)} selesai`
                        : `Rencana bulan mendatang (${pacing.daysInMonth} hari)`}
                  </span>
                  {pacing.dailySafeAllowance > 0 && !pacing.isPastMonth ? (
                    <span className="figure font-semibold text-white whitespace-nowrap">
                      Batas aman ~{formatRupiah(pacing.dailySafeAllowance)}/hari ({pacing.remainingDays}h)
                    </span>
                  ) : pacing.remainingBudget < 0 ? (
                    <span className="figure font-semibold whitespace-nowrap" style={{ color: "#fecaca" }}>
                      Lewat {formatRupiah(Math.abs(pacing.remainingBudget))}
                    </span>
                  ) : null}
                </div>
              </article>

              {/* Right 5 cols: Ringkasan Alokasi Card */}
              <article className="section-card lg:col-span-5 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
                    Ringkasan alokasi
                  </h2>
                  <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium" style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}>
                    {formatMonthLabel(selectedMonth)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="min-w-0 rounded-xl p-3" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
                    <p className="text-[11px] font-medium truncate" style={{ color: "var(--lk-text-faint)" }}>
                      Sisa batas
                    </p>
                    <p
                      className="mt-1 text-sm sm:text-base font-bold figure whitespace-nowrap truncate"
                      style={{ color: pacing.remainingBudget >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}
                    >
                      <CurrencyAmount amountIDR={pacing.remainingBudget} />
                    </p>
                  </div>

                  <div className="min-w-0 rounded-xl p-3" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
                    <p className="text-[11px] font-medium truncate" style={{ color: "var(--lk-text-faint)" }}>
                      Pos aktif
                    </p>
                    <p className="mt-1 text-sm sm:text-base font-bold figure whitespace-nowrap" style={{ color: "var(--lk-text)" }}>
                      {activeBudgetCards.length}{" "}
                      <span className="text-xs font-normal" style={{ color: "var(--lk-text-faint)" }}>
                        /{activeCategories.length}
                      </span>
                    </p>
                  </div>

                  <div className="min-w-0 rounded-xl p-3" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
                    <p className="text-[11px] font-medium truncate" style={{ color: "var(--lk-text-faint)" }}>
                      Overbudget
                    </p>
                    <p
                      className="mt-1 text-sm sm:text-base font-bold figure whitespace-nowrap"
                      style={{ color: categoriesOverBudget > 0 ? "var(--lk-expense)" : "var(--lk-income)" }}
                    >
                      {categoriesOverBudget}{" "}
                      <span className="text-xs font-normal" style={{ color: "var(--lk-text-faint)" }}>
                        pos
                      </span>
                    </p>
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                  style={{ backgroundColor: "var(--lk-surface-raised)", color: "var(--lk-text-muted)" }}
                >
                  <span>
                    {totalUnbudgetedSpent > 0
                      ? "Pengeluaran di luar pos anggaran"
                      : "Semua pengeluaran tercatat dalam pos"}
                  </span>
                  {totalUnbudgetedSpent > 0 ? (
                    <span className="figure font-semibold" style={{ color: "var(--lk-text)" }}>
                      <CurrencyAmount amountIDR={totalUnbudgetedSpent} />
                    </span>
                  ) : null}
                </div>
              </article>
            </section>
          ) : (
            /* Empty Budget Banner — still shows existing month expense context + copy action */
            <section
              className="rounded-xl border p-4 sm:p-5"
              style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <h2 className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                    Belum ada anggaran tersimpan untuk {formatMonthLabel(selectedMonth)}
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--lk-text-muted)" }}>
                    {totalAllExpenses > 0 ? (
                      <>
                        Pengeluaran tercatat bulan ini:{" "}
                        <strong className="figure font-medium" style={{ color: "var(--lk-text)" }}>
                          <CurrencyAmount amountIDR={totalAllExpenses} />
                        </strong>
                        . Ketuk salah satu kategori di bawah untuk memasang limitnya.
                      </>
                    ) : previousBudgetsCount > 0 ? (
                      "Salin batas anggaran dari bulan lalu agar lebih cepat, atau atur manual tiap kategori di bawah."
                    ) : (
                      "Ketuk kategori di bawah untuk memasang batas pengeluaran bulanan agar pemakaianmu terpantau otomatis."
                    )}
                  </p>
                </div>

                {previousBudgetsCount > 0 ? (
                  <CopyBudgetsButton
                    month={selectedMonth}
                    label={`Salin dari ${formatMonthLabel(previousMonth)} (${previousBudgetsCount})`}
                    action={copyPreviousMonthBudgetsAction}
                    className="btn-primary h-10 w-full sm:w-auto px-4 text-xs font-medium gap-2 shrink-0"
                  />
                ) : null}
              </div>
            </section>
          )}

          {/* Section 1: Active Budgets */}
          {activeBudgetCards.length > 0 ? (
            <section aria-labelledby="active-budgets-title">
              <div className="mb-2.5 px-1 flex items-center justify-between gap-2">
                <div>
                  <h2 id="active-budgets-title" className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                    Anggaran aktif ({activeBudgetCards.length})
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                    Ketuk kategori untuk ubah limit atau lihat rincian pemakaian.
                  </p>
                </div>
              </div>
              <div
                className="overflow-hidden rounded-xl border"
                style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
              >
                {activeBudgetCards.map((item, idx) =>
                  renderCategoryRow(item, idx, activeBudgetCards.length),
                )}
              </div>
            </section>
          ) : null}

          {/* Section 2: Unbudgeted with Spending (priority visibility without red alarm) */}
          {unbudgetedWithSpendCards.length > 0 ? (
            <section aria-labelledby="unbudgeted-spent-title">
              <div className="mb-2.5 px-1 flex items-center justify-between gap-2">
                <div>
                  <h2 id="unbudgeted-spent-title" className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                    Pengeluaran belum dianggarkan ({unbudgetedWithSpendCards.length})
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                    Sudah ada transaksi bulan ini namun belum memiliki target batas bulanan.
                  </p>
                </div>
                <span className="shrink-0 text-xs figure" style={{ color: "var(--lk-text-muted)" }}>
                  <CurrencyAmount amountIDR={totalUnbudgetedSpent} />
                </span>
              </div>
              <div
                className="overflow-hidden rounded-xl border"
                style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
              >
                {unbudgetedWithSpendCards.map((item, idx) =>
                  renderCategoryRow(item, idx, unbudgetedWithSpendCards.length),
                )}
              </div>
            </section>
          ) : null}

          {/* Section 3: Unbudgeted Zero-Spend Categories (collapsible if user already has budgets/spending) */}
          {unbudgetedUnusedCards.length > 0 ? (
            <section aria-labelledby="unbudgeted-empty-title">
              {hasAnyBudget || unbudgetedWithSpendCards.length > 0 ? (
                <details
                  className="group/unused overflow-hidden rounded-xl border"
                  style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 outline-none hover:bg-[var(--lk-surface-hover)] [&::-webkit-details-marker]:hidden">
                    <div className="min-w-0">
                      <h2 id="unbudgeted-empty-title" className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                        Kategori lain tanpa pengeluaran ({unbudgetedUnusedCards.length})
                      </h2>
                      <p className="text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                        Buka untuk menetapkan batas anggaran kategori ini sejak awal.
                      </p>
                    </div>
                    <ChevronRight
                      size={17}
                      className="shrink-0 transition-transform duration-150 group-open/unused:rotate-90"
                      style={{ color: "var(--lk-text-faint)" }}
                    />
                  </summary>
                  <div className="border-t" style={{ borderColor: "var(--lk-border)" }}>
                    {unbudgetedUnusedCards.map((item, idx) =>
                      renderCategoryRow(item, idx, unbudgetedUnusedCards.length),
                    )}
                  </div>
                </details>
              ) : (
                <div>
                  <div className="mb-2.5 px-1">
                    <h2 id="unbudgeted-empty-title" className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                      Kategori pengeluaran ({unbudgetedUnusedCards.length})
                    </h2>
                    <p className="text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                      Ketuk kategori untuk memasang batas nominal anggaran.
                    </p>
                  </div>
                  <div
                    className="overflow-hidden rounded-xl border"
                    style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
                  >
                    {unbudgetedUnusedCards.map((item, idx) =>
                      renderCategoryRow(item, idx, unbudgetedUnusedCards.length),
                    )}
                  </div>
                </div>
              )}
            </section>
          ) : null}

          {/* Archived Budgets */}
          {archivedBudgetCards.length ? (
            <section>
              <div className="mb-2.5 px-1">
                <h3 className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                  Anggaran kategori arsip
                </h3>
                <p className="mt-0.5 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  Data lama tetap ditampilkan agar riwayat pengeluaran tetap terbaca.
                </p>
              </div>
              <div
                className="overflow-hidden rounded-xl border divide-y"
                style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
              >
                {archivedBudgetCards.map((item, index) => (
                  <div key={`${item.categoryName}-${index}`} className="flex flex-col gap-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-sm" style={{ color: "var(--lk-text)" }}>
                        {item.categoryName}
                      </p>
                      <span className="chip-neutral">Arsip</span>
                    </div>
                    <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>
                      {item.archivedAt ? `Diarsipkan: ${formatDate(item.archivedAt)}` : "Kategori sudah tidak aktif"}
                    </p>
                    <div
                      className="mt-1 grid grid-cols-2 gap-4 rounded-lg border p-3"
                      style={{ backgroundColor: "var(--lk-bg)", borderColor: "var(--lk-border)" }}
                    >
                      <div>
                        <span className="block text-xs font-medium mb-0.5" style={{ color: "var(--lk-text-muted)" }}>
                          Anggaran
                        </span>
                        <span className="figure" style={{ color: "var(--lk-text)" }}>
                          {item.budgetAmount > 0 ? <CurrencyAmount amountIDR={item.budgetAmount} /> : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-medium mb-0.5" style={{ color: "var(--lk-text-muted)" }}>
                          Terpakai
                        </span>
                        <span className="figure" style={{ color: "var(--lk-text)" }}>
                          <CurrencyAmount amountIDR={item.spentAmount} />
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}
