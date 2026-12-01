"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Copy, LoaderCircle } from "lucide-react";
import type { BudgetActionResult } from "@/app/(app)/budgets/actions";

type CopyBudgetsButtonProps = {
  month: string;
  label: string;
  action: (formData: FormData) => Promise<BudgetActionResult>;
  className?: string;
};

export default function CopyBudgetsButton({
  month,
  label,
  action,
  className = "btn-secondary h-9 px-3 text-xs font-medium gap-2",
}: CopyBudgetsButtonProps) {
  const [isPending, startTransition] = useTransition();

  const handleCopy = () => {
    const fd = new FormData();
    fd.append("month", month);

    startTransition(async () => {
      const result = await action(fd);
      if (!result.ok) {
        toast.error(result.error ?? "Gagal menyalin anggaran.");
        return;
      }
      if ((result.copiedCount ?? 0) === 0) {
        toast.info("Semua anggaran dari bulan lalu sudah ada di bulan ini.");
      } else {
        toast.success(`${result.copiedCount} batas anggaran berhasil disalin.`);
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={isPending}
      aria-busy={isPending}
      className={className}
    >
      {isPending ? <LoaderCircle size={14} className="animate-spin" /> : <Copy size={14} />}
      <span>{isPending ? "Menyalin..." : label}</span>
    </button>
  );
}
