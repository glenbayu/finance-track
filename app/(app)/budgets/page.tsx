import Link from "next/link";
import BudgetAmountInput from "@/components/budgets/budget-amount-input";
import AppShell from "@/components/layout/app-shell";
import SubmitButton from "@/components/ui/submit-button";
import ConfirmSubmitButton from "@/components/ui/confirm-submit-button";
import MonthFilter from "@/components/ui/month-filter";
import CurrencyAmount from "@/components/ui/currency-amount";
import { getCurrentMonth, getMonthRange, getPreviousMonth, isMonthValue } from "@/lib/utils/date";
import { formatDate, formatMonthLabel } from "@/lib/utils/format";
import { requireUser } from "@/lib/supabase/auth";
import { isRolloverTransaction } from "@/lib/transactions/rollover";
import { isSystemRolloverCategory } from "@/lib/budgets/filter";
import { getCategoryVisuals } from "@/lib/utils/icons";
import {
  copyPreviousMonthBudgets,
  deleteBudget,
  upsertBudget,
} from "@/app/(app)/budgets/actions";
import { Suspense } from "react";
import { Copy, Target } from "lucide-react";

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

function progressTone(percentage: number) {
  if (percentage >= 100) return "danger";
  if (percentage >= 70) return "warn";
  return "safe";
}

