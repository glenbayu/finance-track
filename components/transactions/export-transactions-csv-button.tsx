"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import { buildTransactionsCsv, type CsvTransactionRow } from "@/lib/transactions/csv";

type ExportTransactionsCsvButtonProps = {
  rows: CsvTransactionRow[];
  filename: string;
  className?: string;
  compact?: boolean;
  iconOnly?: boolean;
};

export default function ExportTransactionsCsvButton({
  rows,
  filename,
  className = "btn-secondary h-10 px-4 text-xs font-medium gap-2",
  compact = false,
  iconOnly = false,
}: ExportTransactionsCsvButtonProps) {
  const handleExport = () => {
    if (!rows.length) {
      toast.info("Tidak ada transaksi untuk diekspor.");
      return;
    }

    const csvContent = buildTransactionsCsv(rows);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success(`Berhasil mengekspor ${rows.length} transaksi ke CSV.`);
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={rows.length === 0}
      className={className}
      aria-label={iconOnly ? "Ekspor CSV" : undefined}
      title={iconOnly ? "Ekspor CSV" : rows.length > 0 ? `Ekspor ${rows.length} transaksi ke CSV` : "Belum ada transaksi untuk diekspor"}
    >
      <Download size={iconOnly ? 16 : 14} className="shrink-0" aria-hidden="true" />
      {iconOnly ? null : <span>{compact ? "CSV" : "Ekspor CSV"}</span>}
    </button>
  );
}
