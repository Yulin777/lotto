import { bearerMatches } from './timingSafeEqual.ts';
import { supabaseAdmin } from './supabaseAdmin.ts';
import type { Logger } from './log.ts';

/**
 * One authorization decision for the draw pipeline (#314).
 *
 * `fetchDrawResults` and `ingestDrawPrizes` accept the same two callers: pg_cron with
 * the `CRON_SECRET` secret, and the scheduler holding a secret in Supabase Vault. They
 * carried a copy each, which is how a security decision drifts: a hardening applied to
 * one file leaves the other open.
 *
 * The prefix rule is the fix for the looseness the #224 review found. The old code fed
 * `authHeader.replace(/^Bearer\s+/i, '')` to the Vault check, so a header that never
 * said `Bearer` was passed through unchanged and compared as a bare secret. Now the
 * header has to be a well-formed `Bearer <token>` before anything is compared.
 */
const BEARER = /^Bearer\s+(\S+)$/i;

/** The token in an `Authorization: Bearer <token>` header, or null when it is not one. */
export function bearerCandidate(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const match = BEARER.exec(authHeader.trim());
  return match ? match[1] : null;
}

/**
 * True when the caller is the cron job or the scheduler.
 *
 * The cron comparison stays on the whole header through `bearerMatches`, which compares
 * in constant time; the Vault comparison uses the parsed token, so the RPC sees the
 * secret and not the scheme.
 */
export async function isAuthorized(log: Logger, authHeader: string | null): Promise<boolean> {
  const candidate = bearerCandidate(authHeader);
  if (!candidate) return false;

  if (await bearerMatches(authHeader, Deno.env.get('CRON_SECRET'))) return true;

  const { data, error } = await supabaseAdmin.rpc('lotto_check_fetch_secret', { candidate });
  if (error) {
    log.error('secret check failed:', error.message);
    return false;
  }
  return data === true;
}