export default async function BudgetsPage({ searchParams }: BudgetsPageProps) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;
  const selectedMonth = isMonthValue(params?.month ?? "") ? (params?.month as string) : getCurrentMonth();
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
    throw new Error(`Gagal memuat budgets: ${budgetsResult.error.message}`);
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
  expenses.forEach((row) => {
    if (isRolloverTransaction(row.note)) return;
    const categoryId = row.category_id ?? "";
    if (!categoryId) return;
    spentByCategory.set(categoryId, (spentByCategory.get(categoryId) ?? 0) + Number(row.amount));
  });

  const budgetCards = activeCategories
    .map((category) => {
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
    })
    .sort((a, b) => {
      // 1. Categories with active budgets first (highest usage first)
      if (a.budgetAmount > 0 && b.budgetAmount === 0) return -1;
      if (a.budgetAmount === 0 && b.budgetAmount > 0) return 1;
      if (a.budgetAmount > 0 && b.budgetAmount > 0) return b.usedPct - a.usedPct;
      // 2. Unbudgeted categories with existing spending next (highest spend first)
      if (a.spentAmount > 0 && b.spentAmount === 0) return -1;
      if (a.spentAmount === 0 && b.spentAmount > 0) return 1;
      if (a.spentAmount > 0 && b.spentAmount > 0) return b.spentAmount - a.spentAmount;
      // 3. Remaining alphabetically
      return a.category.name.localeCompare(b.category.name, "id");
    });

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

  const totalBudget = budgetCards.reduce((sum, item) => sum + item.budgetAmount, 0);
  const totalSpent = budgetCards.reduce((sum, item) => sum + item.spentAmount, 0);
  const remainingBudget = totalBudget - totalSpent;
  const categoriesOverBudget = budgetCards.filter(
    (item) => item.budgetAmount > 0 && item.spentAmount > item.budgetAmount,
  ).length;
  const hasAnyBudget = budgets.length > 0;

  return (
    <AppShell
      className="journal-dashboard"
      activeNav="budgets"
      month={selectedMonth}
      maxWidth="7xl"
      eyebrow="Rencana Pengeluaran"
      heroIcon={<Target size={19} strokeWidth={2.2} />}
      title="Anggaran"
      description="Atur limit pengeluaran per kategori agar cashflow tetap sehat."
      headerActionsClassName="md:flex-nowrap"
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
      {!activeCategories.length ? (
        <section className="rounded-2xl border p-8 text-center" style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}>
          <h2 className="text-lg font-bold" style={{ color: "var(--lk-text)" }}>Belum ada kategori pengeluaran</h2>
          <p className="mt-2 text-sm max-w-md mx-auto" style={{ color: "var(--lk-text-muted)" }}>
            Buat kategori pengeluaran dulu agar kamu bisa memasang target limit pengeluaran per kategori.
          </p>
          <div className="mt-5">
            <Link href="/categories" className="btn-primary inline-flex px-5 py-2.5 rounded-xl text-sm font-semibold">
              Buka Halaman Kategori
            </Link>
          </div>
        </section>
      ) : (
        <>
          {hasAnyBudget && (
            <section className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
              <article
                className="p-4 rounded-2xl border shadow-xs flex flex-col justify-between"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Anggaran</p>
                <p className="mt-2 text-lg sm:text-2xl font-bold tracking-tight tabular-nums" style={{ color: "var(--lk-text)" }}>
                  <CurrencyAmount amountIDR={totalBudget} />
                </p>
              </article>
              <article
                className="p-4 rounded-2xl border shadow-xs flex flex-col justify-between"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Terpakai</p>
                <p className="mt-2 text-lg sm:text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400 tabular-nums">
                  <CurrencyAmount amountIDR={totalSpent} />
                </p>
              </article>
              <article
                className="p-4 rounded-2xl border shadow-xs flex flex-col justify-between"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Sisa Anggaran</p>
                <p className={`mt-2 text-lg sm:text-2xl font-bold tracking-tight tabular-nums ${remainingBudget >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  <CurrencyAmount amountIDR={remainingBudget} />
                </p>
              </article>
              <article
                className="p-4 rounded-2xl border shadow-xs flex flex-col justify-between"
                style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Over-Budget</p>
                <p className={`mt-2 text-lg sm:text-2xl font-bold tracking-tight tabular-nums ${categoriesOverBudget > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                  {categoriesOverBudget} <span className="text-xs sm:text-sm font-normal text-slate-500">kategori</span>
                </p>
              </article>
            </section>
          )}

          {!hasAnyBudget && (
            <section className="rounded-2xl p-5 sm:p-6 border shadow-xs" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}>
                    <Target size={22} />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold" style={{ color: "var(--lk-text)" }}>
                      Belum Ada Anggaran Tersimpan untuk {formatMonthLabel(selectedMonth)}
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                      {previousBudgetsCount > 0
                        ? "Pilih kategori di bawah untuk menetapkan batas pengeluaran, atau salin dari bulan lalu agar lebih cepat."
                        : "Pilih kategori di bawah untuk menetapkan batas pengeluaran agar pemakaianmu terpantau otomatis."}
                    </p>
                  </div>
                </div>
                {previousBudgetsCount > 0 && (
                  <form action={copyPreviousMonthBudgets} className="shrink-0 w-full sm:w-auto">
                    <input type="hidden" name="month" value={selectedMonth} />
                    <SubmitButton
                      className="btn-primary w-full sm:w-auto h-10 px-4 text-xs font-semibold gap-2"
                      pendingText="Menyalin..."
                    >
                      <Copy size={14} />
                      Salin dari {formatMonthLabel(previousMonth)} ({previousBudgetsCount})
                    </SubmitButton>
                  </form>
                )}
              </div>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl p-3 text-center" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <p className="text-lg font-bold mb-0.5" style={{ color: "var(--lk-primary-light)" }}>1</p>
                  <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>Pilih kategori</p>
                </div>
                <div className="rounded-xl p-3 text-center" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <p className="text-lg font-bold mb-0.5" style={{ color: "var(--lk-primary-light)" }}>2</p>
                  <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>Isi nominal limit</p>
                </div>
                <div className="rounded-xl p-3 text-center" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                  <p className="text-lg font-bold mb-0.5" style={{ color: "var(--lk-primary-light)" }}>3</p>
                  <p className="text-xs" style={{ color: "var(--lk-text-muted)" }}>Klik Simpan</p>
                </div>
              </div>
            </section>
          )}

          <section className="mt-6">
            <div className="mb-3 px-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold" style={{ color: "var(--lk-text)" }}>Daftar Anggaran per Kategori</h2>
                <p className="text-xs mt-0.5" style={{ color: "var(--lk-text-muted)" }}>
                  Klik kategori untuk melihat rincian pemakaian atau mengatur batas nominal anggaran.
                </p>
              </div>
              {hasAnyBudget && previousBudgetsCount > 0 && (
                <form action={copyPreviousMonthBudgets} className="shrink-0">
                  <input type="hidden" name="month" value={selectedMonth} />
                  <SubmitButton
                    className="btn-secondary h-9 px-3.5 text-xs font-semibold gap-1.5"
                    pendingText="Menyalin..."
                  >
                    <Copy size={13} />
                    Lengkapi dari {formatMonthLabel(previousMonth)}
                  </SubmitButton>
                </form>
              )}
            </div>
            <div className="overflow-hidden rounded-2xl border shadow-xs" style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}>
              {budgetCards.map((item) => {
                const tone = progressTone(item.usedPct);
                const clampedPct = Math.min(100, Math.max(0, item.usedPct));
                const isDanger = tone === "danger";
                const visuals = getCategoryVisuals(item.category.name, "expense", 16);

                return (
                  <details
                    key={item.category.id}
                    className="group hover-bg-surface-hover transition-colors"
                    style={{
                      borderBottom: "1px solid var(--lk-border)",
                      backgroundColor: isDanger ? "var(--lk-expense-dim)" : "transparent",
                    }}
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between p-4 outline-none [&::-webkit-details-marker]:hidden">
                      <div className="flex w-full items-center justify-between gap-3 pr-3">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${visuals.bg}`}>
                            {visuals.icon}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-[15px] font-semibold" style={{ color: isDanger ? "var(--lk-expense)" : "var(--lk-text)" }}>
                              {item.category.name}
                            </h3>
                            <p className="text-xs mt-0.5 tabular-nums" style={{ color: "var(--lk-text-muted)" }}>
                              {item.budgetAmount > 0 ? (
                                <>
                                  <CurrencyAmount amountIDR={item.spentAmount} /> terpakai dari{" "}
                                  <CurrencyAmount amountIDR={item.budgetAmount} />
                                </>
                              ) : item.spentAmount > 0 ? (
                                <>
                                  Belum diset &bull;{" "}
                                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                                    Terpakai <CurrencyAmount amountIDR={item.spentAmount} />
                                  </span>
                                </>
                              ) : (
                                "Belum diset"
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          {item.budgetAmount > 0 ? (
                            <div className="flex flex-col items-end">
                              <span className="text-[13px] font-bold tabular-nums" style={{ color: isDanger ? "var(--lk-expense)" : "var(--lk-text)" }}>
                                {Math.round(item.usedPct)}%
                              </span>
                              <div className="w-16 h-1.5 mt-1 overflow-hidden rounded-full" style={{ backgroundColor: "var(--lk-border)" }}>
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${isDanger ? "animate-pulse" : ""}`}
                                  style={{
                                    width: `${clampedPct}%`,
                                    backgroundColor: isDanger
                                      ? "var(--lk-expense)"
                                      : tone === "warn"
                                        ? "#f59e0b"
                                        : "var(--lk-income)",
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span
                              className="text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors group-hover:opacity-90"
                              style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}
                            >
                              + Atur Anggaran
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="transition-transform group-open:rotate-90 shrink-0" style={{ color: "var(--lk-text-muted)" }}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
                      </div>
                    </summary>

                    {/* Expanded Content */}
                    <div
                      className="mx-4 mb-4 mt-1 rounded-xl px-4 pb-4 pt-3"
                      style={{
                        backgroundColor: isDanger ? "var(--lk-expense-dim)" : "var(--lk-bg)",
                        borderTop: "1px solid var(--lk-border)",
                      }}
                    >
                      <div className="grid grid-cols-3 gap-2 text-center text-sm mb-4 rounded-lg py-2.5" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }}>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wider mb-0.5" style={{ color: "var(--lk-text-muted)" }}>Anggaran</p>
                          <p className="font-semibold tabular-nums" style={{ color: "var(--lk-text)" }}>
                            {item.budgetAmount > 0 ? <CurrencyAmount amountIDR={item.budgetAmount} /> : "-"}
                          </p>
                        </div>
                        <div style={{ borderLeft: "1px solid var(--lk-border)", borderRight: "1px solid var(--lk-border)" }}>
                          <p className="text-[11px] font-medium uppercase tracking-wider mb-0.5" style={{ color: "var(--lk-text-muted)" }}>Terpakai</p>
                          <p className="font-semibold tabular-nums" style={{ color: "var(--lk-expense)" }}>
                            <CurrencyAmount amountIDR={item.spentAmount} />
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wider mb-0.5" style={{ color: "var(--lk-text-muted)" }}>Sisa</p>
                          <p className="font-semibold tabular-nums" style={{ color: item.remaining >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}>
                            {item.budgetAmount > 0 ? <CurrencyAmount amountIDR={item.remaining} /> : "-"}
                          </p>
                        </div>
                      </div>

                      <form action={upsertBudget} className="grid gap-3 sm:grid-cols-[1fr_auto]">
                        <div>
                          <input type="hidden" name="category_id" value={item.category.id} />
                          <input type="hidden" name="month" value={selectedMonth} />
                          {item.budget ? <input type="hidden" name="budget_id" value={item.budget.id} /> : null}
                          <BudgetAmountInput
                            defaultValue={item.budgetAmount}
                            className="input-base w-full px-4 py-2.5 text-[15px]"
                            placeholder="Nominal budget"
                          />
                        </div>
                        <div className="flex gap-2">
                          <SubmitButton className="btn-primary h-11 px-5 rounded-md font-semibold" pendingText="...">
                            {item.budget ? "Update" : "Simpan"}
                          </SubmitButton>

                          {item.budget && (
                            <ConfirmSubmitButton
                              title="Hapus anggaran?"
                              description="Batas anggaran kategori untuk bulan ini akan dihapus. Transaksi tidak ikut dihapus."
                              formAction={deleteBudget}
                              className="inline-flex h-11 items-center justify-center rounded-md px-4 text-sm font-semibold transition-colors hover:opacity-80"
                              style={{ backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)" }}
                            >
                              Hapus
                            </ConfirmSubmitButton>
                          )}
                        </div>
                      </form>
                    </div>
                  </details>
                );
              })}
            </div>
          </section>

          {archivedBudgetCards.length ? (
            <section className="mt-6">
              <div className="mb-3 px-4">
                <h3 className="text-[15px] font-semibold" style={{ color: "var(--lk-text)" }}>Anggaran Kategori Arsip</h3>
                <p className="mt-0.5 text-xs" style={{ color: "var(--lk-text-muted)" }}>
                  Data lama tetap ditampilkan agar riwayat pengeluaran tetap terbaca.
                </p>
              </div>
              <div className="overflow-hidden rounded-2xl shadow-xs" style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}>
                {archivedBudgetCards.map((item, index) => (
                  <div key={`${item.categoryName}-${index}`} className="flex flex-col gap-2 p-4 hover-bg-surface-hover" style={{ borderBottom: "1px solid var(--lk-border)" }}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-[15px]" style={{ color: "var(--lk-text)" }}>
                        {item.categoryName}
                      </p>
                      <span className="chip-neutral">Arsip</span>
                    </div>
                    <p className="text-[11px]" style={{ color: "var(--lk-text-muted)" }}>
                      {item.archivedAt ? `Diarsipkan: ${formatDate(item.archivedAt)}` : "Kategori sudah tidak aktif"}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-4 rounded-lg p-3 shadow-xs" style={{ backgroundColor: "var(--lk-surface)", border: "1px solid var(--lk-border)" }}>
                      <div>
                        <span className="block text-[11px] font-medium uppercase tracking-wider mb-0.5" style={{ color: "var(--lk-text-muted)" }}>Budget</span>
                        <span className="font-semibold tabular-nums" style={{ color: "var(--lk-text)" }}>
                          {item.budgetAmount > 0 ? <CurrencyAmount amountIDR={item.budgetAmount} /> : "-"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] font-medium uppercase tracking-wider mb-0.5" style={{ color: "var(--lk-text-muted)" }}>Terpakai</span>
                        <span className="font-semibold tabular-nums" style={{ color: "var(--lk-expense)" }}>
                          <CurrencyAmount amountIDR={item.spentAmount} />
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </AppShell>
  );
}
