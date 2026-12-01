export type BudgetPaceStatus = "unset" | "on_track" | "warn" | "ahead" | "over";

export type BudgetPacingInput = {
  selectedMonth: string;
  currentMonth: string;
  today: string;
  totalBudget: number;
  totalSpent: number;
};

export type BudgetPacingResult = {
  daysInMonth: number;
  elapsedDays: number;
  remainingDays: number;
  timeElapsedPct: number;
  spentPct: number;
  remainingBudget: number;
  dailySafeAllowance: number;
  isCurrentMonth: boolean;
  isPastMonth: boolean;
  isFutureMonth: boolean;
  paceStatus: BudgetPaceStatus;
};

function getDaysInMonthYmd(month: string): number {
  const [year, monthNum] = month.split("-").map(Number);
  if (!Number.isInteger(year) || !Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
    return 30;
  }
  return new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
}

export function calculateBudgetPacing({
  selectedMonth,
  currentMonth,
  today,
  totalBudget,
  totalSpent,
}: BudgetPacingInput): BudgetPacingResult {
  const daysInMonth = getDaysInMonthYmd(selectedMonth);
  const isCurrentMonth = selectedMonth === currentMonth;
  const isPastMonth = selectedMonth < currentMonth;
  const isFutureMonth = selectedMonth > currentMonth;

  const todayDayRaw = Number(today.split("-")[2]);
  const safeTodayDay =
    Number.isInteger(todayDayRaw) && todayDayRaw >= 1
      ? Math.min(todayDayRaw, daysInMonth)
      : 1;

  const elapsedDays = isPastMonth
    ? daysInMonth
    : isFutureMonth
      ? 0
      : safeTodayDay;

  const remainingDays = isPastMonth
    ? 0
    : isFutureMonth
      ? daysInMonth
      : Math.max(1, daysInMonth - elapsedDays + 1);

  const timeElapsedPct =
    daysInMonth > 0 ? Math.round((elapsedDays / daysInMonth) * 100) : 0;

  const safeBudget = Math.max(0, Number(totalBudget) || 0);
  const safeSpent = Math.max(0, Number(totalSpent) || 0);
  const remainingBudget = safeBudget - safeSpent;
  const spentPct = safeBudget > 0 ? (safeSpent / safeBudget) * 100 : 0;

  const dailySafeAllowance =
    remainingDays > 0 && remainingBudget > 0
      ? Math.floor(remainingBudget / remainingDays)
      : 0;

  let paceStatus: BudgetPaceStatus = "on_track";
  if (safeBudget <= 0) {
    paceStatus = "unset";
  } else if (safeSpent > safeBudget) {
    paceStatus = "over";
  } else if (isCurrentMonth && spentPct >= 65 && spentPct > timeElapsedPct + 15) {
    paceStatus = "ahead";
  } else if (spentPct >= 75) {
    paceStatus = "warn";
  }

  return {
    daysInMonth,
    elapsedDays,
    remainingDays,
    timeElapsedPct,
    spentPct,
    remainingBudget,
    dailySafeAllowance,
    isCurrentMonth,
    isPastMonth,
    isFutureMonth,
    paceStatus,
  };
}
