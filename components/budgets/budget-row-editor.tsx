"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowUpRight, LoaderCircle, Trash2 } from "lucide-react";
import BudgetAmountInput from "@/components/budgets/budget-amount-input";
import CurrencyAmount from "@/components/ui/currency-amount";
import ConfirmationModal from "@/components/ui/confirmation-modal";
import type { BudgetActionResult } from "@/app/(app)/budgets/actions";

type BudgetRowEditorProps = {
  categoryId: string;
  categoryName: string;
  month: string;
  budgetId?: string;
  budgetAmount: number;
  spentAmount: number;
  remaining: number;
  upsertAction: (formData: FormData) => Promise<BudgetActionResult>;
  deleteAction: (formData: FormData) => Promise<BudgetActionResult>;
};

export default function BudgetRowEditor({
  categoryId,
  categoryName,
  month,
  budgetId,
  budgetAmount,
  spentAmount,
  remaining,
  upsertAction,
  deleteAction,
}: BudgetRowEditorProps) {
  const hasBudget = budgetAmount > 0;
  const [digits, setDigits] = useState(() =>
    budgetAmount > 0 ? String(Math.round(budgetAmount)) : "",
  );
  const [formError, setFormError] = useState("");
  const [isSaving, startSaving] = useTransition();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, startDeleting] = useTransition();

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    const parsed = Number(digits);
    if (!digits || !Number.isFinite(parsed) || parsed <= 0) {
      setFormError("Nominal anggaran harus lebih dari Rp 0.");
      return;
    }

    const fd = new FormData();
    fd.append("category_id", categoryId);
    fd.append("month", month);
    fd.append("amount", String(Math.round(parsed)));

    startSaving(async () => {
      const result = await upsertAction(fd);
      if (!result.ok) {
        const message = result.error ?? "Anggaran gagal disimpan.";
        setFormError(message);
        toast.error(message);
        return;
      }
      toast.success(
        hasBudget
          ? `Anggaran "${categoryName}" diperbarui.`
          : `Anggaran "${categoryName}" berhasil dipasang.`,
      );
    });
  };

  const handleDelete = () => {
    if (!budgetId) return;
    const fd = new FormData();
    fd.append("budget_id", budgetId);

    startDeleting(async () => {
      const result = await deleteAction(fd);
      if (!result.ok) {
        toast.error(result.error ?? "Anggaran gagal dihapus.");
        return;
      }
      setIsDeleteOpen(false);
      setDigits("");
      toast.success(`Anggaran "${categoryName}" dihapus.`);
    });
  };

  const addDelta = (delta: number) => {
    const current = Number(digits) || 0;
    setDigits(String(Math.max(0, current + delta)));
    setFormError("");
  };

  return (
    <>
      <div
        className="mx-3 mb-3.5 mt-0.5 space-y-3.5 rounded-xl border p-3.5 sm:mx-4 sm:mb-4 sm:p-4"
        style={{
          backgroundColor: "var(--lk-bg)",
          borderColor: "var(--lk-border)",
        }}
      >
        {/* 3-col Ledger Breakdown (only color Sisa when a budget limit is set) */}
        <div
          className="grid grid-cols-3 divide-x rounded-lg border py-2.5 text-center"
          style={{ backgroundColor: "var(--lk-surface)", borderColor: "var(--lk-border)" }}
        >
          <div className="min-w-0 px-1.5 sm:px-3">
            <p className="mb-0.5 text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
              Anggaran
            </p>
            <p className="truncate text-xs sm:text-sm figure" style={{ color: hasBudget ? "var(--lk-text)" : "var(--lk-text-faint)" }}>
              {hasBudget ? <CurrencyAmount amountIDR={budgetAmount} /> : "—"}
            </p>
          </div>

          <div className="min-w-0 px-1.5 sm:px-3" style={{ borderColor: "var(--lk-border)" }}>
            <p className="mb-0.5 text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
              Terpakai
            </p>
            <p
              className="truncate text-xs sm:text-sm figure"
              style={{
                color:
                  hasBudget && spentAmount > budgetAmount
                    ? "var(--lk-expense)"
                    : "var(--lk-text)",
              }}
            >
              <CurrencyAmount amountIDR={spentAmount} />
            </p>
          </div>

          <div className="min-w-0 px-1.5 sm:px-3" style={{ borderColor: "var(--lk-border)" }}>
            <p className="mb-0.5 text-[11px] font-medium" style={{ color: "var(--lk-text-muted)" }}>
              Sisa
            </p>
            <p
              className="truncate text-xs sm:text-sm figure"
              style={{
                color: !hasBudget
                  ? "var(--lk-text-faint)"
                  : remaining >= 0
                    ? "var(--lk-income)"
                    : "var(--lk-expense)",
              }}
            >
              {hasBudget ? <CurrencyAmount amountIDR={remaining} /> : "—"}
            </p>
          </div>
        </div>

        {/* Form + Quick Presets */}
        <form onSubmit={handleSave} className="space-y-3">
          {formError ? (
            <p
              role="alert"
              className="rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                backgroundColor: "var(--lk-expense-bg)",
                borderColor: "var(--lk-expense)",
                color: "var(--lk-expense)",
              }}
            >
              {formError}
            </p>
          ) : null}

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <BudgetAmountInput
                valueDigits={digits}
                onDigitsChange={(next) => {
                  setDigits(next);
                  setFormError("");
                }}
                className="input-base h-10 text-sm"
                placeholder="Contoh: 1.000.000"
              />
            </div>

            <div className="flex w-full sm:w-auto items-center gap-2">
              <button
                type="submit"
                disabled={isSaving || isDeleting}
                className="btn-primary h-10 flex-1 sm:flex-none px-4 text-sm font-medium gap-2"
              >
                {isSaving ? <LoaderCircle size={15} className="animate-spin" /> : null}
                {isSaving ? "Menyimpan..." : hasBudget ? "Simpan perubahan" : "Pasang limit"}
              </button>

              {budgetId ? (
                <button
                  type="button"
                  disabled={isSaving || isDeleting}
                  onClick={() => setIsDeleteOpen(true)}
                  aria-label={`Hapus anggaran ${categoryName}`}
                  title="Hapus anggaran"
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors hover:bg-[var(--lk-expense-bg)]"
                  style={{
                    borderColor: "var(--lk-border-strong)",
                    backgroundColor: "var(--lk-surface)",
                    color: "var(--lk-expense)",
                  }}
                >
                  <Trash2 size={14} />
                  <span>Hapus</span>
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {spentAmount > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setDigits(String(Math.round(spentAmount)));
                    setFormError("");
                  }}
                  className="rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors hover:bg-[var(--lk-surface-hover)]"
                  style={{
                    borderColor: "var(--lk-border-strong)",
                    backgroundColor: "var(--lk-surface)",
                    color: "var(--lk-text-muted)",
                    minHeight: "28px",
                  }}
                >
                  = Terpakai
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => addDelta(100_000)}
                className="rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors hover:bg-[var(--lk-surface-hover)]"
                style={{
                  borderColor: "var(--lk-border-strong)",
                  backgroundColor: "var(--lk-surface)",
                  color: "var(--lk-text-muted)",
                  minHeight: "28px",
                }}
              >
                +100rb
              </button>
              <button
                type="button"
                onClick={() => addDelta(500_000)}
                className="rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors hover:bg-[var(--lk-surface-hover)]"
                style={{
                  borderColor: "var(--lk-border-strong)",
                  backgroundColor: "var(--lk-surface)",
                  color: "var(--lk-text-muted)",
                  minHeight: "28px",
                }}
              >
                +500rb
              </button>
            </div>

            {spentAmount > 0 ? (
              <Link
                href={`/transactions?month=${encodeURIComponent(month)}&type=expense&category=${encodeURIComponent(categoryId)}`}
                className="inline-flex items-center gap-1 text-xs font-medium hover:underline underline-offset-4"
                style={{ color: "var(--lk-primary-light)" }}
              >
                <span>Lihat transaksi</span>
                <ArrowUpRight size={13} />
              </Link>
            ) : null}
          </div>
        </form>
      </div>

      <ConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => {
          if (!isDeleting) setIsDeleteOpen(false);
        }}
        closeDisabled={isDeleting}
        title="Hapus anggaran?"
        description={`Batas anggaran kategori "${categoryName}" untuk bulan ini akan dihapus. Transaksi pengeluaran tidak ikut terhapus.`}
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => setIsDeleteOpen(false)}
            className="btn-secondary w-full sm:w-auto"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleDelete}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: "var(--lk-expense)" }}
          >
            {isDeleting ? <LoaderCircle size={15} className="animate-spin" /> : null}
            {isDeleting ? "Menghapus..." : "Hapus"}
          </button>
        </div>
      </ConfirmationModal>
    </>
  );
}
