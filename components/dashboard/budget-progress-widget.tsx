"use client";

import Link from "next/link";
import { ChevronRight, Target } from "lucide-react";
import MaskedCurrencyAmount from "@/components/ui/masked-currency-amount";
import { getCategoryVisuals } from "@/lib/utils/icons";
import type { DashboardBudgetSummary } from "@/lib/budgets/summary";

type BudgetProgressWidgetProps = {
  summary: DashboardBudgetSummary;
  selectedMonth: string;
  monthLabel: string;
};

function getBarColor(tone: "safe" | "warn" | "danger") {
  if (tone === "danger") return "var(--lk-expense)";
  if (tone === "warn") return "#f59e0b";
  return "var(--lk-income)";
}

function getBadgeClasses(tone: "safe" | "warn" | "danger") {
  if (tone === "danger") {
    return "bg-rose-500/12 text-rose-700 dark:text-rose-300";
  }
  if (tone === "warn") {
    return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  return "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
}

export default function BudgetProgressWidget({
  summary,
  selectedMonth,
  monthLabel,
}: BudgetProgressWidgetProps) {
  const budgetHref = `/budgets?month=${encodeURIComponent(selectedMonth)}`;
  const hasBudgets = summary.items.length > 0;
  const visibleItems = summary.items.slice(0, 4);
  const hiddenCount = Math.max(0, summary.items.length - visibleItems.length);
  const overallClamped = Math.min(100, Math.max(0, summary.overallPct));

  return (
    <div className="section-card flex h-full flex-col justify-between">
      <div>
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}
            >
              <Target size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold" style={{ color: "var(--lk-text)" }}>
                Progress Anggaran
              </h2>
              <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>
                Realisasi limit bulan {monthLabel}
              </p>
            </div>
          </div>

          <Link
            href={budgetHref}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold hover:underline underline-offset-4"
            style={{ color: "var(--lk-primary-light)" }}
          >
            {hasBudgets ? "Kelola" : "Atur"}
            <ChevronRight size={14} />
          </Link>
        </div>

        {!hasBudgets ? (
          <div
            className="rounded-xl border border-dashed p-5 text-center"
            style={{ borderColor: "var(--lk-border-strong)", backgroundColor: "var(--lk-bg)" }}
          >
            <p className="text-sm font-semibold" style={{ color: "var(--lk-text)" }}>
              Belum ada anggaran bulan ini
            </p>
            <p className="mx-auto mt-1 max-w-xs text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Pasang target pengeluaran per kategori agar pemakaian bulananmu terpantau langsung di Ringkasan.
            </p>
            <Link
              href={budgetHref}
              className="btn-primary mt-4 inline-flex h-9 items-center px-4 text-xs font-semibold"
              style={{ minHeight: "36px" }}
            >
              + Atur Anggaran
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Overall Progress Summary */}
            <div
              className="rounded-xl border p-3.5"
              style={{ backgroundColor: "var(--lk-bg)", borderColor: "var(--lk-border)" }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium" style={{ color: "var(--lk-text-muted)" }}>
                  Total Terpakai
                </span>
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${getBadgeClasses(summary.overallTone)}`}
                >
                  {Math.round(summary.overallPct)}%
                  {summary.overBudgetCount > 0 ? ` • ${summary.overBudgetCount} lewat` : ""}
                </span>
              </div>

              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <div className="text-base font-bold tabular-nums" style={{ color: "var(--lk-text)" }}>
                  <MaskedCurrencyAmount amountIDR={summary.totalSpent} showToggle={false} />
                </div>
                <div className="text-xs font-medium tabular-nums" style={{ color: "var(--lk-text-muted)" }}>
                  dari <MaskedCurrencyAmount amountIDR={summary.totalBudget} showToggle={false} />
                </div>
              </div>

              <div
                className="mt-2.5 h-2 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--lk-border)" }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${overallClamped}%`,
                    backgroundColor: getBarColor(summary.overallTone),
                  }}
                />
              </div>
            </div>

            {/* Top Categories Near/Over Budget */}
            <div className="space-y-2.5">
              {visibleItems.map((item) => {
                const visuals = getCategoryVisuals(item.categoryName, "expense", 14);
                const clamped = Math.min(100, Math.max(0, item.usedPct));
                return (
                  <Link
                    key={item.id}
                    href={budgetHref}
                    className="block rounded-xl p-2 -mx-2 transition-colors hover:bg-[var(--lk-surface-hover)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${visuals.bg}`}>
                          {visuals.icon}
                        </div>
                        <span className="truncate text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                          {item.categoryName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs tabular-nums">
                        <span style={{ color: "var(--lk-text-muted)" }}>
                          <MaskedCurrencyAmount amountIDR={item.spentAmount} showToggle={false} />
                          {" / "}
                          <MaskedCurrencyAmount amountIDR={item.budgetAmount} showToggle={false} />
                        </span>
                        <span
                          className="min-w-[2.5rem] text-right font-bold"
                          style={{ color: item.tone === "danger" ? "var(--lk-expense)" : "var(--lk-text)" }}
                        >
                          {Math.round(item.usedPct)}%
                        </span>
                      </div>
                    </div>
                    <div
                      className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--lk-border)" }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${clamped}%`,
                          backgroundColor: getBarColor(item.tone),
                        }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {hiddenCount > 0 ? (
        <div className="mt-3 pt-2.5 border-t text-center" style={{ borderColor: "var(--lk-border)" }}>
          <Link
            href={budgetHref}
            className="text-xs font-semibold hover:underline underline-offset-4"
            style={{ color: "var(--lk-text-muted)" }}
          >
            +{hiddenCount} kategori anggaran lainnya
          </Link>
        </div>
      ) : null}
    </div>
  );
}
