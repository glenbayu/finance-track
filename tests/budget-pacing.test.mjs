import test from "node:test";
import assert from "node:assert/strict";
import { calculateBudgetPacing } from "../lib/budgets/pacing.ts";

test("calculates current month pacing and daily safe allowance", () => {
  const result = calculateBudgetPacing({
    selectedMonth: "2026-12",
    currentMonth: "2026-12",
    today: "2026-12-11",
    totalBudget: 3_100_000,
    totalSpent: 1_000_000,
  });

  assert.equal(result.daysInMonth, 31);
  assert.equal(result.elapsedDays, 11);
  assert.equal(result.remainingDays, 21); // Dec 11..31 inclusive
  assert.equal(result.remainingBudget, 2_100_000);
  assert.equal(result.dailySafeAllowance, 100_000);
  assert.equal(result.paceStatus, "on_track");
});

test("detects ahead, warn, over, and unset pace statuses accurately", () => {
  const ahead = calculateBudgetPacing({
    selectedMonth: "2026-12",
    currentMonth: "2026-12",
    today: "2026-12-03", // ~10% elapsed
    totalBudget: 1_000_000,
    totalSpent: 700_000, // 70% spent > 10% + 15%
  });
  assert.equal(ahead.paceStatus, "ahead");

  const over = calculateBudgetPacing({
    selectedMonth: "2026-12",
    currentMonth: "2026-12",
    today: "2026-12-15",
    totalBudget: 1_000_000,
    totalSpent: 1_250_000,
  });
  assert.equal(over.paceStatus, "over");
  assert.equal(over.dailySafeAllowance, 0);

  const unset = calculateBudgetPacing({
    selectedMonth: "2026-12",
    currentMonth: "2026-12",
    today: "2026-12-15",
    totalBudget: 0,
    totalSpent: 300_000,
  });
  assert.equal(unset.paceStatus, "unset");
});

test("handles past and future months cleanly", () => {
  const past = calculateBudgetPacing({
    selectedMonth: "2026-08",
    currentMonth: "2026-12",
    today: "2026-12-01",
    totalBudget: 2_000_000,
    totalSpent: 1_600_000,
  });
  assert.equal(past.isPastMonth, true);
  assert.equal(past.remainingDays, 0);
  assert.equal(past.timeElapsedPct, 100);
  assert.equal(past.paceStatus, "warn");

  const future = calculateBudgetPacing({
    selectedMonth: "2027-01",
    currentMonth: "2026-12",
    today: "2026-12-01",
    totalBudget: 2_000_000,
    totalSpent: 0,
  });
  assert.equal(future.isFutureMonth, true);
  assert.equal(future.elapsedDays, 0);
  assert.equal(future.remainingDays, 31);
  assert.equal(future.paceStatus, "on_track");
});
