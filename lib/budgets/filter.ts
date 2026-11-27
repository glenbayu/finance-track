const SYSTEM_ROLLOVER_CATEGORY_NAMES = new Set([
  "defisit bulan kemarin",
  "sisa uang bulan kemarin",
]);

/**
 * Identifies auto-generated rollover categories that should not appear
 * in the user's monthly budget planning list.
 */
export function isSystemRolloverCategory(name: string | null | undefined): boolean {
  if (!name) return false;
  return SYSTEM_ROLLOVER_CATEGORY_NAMES.has(name.trim().toLowerCase());
}
