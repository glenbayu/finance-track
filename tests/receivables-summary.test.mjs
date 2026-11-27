import test from "node:test";
import assert from "node:assert/strict";
import {
  getReceivableProgressPct,
  getReceivableRemaining,
  summarizeReceivables,
} from "../lib/receivables/summary.ts";

test("computes remaining balance and repayment percentage safely", () => {
  assert.equal(getReceivableRemaining({ amount: 90_000, paid_amount: 30_000 }), 60_000);
  assert.equal(getReceivableRemaining({ amount: 50_000, paid_amount: 60_000 }), 0);
  assert.equal(getReceivableProgressPct({ amount: 100_000, paid_amount: 25_000 }), 25);
  assert.equal(getReceivableProgressPct({ amount: 100_000, paid_amount: 100_000 }), 100);
  assert.equal(getReceivableProgressPct({ amount: 0, paid_amount: 0 }), 0);
});

test("summarizes open and settled receivables and calculates untracked wallet difference", () => {
  const summary = summarizeReceivables(
    [
      { id: "r1", amount: 50_000, paid_amount: 10_000, status: "open" }, // 40k remaining
      { id: "r2", amount: 30_000, paid_amount: 0, status: "open" },      // 30k remaining
      { id: "r3", amount: 100_000, paid_amount: 100_000, status: "settled" },
    ],
    90_000,
  );

  assert.equal(summary.openCount, 2);
  assert.equal(summary.settledCount, 1);
  assert.equal(summary.totalOpenOriginal, 80_000);
  assert.equal(summary.totalOpenRemaining, 70_000);
  assert.equal(summary.totalSettledAmount, 100_000);
  assert.equal(summary.untrackedBalance, 20_000);
});
