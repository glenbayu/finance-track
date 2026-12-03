import test from "node:test";
import assert from "node:assert/strict";
import {
  addDaysYmd,
  advanceDueDatePastToday,
  computeNextDueDate,
  getDaysUntilDue,
  getDueStatus,
  isDueWithinWindow,
  summarizeMonthlyCommitments,
} from "../lib/recurring/schedule.ts";

test("advances monthly due dates with accurate month-end clamping and day restoration", () => {
  // Jan 31 -> Feb 28 (non-leap) -> Mar 31 (restored because dayOfMonth = 31)
  assert.equal(computeNextDueDate("2026-01-31", "monthly", 31), "2026-02-28");
  assert.equal(computeNextDueDate("2026-02-28", "monthly", 31), "2026-03-31");
  // Leap year 2028: Jan 31 -> Feb 29 -> Mar 31
  assert.equal(computeNextDueDate("2028-01-31", "monthly", 31), "2028-02-29");
  // Year boundary Dec -> Jan
  assert.equal(computeNextDueDate("2026-12-15", "monthly", 15), "2027-01-15");
});

test("advances weekly due dates by exactly 7 days across month/year boundaries", () => {
  assert.equal(computeNextDueDate("2026-11-27", "weekly"), "2026-12-04");
  assert.equal(computeNextDueDate("2026-12-28", "weekly"), "2027-01-04");
  assert.equal(addDaysYmd("2026-11-27", 3), "2026-11-30");
});

test("classifies overdue, due_today, due_soon, and upcoming schedules accurately", () => {
  const today = "2026-11-27";
  assert.equal(getDaysUntilDue("2026-11-25", today), -2);
  assert.equal(getDueStatus("2026-11-25", today), "overdue");
  assert.equal(getDueStatus("2026-11-27", today), "due_today");
  assert.equal(getDueStatus("2026-11-30", today), "due_soon");
  assert.equal(getDueStatus("2026-12-01", today), "upcoming");

  assert.equal(isDueWithinWindow("2026-11-25", today, 3), true);
  assert.equal(isDueWithinWindow("2026-11-30", today, 3), true);
  assert.equal(isDueWithinWindow("2026-12-01", today, 3), false);
});

test("summarizes active monthly recurring commitments while ignoring paused items", () => {
  const summary = summarizeMonthlyCommitments([
    { type: "expense", amount: 150_000, frequency: "monthly", is_active: true },
    { type: "expense", amount: 50_000, frequency: "weekly", is_active: true }, // ~216,667/mo
    { type: "income", amount: 3_000_000, frequency: "monthly", is_active: true },
    { type: "expense", amount: 999_000, frequency: "monthly", is_active: false },
  ]);

  assert.equal(summary.activeCount, 3);
  assert.equal(summary.monthlyIncome, 3_000_000);
  assert.equal(summary.monthlyExpense, 150_000 + Math.round((50_000 * 52) / 12));
  assert.equal(summary.monthlyNet, summary.monthlyIncome - summary.monthlyExpense);
});

test("advances initial due date past today only when current or past due", () => {
  assert.equal(advanceDueDatePastToday("2026-12-01", "2026-12-02", "monthly", 1), "2027-01-01");
  assert.equal(advanceDueDatePastToday("2026-12-02", "2026-12-02", "monthly", 2), "2027-01-02");
  assert.equal(advanceDueDatePastToday("2026-09-15", "2026-12-02", "monthly", 15), "2026-12-15");
  assert.equal(advanceDueDatePastToday("2026-12-10", "2026-12-02", "monthly", 10), "2026-12-10");
  assert.equal(advanceDueDatePastToday("2026-11-30", "2026-12-02", "weekly"), "2026-12-07");
  assert.equal(advanceDueDatePastToday("2026-01-31", "2026-03-01", "monthly", 31), "2026-03-31");
});
