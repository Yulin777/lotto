/**
 * Read the `reason` an edge function put in its refusal body.
 *
 * `supabase.functions.invoke` surfaces a non-2xx answer as an error with the
 * response attached as `context`. Reading the reason lets the screen say what
 * to do (sign in again, for instance) instead of a generic failure, and it
 * never throws: a body that is not JSON just means no reason (#46).
 */
export async function refusalReason(error: unknown): Promise<string | undefined> {
  const context = (error as { context?: { json?: () => Promise<{ reason?: unknown }> } })?.context;
  try {
    const body = await context?.json?.();
    return typeof body?.reason === 'string' ? body.reason : undefined;
  } catch {
    return undefined;
  }
}
