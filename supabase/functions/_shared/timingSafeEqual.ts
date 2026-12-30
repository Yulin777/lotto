// Constant-time secret checks for Edge Functions (#43).
// `===` on strings stops at the first different character, so response timing
// can leak how much of a guessed secret was right. Both values are hashed with
// SHA-256 first (fixed 32-byte length), then every byte is compared.
// Residual timing signals that do not leak the secret itself: returning early
// when the header is missing or the secret is unset reveals presence, and the
// hash takes time proportional to input length (a length bucket).

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return new Uint8Array(digest);
}

/** True when a and b are the same string, compared in constant time. */
export async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha[i] ^ hb[i];
  return diff === 0;
}

/**
 * True when the Authorization header is `Bearer <secret>`.
 * Always false when the secret is missing or empty, so an unset secret never authorizes.
 */
export async function bearerMatches(
  authHeader: string | null,
  secret: string | undefined,
): Promise<boolean> {
  if (!authHeader || !secret) return false;
  return timingSafeEqual(authHeader, `Bearer ${secret}`);
}
