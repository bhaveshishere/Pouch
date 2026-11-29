/**
 * Drizzle wraps the driver's error, so the useful bit ("relation
 * \"users\" does not exist", "password authentication failed for user")
 * lives on `cause`. Flatten the chain so the fix is obvious from whatever
 * surface the error is shown on.
 */
export function describeDatabaseError(error: unknown): string {
  if (!(error instanceof Error)) return "Could not reach the database.";

  const parts = [error.message];
  let cause: unknown = (error as { cause?: unknown }).cause;

  for (let depth = 0; depth < 3 && cause instanceof Error; depth += 1) {
    if (!parts.includes(cause.message)) parts.push(cause.message);
    cause = (cause as { cause?: unknown }).cause;
  }

  return parts.join(" | ");
}

/** True when the database is reachable but the schema has not been pushed. */
export function isMissingSchemaError(error: unknown): boolean {
  return /does not exist/i.test(describeDatabaseError(error));
}
