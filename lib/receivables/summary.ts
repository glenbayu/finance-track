export type ReceivableSummaryItem = {
  id: string;
  amount: number;
  paid_amount: number;
  status: "open" | "settled";
};

export function getReceivableRemaining(item: Pick<ReceivableSummaryItem, "amount" | "paid_amount">): number {
  const amount = Number(item.amount) || 0;
  const paid = Number(item.paid_amount) || 0;
  return Math.max(0, amount - paid);
}

export function getReceivableProgressPct(item: Pick<ReceivableSummaryItem, "amount" | "paid_amount">): number {
  const amount = Number(item.amount) || 0;
  if (amount <= 0) return 0;
  const paid = Math.max(0, Number(item.paid_amount) || 0);
  return Math.min(100, Math.round((paid / amount) * 100));
}

export function summarizeReceivables(
  items: ReceivableSummaryItem[],
  receivableWalletTotalBalance = 0,
) {
  let openCount = 0;
  let settledCount = 0;
  let totalOpenOriginal = 0;
  let totalOpenRemaining = 0;
  let totalSettledAmount = 0;

  for (const item of items) {
    const amount = Number(item.amount) || 0;
    if (item.status === "settled") {
      settledCount += 1;
      totalSettledAmount += amount;
    } else {
      openCount += 1;
      totalOpenOriginal += amount;
      totalOpenRemaining += getReceivableRemaining(item);
    }
  }

  const untrackedBalance = receivableWalletTotalBalance - totalOpenRemaining;

  return {
    openCount,
    settledCount,
    totalOpenOriginal,
    totalOpenRemaining,
    totalSettledAmount,
    untrackedBalance,
  };
}
