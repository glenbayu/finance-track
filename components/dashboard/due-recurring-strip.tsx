"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BellRing, CheckCircle2, ChevronRight, Loader2, SkipForward } from "lucide-react";
import MaskedCurrencyAmount from "@/components/ui/masked-currency-amount";
import { getCategoryVisuals } from "@/lib/utils/icons";
import { getDaysUntilDue, getDueStatus } from "@/lib/recurring/schedule";
import { formatDate } from "@/lib/utils/format";
import type { RecurringActionResult } from "@/app/(app)/recurring/actions";

export type DueRecurringItem = {
  id: string;
  name: string;
  type: "income" | "expense";
  amount: number;
  categoryName: string | null;
  walletName: string;
  next_due_date: string;
};

type DueRecurringStripProps = {
  items: DueRecurringItem[];
  today: string;
  applyAction: (formData: FormData) => Promise<RecurringActionResult>;
  skipAction: (formData: FormData) => Promise<RecurringActionResult>;
};

export default function DueRecurringStrip({
  items,
  today,
  applyAction,
  skipAction,
}: DueRecurringStripProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (items.length === 0) return null;

  const handleApply = (item: DueRecurringItem) => {
    setBusyKey(`apply:${item.id}`);
    const fd = new FormData();
    fd.append("id", item.id);
    fd.append("transaction_date", today);

    startTransition(async () => {
      const result = await applyAction(fd);
      setBusyKey(null);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal mencatat transaksi rutin.");
        return;
      }
      toast.success(`"${item.name}" berhasil dicatat ke transaksi.`);
    });
  };

  const handleSkip = (item: DueRecurringItem) => {
    setBusyKey(`skip:${item.id}`);
    const fd = new FormData();
    fd.append("id", item.id);

    startTransition(async () => {
      const result = await skipAction(fd);
      setBusyKey(null);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal melewati jadwal.");
        return;
      }
      toast.success(
        result.nextDueDate
          ? `"${item.name}" dilewati hingga ${formatDate(result.nextDueDate)}.`
          : `"${item.name}" dimajukan ke periode berikutnya.`,
      );
    });
  };

  return (
    <section
      className="mb-4 rounded-2xl p-3.5 sm:p-4 shadow-xs"
      style={{
        backgroundColor: "var(--lk-surface)",
        border: "1px solid color-mix(in srgb, var(--lk-amber) 35%, var(--lk-border))",
      }}
      aria-label="Pengingat tagihan dan transaksi rutin jatuh tempo"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }}
          >
            <BellRing size={14} />
          </span>
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <h2 className="truncate text-sm font-bold" style={{ color: "var(--lk-text)" }}>
              Pengingat Tagihan &amp; Rutin
            </h2>
            <span
              className="inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }}
            >
              {items.length} jatuh tempo
            </span>
          </div>
        </div>

        <Link
          href="/recurring"
          className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold hover:underline underline-offset-4"
          style={{ color: "var(--lk-primary-light)" }}
        >
          Kelola
          <ChevronRight size={14} />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {items.map((item) => {
          const visuals = getCategoryVisuals(item.categoryName || item.name, item.type, 14);
          const status = getDueStatus(item.next_due_date, today, 3);
          const diff = getDaysUntilDue(item.next_due_date, today);
          const isApplying = busyKey === `apply:${item.id}`;
          const isSkipping = busyKey === `skip:${item.id}`;
          const isBusy = isApplying || isSkipping;

          const dueText =
            status === "overdue"
              ? `Terlewat ${Math.abs(diff)}h`
              : status === "due_today"
                ? "Hari ini"
                : `H-${diff}`;

          return (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl px-3 py-2.5"
              style={{ backgroundColor: "var(--lk-bg)", border: "1px solid var(--lk-border)" }}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${visuals.bg}`}>
                  {visuals.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold" style={{ color: "var(--lk-text)" }}>
                      {item.name}
                    </span>
                    <span
                      className="inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                      style={
                        status === "overdue"
                          ? { backgroundColor: "var(--lk-expense-dim)", color: "var(--lk-expense)" }
                          : { backgroundColor: "var(--lk-amber-bg)", color: "var(--lk-amber)" }
                      }
                    >
                      {dueText}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums" style={{ color: "var(--lk-text-muted)" }}>
                    <span className="truncate">{item.walletName}</span>
                    <span>&bull;</span>
                    <span
                      className="font-semibold"
                      style={{ color: item.type === "income" ? "var(--lk-income)" : "var(--lk-expense)" }}
                    >
                      {item.type === "income" ? "+" : "-"}
                      <MaskedCurrencyAmount amountIDR={item.amount} showToggle={false} />
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleApply(item)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: "var(--lk-income-bg)", color: "var(--lk-income)" }}
                >
                  {isApplying ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                  Catat
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSkip(item)}
                  aria-label={`Lewati ${item.name}`}
                  title="Lewati periode ini"
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{ backgroundColor: "var(--lk-surface)", color: "var(--lk-text-muted)", border: "1px solid var(--lk-border)" }}
                >
                  {isSkipping ? <Loader2 size={12} className="animate-spin" /> : <SkipForward size={12} />}
                  Lewati
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
