import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTransactionsCsv,
  escapeCsvCell,
  sanitizeCsvText,
} from "../lib/transactions/csv.ts";

test("neutralizes spreadsheet formula prefixes in text cells", () => {
  assert.equal(sanitizeCsvText("=SUM(A1:A5)"), "'=SUM(A1:A5)");
  assert.equal(sanitizeCsvText("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(sanitizeCsvText("-1+1"), "'-1+1");
  assert.equal(sanitizeCsvText("@HYPERLINK"), "'@HYPERLINK");
  assert.equal(sanitizeCsvText("Makan siang\nbersama"), "Makan siang bersama");
});

test("escapes commas and double quotes without altering numeric signs", () => {
  assert.equal(escapeCsvCell('Kopi "Arabika", es'), '"Kopi ""Arabika"", es"');
  assert.equal(escapeCsvCell(-15000), "-15000");
  assert.equal(escapeCsvCell(25000), "25000");
});

test("builds UTF-8 BOM CSV with header and signed IDR amounts", () => {
  const csv = buildTransactionsCsv([
    {
      transaction_date: "2026-11-27",
      type: "expense",
      categoryName: "Jajan",
      walletName: "Dompet Utama (Cash)",
      destinationWalletName: "",
      note: 'Jajan Kebab, "pedas"',
      amount: 15000,
    },
    {
      transaction_date: "2026-11-26",
      type: "income",
      categoryName: "Sangu/Jajan",
      walletName: "Dompet Utama (Cash)",
      destinationWalletName: "",
      note: "=BONUS",
      amount: 5000,
    },
    {
      transaction_date: "2026-11-25",
      type: "transfer",
      categoryName: "Transfer",
      walletName: "Dompet Utama (Cash)",
      destinationWalletName: "Mbank",
      note: "",
      amount: 20000,
    },
  ]);

  assert.ok(csv.startsWith("\uFEFF"));
  const lines = csv.slice(1).split("\r\n");
  assert.equal(lines.length, 4);
  assert.equal(
    lines[0],
    "Tanggal,Tipe,Kategori,Dompet,Dompet Tujuan,Catatan,Jumlah (IDR)",
  );
  assert.equal(
    lines[1],
    '2026-11-27,Pengeluaran,Jajan,Dompet Utama (Cash),,"Jajan Kebab, ""pedas""",-15000',
  );
  assert.equal(
    lines[2],
    "2026-11-26,Pemasukan,Sangu/Jajan,Dompet Utama (Cash),,'=BONUS,5000",
  );
  assert.equal(
    lines[3],
    "2026-11-25,Transfer,Transfer,Dompet Utama (Cash),Mbank,,20000",
  );
});
