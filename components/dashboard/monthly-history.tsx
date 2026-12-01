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
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-base font-medium">Riwayat bulanan</h2>
        <span className="text-xs" style={{ color: "var(--lk-text-faint)" }}>6 bulan terakhir</span>
      </div>

      {!data.length ? (
        <p className="text-sm" style={{ color: "var(--lk-text-muted)" }}>Belum ada riwayat transaksi</p>
      ) : (
        <div className="scroll-optimized min-h-0 max-h-[460px] divide-y overflow-y-auto lg:max-h-[calc(100dvh-14rem)] px-1" style={{ borderColor: "var(--lk-border)" }}>
          {data.map((item) => {
            const isSelected = selectedMonth === item.month;
            return (
              <Link
                key={item.month}
                href={`/?month=${encodeURIComponent(item.month)}`}
                aria-current={isSelected ? "date" : undefined}
                className="block py-3 px-2.5 -mx-1 rounded-xl transition-colors hover:bg-[var(--lk-surface-hover)]"
                style={
                  isSelected
                    ? {
                        backgroundColor: "var(--lk-primary-dim)",
                      }
                    : undefined
                }
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p
                          className="font-semibold text-sm leading-snug"
                          style={{ color: isSelected ? "var(--lk-primary)" : "var(--lk-text)" }}
                        >
                          {formatMonthLabel(item.month)}
                        </p>
                        {isSelected ? (
                          <span
                            className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{ backgroundColor: "var(--lk-primary)", color: "var(--lk-primary-ink)" }}
                          >
                            Aktif
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <ChevronRight
                      size={16}
                      className="mt-0.5 shrink-0"
                      style={{ color: "var(--lk-text-faint)" }}
                      aria-hidden="true"
                    />
                  </div>

                  {/* Stacked key-value rows: zero horizontal collision at narrow sidebar widths */}
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span style={{ color: "var(--lk-text-faint)" }}>Masuk</span>
                      <span className="figure" style={{ color: "var(--lk-income)" }}>
                        <MaskedCurrencyAmount amountIDR={item.income} showToggle={false} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span style={{ color: "var(--lk-text-faint)" }}>Keluar</span>
                      <span className="figure" style={{ color: "var(--lk-text)" }}>
                        <MaskedCurrencyAmount amountIDR={item.expense} showToggle={false} />
                      </span>
                    </div>

                    <div
                      className="flex items-center justify-between gap-2 border-t pt-1.5 mt-1"
                      style={{ borderColor: "var(--lk-border)" }}
                    >
                      <span style={{ color: "var(--lk-text-faint)" }}>Selisih</span>
                      <span
                        className="figure"
                        style={{ color: item.balance >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}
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
