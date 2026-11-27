// @ts-expect-error Node's strip-types test runner requires explicit TS extensions.
import { isSystemRolloverCategory } from "./filter.ts";

export type DashboardBudgetRow = {
  id: string;
  category_id: string;
  amount: number;
  categoryName: string;
};

export type DashboardBudgetItem = {
  id: string;
  categoryId: string;
  categoryName: string;
  budgetAmount: number;
  spentAmount: number;
  remaining: number;
  usedPct: number;
  tone: "safe" | "warn" | "danger";
};

export type DashboardBudgetSummary = {
  totalBudget: number;
  totalSpent: number;
  remainingBudget: number;
  overallPct: number;
  overallTone: "safe" | "warn" | "danger";
  overBudgetCount: number;
  items: DashboardBudgetItem[];
};

function getTone(pct: number): "safe" | "warn" | "danger" {
  if (pct >= 100) return "danger";
  if (pct >= 70) return "warn";
  return "safe";
}

export function buildDashboardBudgetSummary(
  budgets: DashboardBudgetRow[],
  spentByCategoryId: Map<string, number>,
): DashboardBudgetSummary {
  const items: DashboardBudgetItem[] = budgets
    .filter(
      (b) => Number(b.amount) > 0 && !isSystemRolloverCategory(b.categoryName),
    )
    .map((b) => {
      const budgetAmount = Number(b.amount);
      const spentAmount = spentByCategoryId.get(b.category_id) ?? 0;
      const remaining = budgetAmount - spentAmount;
      const usedPct = budgetAmount > 0 ? (spentAmount / budgetAmount) * 100 : 0;
      return {
        id: b.id,
        categoryId: b.category_id,
        categoryName: b.categoryName || "Kategori",
        budgetAmount,
        spentAmount,
        remaining,
        usedPct,
        tone: getTone(usedPct),
      };
    })
    .sort((a, b) => {
      if (b.usedPct !== a.usedPct) return b.usedPct - a.usedPct;
      if (b.spentAmount !== a.spentAmount) return b.spentAmount - a.spentAmount;
      return a.categoryName.localeCompare(b.categoryName, "id");
    });

  const totalBudget = items.reduce((sum, item) => sum + item.budgetAmount, 0);
  const totalSpent = items.reduce((sum, item) => sum + item.spentAmount, 0);
  const remainingBudget = totalBudget - totalSpent;
  const overallPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  const overBudgetCount = items.filter((item) => item.spentAmount > item.budgetAmount).length;

  return {
    totalBudget,
    totalSpent,
    remainingBudget,
    overallPct,
    overallTone: getTone(overallPct),
    overBudgetCount,
    items,
  };
}
