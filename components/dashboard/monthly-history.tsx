"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import MaskedCurrencyAmount from "@/components/ui/masked-currency-amount";
import { formatMonthLabel } from "@/lib/utils/format";

type MonthlyHistoryItem = {
  month: string;
  income: number;
  expense: number;
  balance: number;
};

type MonthlyHistoryProps = {
  data: MonthlyHistoryItem[];
  selectedMonth?: string;
};

export default function MonthlyHistory({ data, selectedMonth }: MonthlyHistoryProps) {
  return (
    <div className="section-card">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Riwayat Bulanan</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">6 bulan terakhir</span>
      </div>

      {!data.length ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Belum ada riwayat transaksi.</p>
      ) : (
        <div className="scroll-optimized min-h-0 max-h-[460px] space-y-2.5 overflow-y-auto pr-1 lg:max-h-[calc(100dvh-14rem)]">
          {data.map((item) => {
            const isSelected = selectedMonth === item.month;
            return (
              <Link
                key={item.month}
                href={`/?month=${encodeURIComponent(item.month)}`}
                aria-current={isSelected ? "date" : undefined}
                className={`soft-inset block transition-all hover:border-[var(--lk-primary)] hover:bg-[var(--lk-surface-hover)] ${
                  isSelected ? "ring-1 ring-[var(--lk-primary)]" : ""
                }`}
                style={
                  isSelected
                    ? {
                        borderColor: "var(--lk-primary)",
                        backgroundColor: "color-mix(in srgb, var(--lk-primary-dim) 45%, var(--lk-surface-raised))",
                      }
                    : undefined
                }
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-semibold text-[13px] leading-snug text-slate-900 dark:text-slate-100">
                          {formatMonthLabel(item.month)}
                        </p>
                        {isSelected ? (
                          <span
                            className="inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none"
                            style={{ backgroundColor: "var(--lk-primary-dim)", color: "var(--lk-primary-light)" }}
                          >
                            Aktif
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <ChevronRight
                      size={14}
                      className="mt-0.5 shrink-0 text-slate-400 dark:text-slate-500"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Stacked key-value rows: zero horizontal collision at narrow sidebar widths */}
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Masuk</span>
                      <span className="font-semibold tabular-nums text-emerald-600 dark:text-[#34d399]">
                        <MaskedCurrencyAmount amountIDR={item.income} showToggle={false} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400">Keluar</span>
                      <span className="font-semibold tabular-nums text-rose-600 dark:text-[#f87171]">
                        <MaskedCurrencyAmount amountIDR={item.expense} showToggle={false} />
                      </span>
                    </div>

                    <div
                      className="flex items-center justify-between gap-2 border-t pt-1.5 mt-1"
                      style={{ borderColor: "var(--lk-border)" }}
                    >
                      <span className="text-slate-500 dark:text-slate-400">Selisih</span>
                      <span
                        className={`font-semibold tabular-nums ${
                          item.balance >= 0 ? "text-emerald-600 dark:text-[#34d399]" : "text-rose-600 dark:text-[#f87171]"
                        }`}
                      >
                        <MaskedCurrencyAmount amountIDR={item.balance} showToggle={false} />
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
