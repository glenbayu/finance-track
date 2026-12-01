export type DailyGroupItemBase = {
  transaction_date: string;
  type: string;
  amount: number;
  note?: string | null;
};

export type DailyTotals = {
  incomeTotal: number;
  expenseTotal: number;
  netTotal: number;
  count: number;
};

export type DailyTransactionGroup<T extends DailyGroupItemBase> = {
  date: string;
  relativeLabel: "Hari ini" | "Kemarin" | null;
  incomeTotal: number;
  expenseTotal: number;
  netTotal: number;
  totalCount: number;
  items: T[];
};

function defaultIsRolloverNote(note: string | null | undefined): boolean {
  if (!note) return false;
  return (
    note.includes("(Rollover)") ||
    note === "Sisa uang bulan kemarin (Rollover)" ||
    note === "Defisit uang bulan kemarin (Rollover)"
  );
}

function getPreviousYmd(ymd: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function buildDailyTotalsMap<T extends DailyGroupItemBase>(
  items: T[],
  isRolloverNote: (note: string | null | undefined) => boolean = defaultIsRolloverNote,
): Map<string, DailyTotals> {
  const map = new Map<string, DailyTotals>();

  for (const item of items) {
    const date = item.transaction_date;
    if (!date) continue;
    const current = map.get(date) ?? {
      incomeTotal: 0,
      expenseTotal: 0,
      netTotal: 0,
      count: 0,
    };

    const amount = Number(item.amount) || 0;
    if (item.type === "income") {
      current.incomeTotal += amount;
    } else if (item.type === "expense" && !isRolloverNote(item.note)) {
      current.expenseTotal += amount;
    }
    current.netTotal = current.incomeTotal - current.expenseTotal;
    current.count += 1;
    map.set(date, current);
  }

  return map;
}

export function groupTransactionsByDay<T extends DailyGroupItemBase>(
  items: T[],
  today: string,
  dayTotalsMap?: Map<string, DailyTotals>,
  isRolloverNote: (note: string | null | undefined) => boolean = defaultIsRolloverNote,
): DailyTransactionGroup<T>[] {
  const yesterday = getPreviousYmd(today);
  const groups: Array<{ date: string; items: T[] }> = [];

  for (const item of items) {
    const prev = groups.at(-1);
    if (prev && prev.date === item.transaction_date) {
      prev.items.push(item);
    } else {
      groups.push({ date: item.transaction_date, items: [item] });
    }
  }

  return groups.map(({ date, items: groupItems }) => {
    const mapped = dayTotalsMap?.get(date);
    let incomeTotal = mapped?.incomeTotal ?? 0;
    let expenseTotal = mapped?.expenseTotal ?? 0;
    let totalCount = mapped?.count ?? groupItems.length;

    if (!mapped) {
      incomeTotal = 0;
      expenseTotal = 0;
      for (const tx of groupItems) {
        const amount = Number(tx.amount) || 0;
        if (tx.type === "income") {
          incomeTotal += amount;
        } else if (tx.type === "expense" && !isRolloverNote(tx.note)) {
          expenseTotal += amount;
        }
      }
      totalCount = groupItems.length;
    }

    const relativeLabel: "Hari ini" | "Kemarin" | null =
      date === today ? "Hari ini" : yesterday && date === yesterday ? "Kemarin" : null;

    return {
      date,
      relativeLabel,
      incomeTotal,
      expenseTotal,
      netTotal: incomeTotal - expenseTotal,
      totalCount,
      items: groupItems,
    };
  });
}
