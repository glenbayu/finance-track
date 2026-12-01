"use client";

import { ChevronDown } from "lucide-react";
import { useMaskedAmounts } from "@/components/ui/masked-amount";
import InteractiveDotPanel from "@/components/ui/interactive-dot-panel";
import { useDisplayCurrency } from "@/hooks/use-display-currency";

type TopSpendingTransaction = {
  id: string;
  amount: number;
  note: string | null;
  transaction_date: string | null;
};

type TopSpendingItem = {
  category_name: string;
  amount: number;
  previous_amount: number;
  change_pct: number | null;
  transaction_count: number;
  transactions: TopSpendingTransaction[];
};

type TopSpendingInsightProps = {
  data: TopSpendingItem[];
  totalExpense: number;
};

function formatDate(date: string | null) {
  if (!date) return "Tanggal tidak tersedia";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

function formatChangeText(currentAmount: number, previousAmount: number, changePct: number | null) {
  if (previousAmount <= 0 && currentAmount > 0) {
    return {
      text: "Baru bulan ini",
      color: "var(--lk-text-faint)",
    };
  }

  if (previousAmount <= 0) {
    return {
      text: "0% vs bulan lalu",
      color: "var(--lk-text-faint)",
    };
  }

  const rounded = Math.round(changePct ?? 0);
  if (rounded === 0) {
    return {
      text: "0% vs bulan lalu",
      color: "var(--lk-text-faint)",
    };
  }

  const sign = rounded > 0 ? "+" : "";
  return {
    text: `${sign}${rounded}% vs bulan lalu`,
    color: rounded > 0 ? "var(--lk-expense)" : "var(--lk-income)",
  };
}

function formatContribution(percentage: number) {
  if (!Number.isFinite(percentage)) return "0%";
  if (percentage >= 10) return `${Math.round(percentage)}%`;
  return `${percentage.toFixed(1)}%`;
}

export default function TopSpendingInsight({
  data,
  totalExpense,
}: TopSpendingInsightProps) {
  const masked = useMaskedAmounts();
  const isHidden = masked?.isHidden ?? false;
  const { formatFromIDR } = useDisplayCurrency();
  const panelClassName = data.length
    ? "section-card h-full flex min-h-[30rem] flex-col md:min-h-[34rem] lg:min-h-0"
    : "section-card h-full";

  return (
    <InteractiveDotPanel className={panelClassName}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-base font-medium">Kategori pengeluaran teratas</h2>
          <p className="text-xs mt-1" style={{ color: "var(--lk-text-muted)" }}>
            Akumulasi pengeluaran per kategori di bulan yang sedang dipilih
          </p>
        </div>
      </div>

      {!data.length ? (
        <p className="text-sm" style={{ color: "var(--lk-text-muted)" }}>
          Belum ada kategori pengeluaran di bulan ini
        </p>
      ) : (
        <div className="scroll-optimized min-h-0 flex-1 space-y-3 overflow-y-auto pr-1 lg:max-h-[calc(100dvh-18rem)]">
          {data.map((item, index) => (
            <details key={`${item.category_name}-${index}`} className="soft-inset group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2.5 [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-medium"
                    style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)" }}
                  >
                    {index + 1}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-sm" style={{ color: "var(--lk-text)" }}>
                      {item.category_name}
                    </span>
                    <span className="block truncate text-xs" style={{ color: "var(--lk-text-faint)" }}>
                      {item.transaction_count} transaksi
                    </span>
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-1.5 text-right">
                  <span className="flex flex-col items-end leading-tight">
                    <span className="whitespace-nowrap text-sm figure" style={{ color: "var(--lk-expense)" }}>
                      {isHidden ? "***" : formatFromIDR(item.amount)}
                    </span>
                    {isHidden ? (
                      <span className="whitespace-nowrap text-xs" style={{ color: "var(--lk-text-faint)" }}>
                        Kontribusi{" "}
                        {formatContribution(totalExpense > 0 ? (item.amount / totalExpense) * 100 : 0)}
                      </span>
                    ) : (
                      <ChangeBadge
                        amount={item.amount}
                        previousAmount={item.previous_amount}
                        changePct={item.change_pct}
                      />
                    )}
                  </span>
                  <ChevronDown
                    size={16}
                    className="shrink-0 transition-transform group-open:rotate-180"
                    style={{ color: "var(--lk-text-faint)" }}
                  />
                </span>
              </summary>

              <div className="mt-3">
                <div
                  className="h-1 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--lk-surface-raised)" }}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-200"
                    style={{
                      width: `${Math.min(100, Math.max(0, (item.amount / Math.max(totalExpense, 1)) * 100))}%`,
                      backgroundColor: index === 0 ? "var(--lk-primary)" : "var(--lk-text-faint)",
                    }}
                  />
                </div>
                <p className="mt-1 text-xs" style={{ color: "var(--lk-text-faint)" }}>
                  Kontribusi kategori ini:{" "}
                  <span className="font-medium" style={{ color: "var(--lk-text)" }}>
                    {formatContribution(totalExpense > 0 ? (item.amount / totalExpense) * 100 : 0)}
                  </span>
                </p>
              </div>

              <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--lk-border)" }}>
                <div className="scroll-optimized min-h-0 max-h-72 space-y-2 overflow-y-auto pr-1 md:max-h-80 lg:max-h-[22rem]">
                  {item.transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex items-start justify-between gap-3 rounded-lg px-3 py-2"
                      style={{ border: "1px solid var(--lk-border)", backgroundColor: "var(--lk-surface)" }}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm" style={{ color: "var(--lk-text)" }}>
                          {transaction.note || "Tanpa catatan"}
                        </p>
                        <p className="mt-0.5 text-xs" style={{ color: "var(--lk-text-faint)" }}>
                          {formatDate(transaction.transaction_date)}
                        </p>
                      </div>

                      <p className="shrink-0 text-sm figure" style={{ color: "var(--lk-expense)" }}>
                        {isHidden ? "***" : formatFromIDR(transaction.amount)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </details>
          ))}
        </div>
      )}
    </InteractiveDotPanel>
  );
}

function ChangeBadge({ amount, previousAmount, changePct }: {
  amount: number;
  previousAmount: number;
  changePct: number | null
}) {
  const change = formatChangeText(
    amount,
    previousAmount,
    changePct,
  );
  return (
    <span className="text-xs font-medium" style={{ color: change.color }}>
      {change.text}
    </span>
  );
}
