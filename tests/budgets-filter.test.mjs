import test from "node:test";
import assert from "node:assert/strict";
import { isSystemRolloverCategory } from "../lib/budgets/filter.ts";

test("identifies auto-rollover system categories regardless of casing or whitespace", () => {
  assert.equal(isSystemRolloverCategory("Defisit Bulan Kemarin"), true);
  assert.equal(isSystemRolloverCategory("  defisit bulan kemarin  "), true);
  assert.equal(isSystemRolloverCategory("Sisa Uang Bulan Kemarin"), true);
  assert.equal(isSystemRolloverCategory("SISA UANG BULAN KEMARIN"), true);
});

test("keeps regular expense categories and handles null/empty safely", () => {
  assert.equal(isSystemRolloverCategory("Jajan"), false);
  assert.equal(isSystemRolloverCategory("Belanja/Kebutuhan"), false);
  assert.equal(isSystemRolloverCategory("Tagihan & Langganan"), false);
  assert.equal(isSystemRolloverCategory(""), false);
  assert.equal(isSystemRolloverCategory(null), false);
  assert.equal(isSystemRolloverCategory(undefined), false);
});
