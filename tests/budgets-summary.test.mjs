import test from "node:test";
import assert from "node:assert/strict";
import { buildDashboardBudgetSummary } from "../lib/budgets/summary.ts";

test("computes budget progress summary, excludes system rollover categories, and sorts by highest usage", () => {
  const budgets = [
    { id: "b1", category_id: "c1", amount: 500_000, categoryName: "Makan" },
    { id: "b2", category_id: "c2", amount: 200_000, categoryName: "Jajan" },
    { id: "b3", category_id: "c3", amount: 300_000, categoryName: "Transport" },
    { id: "b4", category_id: "c4", amount: 100_000, categoryName: "Defisit Bulan Kemarin" },
  ];
  const spentMap = new Map([
    ["c1", 250_000], // 50% safe
    ["c2", 240_000], // 120% danger (over-budget)
    ["c3", 240_000], // 80% warn
    ["c4", 90_000],  // ignored system rollover category
  ]);

  const summary = buildDashboardBudgetSummary(budgets, spentMap);

  assert.equal(summary.items.length, 3);
  assert.equal(summary.totalBudget, 1_000_000);
  assert.equal(summary.totalSpent, 730_000);
  assert.equal(summary.remainingBudget, 270_000);
  assert.equal(summary.overallTone, "warn");
  assert.equal(summary.overBudgetCount, 1);

  assert.deepEqual(
    summary.items.map((item) => [item.categoryName, item.tone, Math.round(item.usedPct)]),
    [
      ["Jajan", "danger", 120],
      ["Transport", "warn", 80],
      ["Makan", "safe", 50],
    ],
  );
});

test("returns empty safe summary when no budgets are configured", () => {
  const summary = buildDashboardBudgetSummary([], new Map());
  assert.equal(summary.items.length, 0);
  assert.equal(summary.totalBudget, 0);
  assert.equal(summary.totalSpent, 0);
  assert.equal(summary.overallPct, 0);
  assert.equal(summary.overallTone, "safe");
  assert.equal(summary.overBudgetCount, 0);
});
