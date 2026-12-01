import test from "node:test";
import assert from "node:assert/strict";
import { buildDailyTotalsMap, groupTransactionsByDay } from "../lib/transactions/daily-groups.ts";

test("groups transactions by adjacent date with relative labels and excludes rollover expenses", () => {
  const rows = [
    { id: "1", transaction_date: "2026-12-01", type: "expense", amount: 50_000, note: "Makan siang" },
    { id: "2", transaction_date: "2026-12-01", type: "expense", amount: 25_000, note: "Kopi" },
    { id: "3", transaction_date: "2026-12-01", type: "income", amount: 1_904_000, note: "Sisa uang bulan kemarin (Rollover)" },
    { id: "4", transaction_date: "2026-11-30", type: "expense", amount: 6_000, note: "Biaya Admin Rekening (Rollover)" },
    { id: "5", transaction_date: "2026-11-30", type: "expense", amount: 15_000, note: "Parkir" },
    { id: "6", transaction_date: "2026-11-28", type: "transfer", amount: 200_000, note: "Top up" },
  ];

  const dayTotals = buildDailyTotalsMap(rows);
  const groups = groupTransactionsByDay(rows, "2026-12-01", dayTotals);

  assert.equal(groups.length, 3);

  assert.equal(groups[0].date, "2026-12-01");
  assert.equal(groups[0].relativeLabel, "Hari ini");
  assert.equal(groups[0].expenseTotal, 75_000);
  assert.equal(groups[0].incomeTotal, 1_904_000);
  assert.equal(groups[0].totalCount, 3);

  assert.equal(groups[1].date, "2026-11-30");
  assert.equal(groups[1].relativeLabel, "Kemarin");
  assert.equal(groups[1].expenseTotal, 15_000); // Rollover expense excluded
  assert.equal(groups[1].totalCount, 2);

  assert.equal(groups[2].date, "2026-11-28");
  assert.equal(groups[2].relativeLabel, null);
  assert.equal(groups[2].expenseTotal, 0);
  assert.equal(groups[2].incomeTotal, 0);
});

test("preserves full day totals when a day is split across pagination", () => {
  const fullFiltered = [
    { id: "1", transaction_date: "2026-08-18", type: "expense", amount: 100_000, note: "A" },
    { id: "2", transaction_date: "2026-08-18", type: "expense", amount: 200_000, note: "B" },
  ];
  const pageTwoSlice = [fullFiltered[1]];

  const totalsMap = buildDailyTotalsMap(fullFiltered);
  const groups = groupTransactionsByDay(pageTwoSlice, "2026-12-01", totalsMap);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].items.length, 1);
  assert.equal(groups[0].expenseTotal, 300_000);
  assert.equal(groups[0].totalCount, 2);
});
