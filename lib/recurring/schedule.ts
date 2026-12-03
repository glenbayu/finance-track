export type RecurringFrequency = "monthly" | "weekly";
export type RecurringDueStatus = "overdue" | "due_today" | "due_soon" | "upcoming";

export type RecurringSummaryInput = {
  type: "income" | "expense";
  amount: number;
  frequency: RecurringFrequency;
  is_active: boolean;
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function parseYmdUtc(ymd: string): Date {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatYmdUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function addDaysYmd(ymd: string, days: number): string {
  const date = parseYmdUtc(ymd);
  date.setUTCDate(date.getUTCDate() + days);
  return formatYmdUtc(date);
}

/**
 * Computes the next due date for a recurring schedule.
 * Monthly schedules preserve `dayOfMonth` (e.g. 31) while clamping to the target month's
 * actual last day (e.g. Jan 31 -> Feb 28/29 -> Mar 31).
 */
export function computeNextDueDate(
  currentDueDate: string,
  frequency: RecurringFrequency,
  dayOfMonth?: number | null,
): string {
  if (frequency === "weekly") {
    return addDaysYmd(currentDueDate, 7);
  }

  const [year, month, currentDay] = currentDueDate.split("-").map(Number);
  const nextMonthZeroBased = month; // current month (1-12) as 0-based index = next month
  const nextMonthFirst = new Date(Date.UTC(year, nextMonthZeroBased, 1));
  const targetYear = nextMonthFirst.getUTCFullYear();
  const targetMonthIndex = nextMonthFirst.getUTCMonth(); // 0..11
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();

  const desiredDay =
    typeof dayOfMonth === "number" && Number.isInteger(dayOfMonth) && dayOfMonth >= 1 && dayOfMonth <= 31
      ? dayOfMonth
      : currentDay;
  const clampedDay = Math.min(desiredDay, lastDayOfTargetMonth);

  return `${targetYear}-${pad2(targetMonthIndex + 1)}-${pad2(clampedDay)}`;
}

/**
 * Advances a starting due date forward by its recurrence interval until it lands
 * strictly after `today` (used when skipping an already-due initial cycle).
 */
export function advanceDueDatePastToday(
  startDueDate: string,
  today: string,
  frequency: RecurringFrequency,
  dayOfMonth?: number | null,
): string {
  let nextDate = startDueDate;
  let guard = 0;
  while (nextDate <= today && guard < 600) {
    nextDate = computeNextDueDate(nextDate, frequency, dayOfMonth);
    guard += 1;
  }
  return nextDate;
}

export function getDaysUntilDue(nextDueDate: string, today: string): number {
  const dueMs = parseYmdUtc(nextDueDate).getTime();
  const todayMs = parseYmdUtc(today).getTime();
  return Math.round((dueMs - todayMs) / 86_400_000);
}

export function getDueStatus(
  nextDueDate: string,
  today: string,
  soonThresholdDays = 3,
): RecurringDueStatus {
  const diff = getDaysUntilDue(nextDueDate, today);
  if (diff < 0) return "overdue";
  if (diff === 0) return "due_today";
  if (diff <= soonThresholdDays) return "due_soon";
  return "upcoming";
}

export function isDueWithinWindow(
  nextDueDate: string,
  today: string,
  soonThresholdDays = 3,
): boolean {
  return getDaysUntilDue(nextDueDate, today) <= soonThresholdDays;
}

export function summarizeMonthlyCommitments(items: RecurringSummaryInput[]) {
  let monthlyExpense = 0;
  let monthlyIncome = 0;
  let activeCount = 0;

  for (const item of items) {
    if (!item.is_active) continue;
    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    activeCount += 1;
    const monthlyEquivalent =
      item.frequency === "weekly" ? Math.round((amount * 52) / 12) : amount;

    if (item.type === "income") {
      monthlyIncome += monthlyEquivalent;
    } else {
      monthlyExpense += monthlyEquivalent;
    }
  }

  return {
    activeCount,
    monthlyExpense,
    monthlyIncome,
    monthlyNet: monthlyIncome - monthlyExpense,
  };
}
