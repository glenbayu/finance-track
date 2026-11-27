export function isMissingRelationError(
  error: { code?: string | null; message?: string | null } | null | undefined,
): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  if (code === "42P01" || code === "42883" || code === "PGRST205" || code === "PGRST202") {
    return true;
  }
  const message = error.message ?? "";
  return /does not exist|could not find the (table|function)/i.test(message);
}
