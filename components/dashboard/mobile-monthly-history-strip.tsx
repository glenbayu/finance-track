"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import MaskedCurrencyAmount from "@/components/ui/masked-currency-amount";

type MonthlyHistoryItem = {
  month: string;
  income: number;
  expense: number;
  balance: number;
};

type MobileMonthlyHistoryStripProps = {
  data: MonthlyHistoryItem[];
  selectedMonth?: string;
};

function formatCompactMonth(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) return month;
  const [year, monthNum] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthNum - 1, 1)));
}

export default function MobileMonthlyHistoryStrip({
  data,
  selectedMonth,
}: MobileMonthlyHistoryStripProps) {
  if (!data.length) return null;

  return (
    <section className="space-y-2.5 lg:hidden" aria-label="Riwayat bulanan">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
          Riwayat bulanan
        </h2>
        <span className="text-xs" style={{ color: "var(--lk-text-faint)" }}>
          Geser untuk pindah bulan
        </span>
      </div>

      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x snap-mandatory">
        {data.map((item) => {
          const isSelected = selectedMonth === item.month;
          return (
            <Link
              key={item.month}
              href={`/?month=${encodeURIComponent(item.month)}`}
              aria-current={isSelected ? "date" : undefined}
              className="snap-start shrink-0 w-[184px] rounded-2xl border p-3.5 transition-colors"
              style={{
                backgroundColor: isSelected ? "var(--lk-primary-dim)" : "var(--lk-surface)",
                borderColor: isSelected
                  ? "color-mix(in srgb, var(--lk-primary) 42%, transparent)"
                  : "var(--lk-border)",
                boxShadow: "0 1px 3px rgba(17, 66, 50, 0.04)",
              }}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold truncate"
                  style={{ color: isSelected ? "var(--lk-primary)" : "var(--lk-text)" }}
                >
                  {formatCompactMonth(item.month)}
                  {isSelected ? (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: "var(--lk-primary)", color: "var(--lk-primary-ink)" }}
                    >
                      Aktif
                    </span>
                  ) : null}
                </span>
                <ChevronRight
                  size={13}
                  className="shrink-0"
                  style={{ color: isSelected ? "var(--lk-primary)" : "var(--lk-text-faint)" }}
                  aria-hidden="true"
                />
              </div>

              <div className="mt-2 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: "var(--lk-text-faint)" }}>Masuk</span>
                  <span className="figure truncate" style={{ color: "var(--lk-income)" }}>
                    <MaskedCurrencyAmount amountIDR={item.income} showToggle={false} />
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span style={{ color: "var(--lk-text-faint)" }}>Keluar</span>
                  <span className="figure truncate" style={{ color: "var(--lk-text)" }}>
                    <MaskedCurrencyAmount amountIDR={item.expense} showToggle={false} />
                  </span>
                </div>
                <div
                  className="flex items-center justify-between gap-2 border-t pt-1 mt-1"
                  style={{ borderColor: "var(--lk-border)" }}
                >
                  <span style={{ color: "var(--lk-text-faint)" }}>Selisih</span>
                  <span
                    className="figure font-medium truncate"
                    style={{ color: item.balance >= 0 ? "var(--lk-income)" : "var(--lk-expense)" }}
                  >
                    <MaskedCurrencyAmount amountIDR={item.balance} showToggle={false} />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
