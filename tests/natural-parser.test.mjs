import assert from "node:assert/strict";
import test from "node:test";
import { parseNaturalTransaction } from "../lib/transactions/natural-parser.ts";

const wallets = [
  { id: "w-cash", name: "Cash", type: "cash" },
  { id: "w-mandiri", name: "Mandiri", type: "bank" },
  { id: "w-gopay", name: "GoPay", type: "e-wallet" },
];

const categories = [
  { id: "c-makan", name: "Makan & Minum", type: "expense" },
  { id: "c-transport", name: "Transportasi", type: "expense" },
  { id: "c-tagihan", name: "Tagihan & Langganan", type: "expense" },
  { id: "c-gaji", name: "Gaji", type: "income" },
  { id: "c-bonus", name: "Bonus", type: "income" },
];

const todayDate = "2026-12-02";

test("parses casual expense with rb suffix, wallet, and category hint", () => {
  const result = parseNaturalTransaction("kopi kenangan 28rb pakai cash", {
    wallets,
    categories,
    todayDate,
  });

  assert.equal(result.type, "expense");
  assert.equal(result.amount, 28_000);
  assert.equal(result.walletId, "w-cash");
  assert.equal(result.destinationWalletId, null);
  assert.equal(result.categoryId, "c-makan");
  assert.equal(result.note, "Kopi kenangan");
});

test("parses decimal million income and target wallet", () => {
  const result = parseNaturalTransaction("gaji bulanan 5,5jt masuk mandiri", {
    wallets,
    categories,
    todayDate,
  });

  assert.equal(result.type, "income");
  assert.equal(result.amount, 5_500_000);
  assert.equal(result.walletId, "w-mandiri");
  assert.equal(result.categoryId, "c-gaji");
  assert.equal(result.note, "Gaji bulanan");
});

test("parses transfer between two distinct wallets preserving order", () => {
  const result = parseNaturalTransaction("transfer 250k dari mandiri ke cash", {
    wallets,
    categories,
    todayDate,
  });

  assert.equal(result.type, "transfer");
  assert.equal(result.amount, 250_000);
  assert.equal(result.walletId, "w-mandiri");
  assert.equal(result.destinationWalletId, "w-cash");
  assert.equal(result.categoryId, null);
  assert.equal(result.note, "Transfer Mandiri ke Cash");
});

test("parses formal Rp amount and kemarin relative date", () => {
  const result = parseNaturalTransaction("beli bensin Rp 50.000 kemarin", {
    wallets,
    categories,
    todayDate,
  });

  assert.equal(result.type, "expense");
  assert.equal(result.amount, 50_000);
  assert.equal(result.categoryId, "c-transport");
  assert.equal(result.transactionDate, "2026-12-01");
  assert.equal(result.note, "Bensin");
});

test("handles empty or unparseable input without throwing", () => {
  const empty = parseNaturalTransaction("   ", { wallets, categories, todayDate });
  assert.equal(empty.amount, null);
  assert.equal(empty.note, "");

  const noAmount = parseNaturalTransaction("makan siang di kantin", {
    wallets,
    categories,
    todayDate,
  });
  assert.equal(noAmount.type, "expense");
  assert.equal(noAmount.amount, null);
  assert.equal(noAmount.categoryId, "c-makan");
});

test("detects QRIS and non-cash aliases to primary bank wallet without duplicating explicit wallets", () => {
  const qrisResult = parseNaturalTransaction("Bensin 50rb qris", {
    wallets,
    categories,
    todayDate,
  });
  assert.equal(qrisResult.type, "expense");
  assert.equal(qrisResult.amount, 50_000);
  assert.equal(qrisResult.walletId, "w-mandiri");
  assert.equal(qrisResult.categoryId, "c-transport");
  assert.equal(qrisResult.note, "Bensin");

  const krisResult = parseNaturalTransaction("Kopi 28rb kris", {
    wallets,
    categories,
    todayDate,
  });
  assert.equal(krisResult.walletId, "w-mandiri");
  assert.equal(krisResult.categoryId, "c-makan");
  assert.equal(krisResult.note, "Kopi");

  const explicitWalletResult = parseNaturalTransaction("Kopi 25rb qris gopay", {
    wallets,
    categories,
    todayDate,
  });
  assert.equal(explicitWalletResult.type, "expense");
  assert.equal(explicitWalletResult.walletId, "w-gopay");
  assert.equal(explicitWalletResult.destinationWalletId, null);
  assert.equal(explicitWalletResult.note, "Kopi");

  const multiBankWallets = [
    ...wallets,
    { id: "w-bca", name: "BCA", type: "bank" },
  ];
  const multiBankQris = parseNaturalTransaction("Bensin 50rb qris", {
    wallets: multiBankWallets,
    categories,
    todayDate,
  });
  assert.equal(multiBankQris.walletId, "w-mandiri");
  assert.equal(multiBankQris.destinationWalletId, null);
});
