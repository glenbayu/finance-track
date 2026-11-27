export type CsvTransactionRow = {
  transaction_date: string;
  type: "income" | "expense" | "transfer" | "adjustment";
  categoryName: string;
  walletName: string;
  destinationWalletName: string;
  note: string;
  amount: number;
};

const TYPE_LABELS: Record<CsvTransactionRow["type"], string> = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
  adjustment: "Penyesuaian",
};

/**
 * Neutralize spreadsheet formula injection (CSV/Excel DDE) for text cells
 * while preserving numeric values cleanly.
 */
export function sanitizeCsvText(value: string): string {
  const normalized = value.replace(/\r\n/g, " ").replace(/[\r\n]/g, " ");
  if (/^[=+\-@\t]/.test(normalized)) {
    return `'${normalized}`;
  }
  return normalized;
}

export function escapeCsvCell(value: string | number): string {
  const str = typeof value === "number" ? String(value) : sanitizeCsvText(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTransactionsCsv(rows: CsvTransactionRow[]): string {
  const header = [
    "Tanggal",
    "Tipe",
    "Kategori",
    "Dompet",
    "Dompet Tujuan",
    "Catatan",
    "Jumlah (IDR)",
  ];

  const lines = [
    header.map(escapeCsvCell).join(","),
    ...rows.map((row) => {
      const signedAmount =
        row.type === "expense" ? -Math.abs(Number(row.amount)) : Number(row.amount);

      return [
        escapeCsvCell(row.transaction_date),
        escapeCsvCell(TYPE_LABELS[row.type] ?? row.type),
        escapeCsvCell(row.categoryName),
        escapeCsvCell(row.walletName),
        escapeCsvCell(row.destinationWalletName),
        escapeCsvCell(row.note),
        escapeCsvCell(signedAmount),
      ].join(",");
    }),
  ];

  // UTF-8 BOM ensures Excel opens Indonesian characters cleanly
  return `\uFEFF${lines.join("\r\n")}`;
}
