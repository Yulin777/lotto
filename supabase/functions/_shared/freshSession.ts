/**
 * A session is "fresh" when the access token was issued recently.
 *
 * Account deletion is the one action where a stolen or left-open session is
 * unrecoverable, so the server asks the user to have signed in again within
 * this window instead of trusting a token minted days ago (#46). The check is
 * on the token's own `iat`, which Supabase sets at sign-in and at refresh; a
 * refresh is an honest re-authentication of the same session, so a user who
 * opens the app and confirms the dialog is inside the window.
 */
export const FRESH_SESSION_MAX_AGE_SECONDS = 5 * 60;

export type SessionFreshness =
  | { fresh: true; issuedAt: number }
  | { fresh: false; reason: 'malformed' | 'stale'; issuedAt?: number };

/** Read the `iat` claim without verifying the signature: the caller verifies the token itself. */
export function issuedAtFromToken(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(atob(base64UrlToBase64(parts[1])));
    const iat = payload?.iat;
    return typeof iat === 'number' && Number.isFinite(iat) ? iat : null;
  } catch {
    return null;
  }
}

export function checkSessionFreshness(
  token: string,
  nowSeconds: number,
  maxAgeSeconds: number = FRESH_SESSION_MAX_AGE_SECONDS,
): SessionFreshness {
  const issuedAt = issuedAtFromToken(token);
  if (issuedAt === null) return { fresh: false, reason: 'malformed' };
  // A clock that runs behind would make a fresh token look future-dated; only
  // reject when it is genuinely older than the window.
  if (nowSeconds - issuedAt > maxAgeSeconds) return { fresh: false, reason: 'stale', issuedAt };
  return { fresh: true, issuedAt };
}

function base64UrlToBase64(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const remainder = padded.length % 4;
  return remainder === 0 ? padded : padded + '='.repeat(4 - remainder);
}
