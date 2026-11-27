export type WalletBalanceTransaction = {
  type: string;
  amount: number | string;
  wallet_id: string | null;
  destination_wallet_id: string | null;
  note?: string | null;
  system_key?: string | null;
};

export type WalletBalanceDelta = {
  walletId: string;
  delta: number;
};

export function isRolloverBalanceRow(transaction: {
  note?: string | null;
  system_key?: string | null;
}): boolean {
  if (transaction.system_key?.startsWith("rollover:")) return true;
  const note = transaction.note;
  if (!note) return false;
  return (
    note.includes("(Rollover)") ||
    note === "Sisa uang bulan kemarin (Rollover)" ||
    note === "Defisit uang bulan kemarin (Rollover)"
  );
}

/**
 * Returns the signed balance changes a transaction applies to its wallets.
 * Adjustment amounts are already signed: a negative adjustment reduces balance.
 */
export function getWalletTransactionDeltas(
  transaction: WalletBalanceTransaction,
): WalletBalanceDelta[] {
  const amount = Number(transaction.amount);
  if (!Number.isFinite(amount)) {
    throw new Error("Nominal transaksi tidak valid untuk perhitungan saldo.");
  }

  if (transaction.type === "transfer") {
    const changes: WalletBalanceDelta[] = [];
    if (transaction.wallet_id) {
      changes.push({ walletId: transaction.wallet_id, delta: -amount });
    }
    if (transaction.destination_wallet_id) {
      changes.push({ walletId: transaction.destination_wallet_id, delta: amount });
    }
    return changes;
  }

  if (!transaction.wallet_id) return [];

  switch (transaction.type) {
    case "income":
      return [{ walletId: transaction.wallet_id, delta: amount }];
    case "expense":
      return [{ walletId: transaction.wallet_id, delta: -amount }];
    case "adjustment":
      return [{ walletId: transaction.wallet_id, delta: amount }];
    default:
      return [];
  }
}

export function getWalletTransactionDelta(
  transaction: WalletBalanceTransaction,
  walletId: string,
): number {
  return getWalletTransactionDeltas(transaction)
    .filter((change) => change.walletId === walletId)
    .reduce((total, change) => total + change.delta, 0);
}

export function calculateWalletBalance(
  transactions: WalletBalanceTransaction[],
  walletId: string,
): number {
  return transactions.reduce(
    (balance, transaction) => balance + getWalletTransactionDelta(transaction, walletId),
    0,
  );
}

/**
 * Calculates cumulative real wallet balances for all wallets from non-rollover
 * transactions so Dashboard and Wallets always agree regardless of rollover settings.
 */
export function calculateCumulativeWalletBalances(
  transactions: WalletBalanceTransaction[],
  walletIds: string[],
): Map<string, number> {
  const balanceMap = new Map<string, number>();
  for (const id of walletIds) {
    balanceMap.set(id, 0);
  }

  for (const transaction of transactions) {
    if (isRolloverBalanceRow(transaction)) continue;
    for (const change of getWalletTransactionDeltas(transaction)) {
      balanceMap.set(
        change.walletId,
        (balanceMap.get(change.walletId) ?? 0) + change.delta,
      );
    }
  }

  return balanceMap;
}

/**
 * Calculates month-scoped wallet balances from a month's transactions
 * (including any rollover row for that month) so Dashboard, Wallets, and
 * Adjust Balance stay 100% consistent.
 */
export function calculateMonthlyWalletBalances(
  transactions: WalletBalanceTransaction[],
  walletIds: string[],
): Map<string, number> {
  const balanceMap = new Map<string, number>();
  for (const id of walletIds) {
    balanceMap.set(id, 0);
  }

  for (const transaction of transactions) {
    for (const change of getWalletTransactionDeltas(transaction)) {
      balanceMap.set(
        change.walletId,
        (balanceMap.get(change.walletId) ?? 0) + change.delta,
      );
    }
  }

  return balanceMap;
}
