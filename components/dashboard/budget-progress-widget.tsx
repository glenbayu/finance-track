"use client";

import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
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
  if (tone === "warn") return "var(--lk-amber)";
  return "var(--lk-primary)";
}

function getBadgeStyle(tone: "safe" | "warn" | "danger") {
  if (tone === "danger") {
    return { backgroundColor: "var(--lk-expense-bg)", color: "var(--lk-expense)" };
  }
  if (tone === "warn") {
    return { backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" };
  }
  return { backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" };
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
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-base font-medium" style={{ color: "var(--lk-text)" }}>
              Progres anggaran
            </h2>
            <p className="truncate text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Realisasi limit bulan {monthLabel}
            </p>
          </div>

          <Link
            href={budgetHref}
            className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium hover:underline underline-offset-4"
            style={{ color: "var(--lk-primary-light)" }}
          >
            {hasBudgets ? "Kelola" : "Atur"}
            <ChevronRight size={16} />
          </Link>
        </div>

        {!hasBudgets ? (
          <div
            className="rounded-xl border border-dashed p-5 text-center"
            style={{ borderColor: "var(--lk-border-strong)", backgroundColor: "var(--lk-surface-raised)" }}
          >
            <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
              Belum ada anggaran bulan ini
            </p>
            <p className="mx-auto mt-1 max-w-xs text-xs" style={{ color: "var(--lk-text-muted)" }}>
              Pasang target pengeluaran per kategori agar pemakaian bulananmu terpantau langsung di Ringkasan
            </p>
            <Link
              href={budgetHref}
              className="btn-secondary mt-4 inline-flex h-9 items-center gap-2 px-4"
              style={{ minHeight: "36px" }}
            >
              <Plus size={16} />
              Atur anggaran
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Overall Progress Summary */}
            <div
              className="rounded-xl border p-4"
              style={{ backgroundColor: "var(--lk-surface-raised)", borderColor: "var(--lk-border)" }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: "var(--lk-text-muted)" }}>
                  Total terpakai
                </span>
                <span
                  className="inline-flex items-center px-2 py-0.5 text-xs font-medium figure"
                  style={{ borderRadius: "var(--lk-radius-tag)", ...getBadgeStyle(summary.overallTone) }}
                >
                  {Math.round(summary.overallPct)}%
                  {summary.overBudgetCount > 0 ? ` • ${summary.overBudgetCount} lewat` : ""}
                </span>
              </div>

              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <div className="text-base figure" style={{ color: "var(--lk-text)" }}>
                  <MaskedCurrencyAmount amountIDR={summary.totalSpent} showToggle={false} />
                </div>
                <div className="text-xs figure" style={{ color: "var(--lk-text-muted)" }}>
                  dari <MaskedCurrencyAmount amountIDR={summary.totalBudget} showToggle={false} />
                </div>
              </div>

              <div
                className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--lk-surface-hover)" }}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{
                    width: `${overallClamped}%`,
                    backgroundColor: getBarColor(summary.overallTone),
                  }}
                />
              </div>
            </div>

            {/* Top Categories Near/Over Budget */}
            <div className="space-y-2">
              {visibleItems.map((item) => {
                const visuals = getCategoryVisuals(item.categoryName, "expense", 16);
                const clamped = Math.min(100, Math.max(0, item.usedPct));
                return (
                  <Link
                    key={item.id}
                    href={budgetHref}
                    className="block rounded-lg p-2 -mx-2 transition-colors hover:bg-[var(--lk-surface-hover)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${visuals.bg}`}>
                          {visuals.icon}
                        </div>
                        <span className="truncate text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                          {item.categoryName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs figure">
                        <span style={{ color: "var(--lk-text-muted)" }}>
                          <MaskedCurrencyAmount amountIDR={item.spentAmount} showToggle={false} />
                          {" / "}
                          <MaskedCurrencyAmount amountIDR={item.budgetAmount} showToggle={false} />
                        </span>
                        <span
                          className="min-w-[2.5rem] text-right font-medium"
                          style={{ color: item.tone === "danger" ? "var(--lk-expense)" : "var(--lk-text)" }}
                        >
                          {Math.round(item.usedPct)}%
                        </span>
                      </div>
                    </div>
                    <div
                      className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--lk-surface-raised)" }}
                    >
                      <div
                        className="h-full rounded-full transition-[width] duration-200"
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
        <div className="mt-3 pt-2 border-t text-center" style={{ borderColor: "var(--lk-border)" }}>
          <Link
            href={budgetHref}
            className="text-xs font-medium hover:underline underline-offset-4"
            style={{ color: "var(--lk-text-muted)" }}
          >
            +{hiddenCount} kategori anggaran lainnya
          </Link>
        </div>
      ) : null}
    </div>
  );
}
