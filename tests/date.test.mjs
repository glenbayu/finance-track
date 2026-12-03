import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDateInTimeZone,
  getCurrentHourInTimeZone,
  getDateDaysAgo,
  getMonthRange,
  getRecentMonths,
  isDateValue,
} from "../lib/utils/date.ts";
import {
  formatDate,
  formatLongDate,
  formatMonthLabel,
  formatRupiah,
  formatShortMonthLabel,
  formatShortMonthYear2,
} from "../lib/utils/format.ts";
import { formatCompactNumberID, formatCurrency } from "../lib/utils/currency.ts";

test("formats business dates using Asia/Jakarta at UTC month boundaries", () => {
  assert.equal(formatDateInTimeZone(new Date("2026-10-31T16:59:59.999Z")), "2026-10-31");
  assert.equal(formatDateInTimeZone(new Date("2026-10-31T17:00:00.000Z")), "2026-11-01");
});

test("accepts real calendar dates and rejects impossible dates", () => {
  assert.equal(isDateValue("2024-02-29"), true);
  assert.equal(isDateValue("2026-02-29"), false);
  assert.equal(isDateValue("2026-04-31"), false);
  assert.equal(isDateValue("2026-13-01"), false);
  assert.equal(isDateValue("not-a-date"), false);
});

test("returns month ranges and recent months across year boundaries", () => {
  assert.deepEqual(getMonthRange("2026-12"), {
    start: "2026-12-01",
    end: "2027-01-01",
  });
  assert.deepEqual(getRecentMonths(3, "2027-01"), ["2026-11", "2026-12", "2027-01"]);
});

test("computes Asia/Jakarta greeting hour, day offsets, and stable date formatting", () => {
  assert.equal(getCurrentHourInTimeZone(new Date("2026-11-26T17:00:00.000Z")), 0);
  assert.equal(getCurrentHourInTimeZone(new Date("2026-11-27T02:30:00.000Z")), 9);
  assert.equal(getDateDaysAgo(0, new Date("2026-11-26T17:30:00.000Z")), "2026-11-27");
  assert.equal(getDateDaysAgo(1, new Date("2026-11-26T17:30:00.000Z")), "2026-11-26");
  assert.match(formatDate("2026-11-01"), /01\s+Nov\s+2026/i);
  assert.match(formatMonthLabel("2026-11"), /November\s+2026/i);
  assert.equal(formatDate("2026-08-05"), "05 Agu 2026");
  assert.equal(formatMonthLabel("2026-08"), "Agustus 2026");
  assert.equal(formatShortMonthLabel("2026-08"), "Agu 2026");
  assert.equal(formatShortMonthYear2("2026-08"), "Agu 26");
});

test("formats currency, compact numbers, and dates deterministically without ICU drift", () => {
  assert.equal(formatRupiah(0), "Rp 0");
  assert.equal(formatRupiah(1904000), "Rp 1.904.000");
  assert.equal(formatRupiah(-50000), "-Rp 50.000");
  assert.equal(formatRupiah(-0.2), "Rp 0");

  assert.equal(formatCurrency(1904000, "IDR"), "Rp 1.904.000");
  assert.equal(formatCurrency(12.5, "USD"), "$12,5");
  assert.equal(formatCurrency(-1500, "JPY"), "-¥1.500");

  assert.equal(formatCompactNumberID(500), "500");
  assert.equal(formatCompactNumberID(50000), "50rb");
  assert.equal(formatCompactNumberID(1500000), "1,5jt");
  assert.equal(formatCompactNumberID(999999), "1jt");
  assert.equal(formatCompactNumberID(-2500000), "-2,5jt");

  assert.equal(formatDate("2026-08-15T17:30:00.000Z"), "16 Agu 2026");
  assert.equal(formatLongDate("2026-08-15T12:00:00.000Z"), "15 Agustus 2026");
  assert.equal(formatLongDate("invalid"), null);
});
