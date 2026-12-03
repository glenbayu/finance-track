import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAiReviewFingerprint,
  computeWeekdayVsWeekend,
  parseAiReviewResponse,
} from "../lib/reports/ai-review.ts";

test("computes weekday vs weekend spending accurately across calendar dates", () => {
  const stats = computeWeekdayVsWeekend([
    { transaction_date: "2026-12-04", amount: 50000 }, // Friday
    { transaction_date: "2026-12-05", amount: 120000 }, // Saturday
    { transaction_date: "2026-12-06", amount: 80000 }, // Sunday
    { transaction_date: "2026-02-30", amount: 999999 }, // Impossible date ignored
  ]);

  assert.deepEqual(stats, {
    weekdayTotal: 50000,
    weekdayCount: 1,
    weekendTotal: 200000,
    weekendCount: 2,
  });
});

test("builds deterministic fingerprints and detects budget or total changes", () => {
  const base = {
    month: "2026-12",
    totalIncome: 5000000,
    totalExpense: 2100000,
    transactionCount: 18,
    previousExpense: 1800000,
    totalBudget: 3000000,
    totalBudgetSpent: 2100000,
    budgetCount: 3,
  };

  assert.equal(buildAiReviewFingerprint(base), buildAiReviewFingerprint({ ...base }));
  assert.notEqual(
    buildAiReviewFingerprint(base),
    buildAiReviewFingerprint({ ...base, totalExpense: 2150000 }),
  );
  assert.notEqual(
    buildAiReviewFingerprint(base),
    buildAiReviewFingerprint({ ...base, totalBudget: 3500000 }),
  );
});

test("parses valid or markdown-fenced AI review JSON and rejects invalid payloads", () => {
  const fenced = [
    "```json",
    JSON.stringify({
      status: "healthy",
      statusLabel: "Sehat",
      headline: "Arus kas Desember 2026 surplus Rp 2.900.000.",
      findings: [
        {
          title: "Makan dominan",
          detail: "Kategori Makan mengambil 45% total pengeluaran.",
          tone: "neutral",
        },
      ],
      tips: [
        {
          action: "Batasi jajan akhir pekan agar lebih hemat.",
          impact: "Hemat ~Rp 200.000/bln",
        },
      ],
    }),
    "```",
  ].join("\n");

  const parsed = parseAiReviewResponse(fenced, "2026-12-03T00:25:00.000Z");
  assert.ok(parsed);
  assert.equal(parsed.status, "healthy");
  assert.equal(parsed.statusLabel, "Sehat");
  assert.equal(parsed.findings.length, 1);
  assert.equal(parsed.tips.length, 1);

  assert.equal(parseAiReviewResponse("not json", "2026-12-03T00:25:00.000Z"), null);
  assert.equal(
    parseAiReviewResponse(JSON.stringify({ status: "healthy", headline: "Ok", findings: [] }), "2026-12-03T00:25:00.000Z"),
    null,
  );
});
