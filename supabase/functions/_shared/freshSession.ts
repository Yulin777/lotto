/**
 * How recent a sign-in must be before an irreversible account action.
 *
 * Account deletion is the one action where a stolen or left-open session is
 * unrecoverable, so the server asks for a recent *sign-in*, not a recent token.
 * The token's own `iat` is not evidence of that: every session refresh mints a
 * new one, so a session left open for a week still carries a fresh `iat`. The
 * value to check is the authentication timestamp Supabase records at the actual
 * sign-in (`user.last_sign_in_at`), which a refresh does not move (#46).
 */
export const FRESH_SIGN_IN_MAX_AGE_SECONDS = 5 * 60;

export type SignInFreshness =
  | { fresh: true; signedInAt: number }
  | { fresh: false; reason: 'missing' | 'stale'; signedInAt?: number };

export function checkSignInFreshness(
  lastSignInAt: string | null | undefined,
  nowSeconds: number,
  maxAgeSeconds: number = FRESH_SIGN_IN_MAX_AGE_SECONDS,
): SignInFreshness {
  const signedInAt = lastSignInAt ? Math.floor(new Date(lastSignInAt).getTime() / 1000) : NaN;
  if (!Number.isFinite(signedInAt)) return { fresh: false, reason: 'missing' };
  // A clock that runs behind would make a fresh sign-in look future-dated; only
  // reject when it is genuinely older than the window.
  if (nowSeconds - signedInAt > maxAgeSeconds) return { fresh: false, reason: 'stale', signedInAt };
  return { fresh: true, signedInAt };
}

/**
 * Whether the recent-sign-in rule applies to this user at all.
 *
 * An anonymous session has no sign-in to repeat: there is no password, no
 * provider, nothing to re-authenticate with, and Supabase may leave its
 * `last_sign_in_at` null. Refusing those users would leave them with an account
 * they can never delete (#46 review). The rule is for real identities.
 *
 * The accepted cost: an anonymous session has no freshness check at all, so a
 * stolen one can delete the account and its sets. That is the trade - there is
 * nothing to re-authenticate an anonymous user with - and it is recorded here so
 * nobody reads the exemption as an oversight (#46 review).
 */
export function freshnessAppliesTo(user: { is_anonymous?: boolean | null }): boolean {
  return user.is_anonymous !== true;
}
