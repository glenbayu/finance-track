import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateCumulativeWalletBalances,
  calculateMonthlyWalletBalances,
  calculateWalletBalance,
  getWalletTransactionDelta,
  getWalletTransactionDeltas,
  isRolloverBalanceRow,
} from "../lib/transactions/wallet-balance.ts";

test("calculates wallet balances across income, expense, signed adjustments, and transfers", () => {
  const transactions = [
    { type: "income", amount: 100_000, wallet_id: "cash", destination_wallet_id: null },
    { type: "expense", amount: 25_000, wallet_id: "cash", destination_wallet_id: null },
    { type: "adjustment", amount: -12_000, wallet_id: "cash", destination_wallet_id: null },
    { type: "adjustment", amount: 7_000, wallet_id: "cash", destination_wallet_id: null },
    { type: "transfer", amount: 30_000, wallet_id: "cash", destination_wallet_id: "bank" },
    { type: "income", amount: 5_000, wallet_id: "bank", destination_wallet_id: null },
  ];

  assert.equal(calculateWalletBalance(transactions, "cash"), 40_000);
  assert.equal(calculateWalletBalance(transactions, "bank"), 35_000);
});

test("returns both sides of a transfer and signed adjustment deltas", () => {
  assert.deepEqual(
    getWalletTransactionDeltas({
      type: "transfer",
      amount: "12.50",
      wallet_id: "cash",
      destination_wallet_id: "bank",
    }),
    [
      { walletId: "cash", delta: -12.5 },
      { walletId: "bank", delta: 12.5 },
    ],
  );

  assert.equal(
    getWalletTransactionDelta({
      type: "adjustment",
      amount: -500,
      wallet_id: "cash",
      destination_wallet_id: null,
    }, "cash"),
    -500,
  );
});

test("ignores transactions that do not change a wallet and rejects invalid amounts", () => {
  assert.equal(
    getWalletTransactionDelta({
      type: "expense",
      amount: 100,
      wallet_id: "cash",
      destination_wallet_id: null,
    }, "bank"),
    0,
  );
  assert.throws(() => getWalletTransactionDeltas({
    type: "income",
    amount: "NaN",
    wallet_id: "cash",
    destination_wallet_id: null,
  }), /Nominal transaksi tidak valid/);
});

test("calculates cumulative wallet balances excluding rollover rows while keeping admin fees", () => {
  const transactions = [
    // Historical cash carried from prior months (no rollover row for cash)
    { type: "income", amount: 1_500_000, wallet_id: "cash", destination_wallet_id: null, note: "Gaji Okt" },
    { type: "expense", amount: 104_372, wallet_id: "cash", destination_wallet_id: null, note: "Makan Okt" },
    // Current month cash net +25.000
    { type: "income", amount: 100_000, wallet_id: "cash", destination_wallet_id: null, note: "Freelance Nov" },
    { type: "expense", amount: 75_000, wallet_id: "cash", destination_wallet_id: null, note: "Transport Nov" },
    // Bank has rollover row + admin fee + negative adjustment
    { type: "income", amount: 500_000, wallet_id: "bank", destination_wallet_id: null, note: "Sisa uang bulan kemarin (Rollover)", system_key: "rollover:2026-11:bank" },
    { type: "expense", amount: 6_500, wallet_id: "bank", destination_wallet_id: null, note: "Biaya Admin Rekening", system_key: "admin_fee:2026-10-31:bank" },
    { type: "adjustment", amount: -133_020, wallet_id: "bank", destination_wallet_id: null, note: "Koreksi saldo" },
  ];

  assert.equal(isRolloverBalanceRow({ note: "Sisa uang bulan kemarin (Rollover)" }), true);
  assert.equal(isRolloverBalanceRow({ note: "Biaya Admin Rekening", system_key: "admin_fee:2026-10-31:bank" }), false);

  const balances = calculateCumulativeWalletBalances(transactions, ["cash", "bank", "receivable"]);
  assert.equal(balances.get("cash"), 1_420_628);
  assert.equal(balances.get("bank"), -139_520);
  assert.equal(balances.get("receivable"), 0);
});

test("calculates month-scoped wallet balances including current month rollover rows", () => {
  const monthTransactions = [
    { type: "income", amount: 100_000, wallet_id: "cash", destination_wallet_id: null, note: "Sisa" },
    { type: "expense", amount: 75_000, wallet_id: "cash", destination_wallet_id: null, note: "Transport" },
    { type: "income", amount: 10_000, wallet_id: "bank", destination_wallet_id: null, note: "Sisa uang bulan kemarin (Rollover)", system_key: "rollover:2026-11:bank" },
    { type: "expense", amount: 149_520, wallet_id: "bank", destination_wallet_id: null, note: "Tagihan" },
    { type: "income", amount: 90_000, wallet_id: "receivable", destination_wallet_id: null, note: "Piutang" },
  ];

  const balances = calculateMonthlyWalletBalances(monthTransactions, ["cash", "bank", "receivable"]);
  assert.equal(balances.get("cash"), 25_000);
  assert.equal(balances.get("bank"), -139_520);
  assert.equal(balances.get("receivable"), 90_000);
});
