/**
 * Cloudflare Turnstile tokens for anonymous sign-in (#49).
 *
 * Once CAPTCHA protection is on in the Supabase dashboard, an anonymous sign-in
 * that arrives without a token is rejected. The widget needs a browser, so it
 * lives behind a platform-specific gate (`features/auth/captchaGate`) and this
 * module is the seam: the auth provider asks for a token, the gate answers.
 *
 * Inert until `EXPO_PUBLIC_TURNSTILE_SITE_KEY` is set. With no site key every
 * request resolves to null immediately, so the app signs in exactly as it did
 * before and nothing renders.
 */

/** How long the auth provider waits for the widget before signing in without a token. */
const TOKEN_TIMEOUT_MS = 20_000;

export function turnstileSiteKey(): string {
  return process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY ?? '';
}

export function captchaEnabled(): boolean {
  return turnstileSiteKey().length > 0;
}

interface PendingRequest {
  id: number;
  timer: ReturnType<typeof setTimeout>;
  resolve: (token: string | null) => void;
}

let nextRequestId = 1;
let pending: PendingRequest | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

/** The gate subscribes so it knows when to mount the widget. */
export function subscribeToCaptchaRequests(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The request the gate should currently serve, or null when there is none. */
export function pendingCaptchaRequestId(): number | null {
  return pending?.id ?? null;
}

/**
 * A fresh token, or null when captcha is not configured, the widget fails, or it
 * does not answer in time. A token is single-use and short-lived, so this is
 * called per sign-in attempt and never cached.
 */
export function requestCaptchaToken(): Promise<string | null> {
  if (!captchaEnabled()) return Promise.resolve(null);

  // One widget at a time: a second request supersedes the first rather than
  // leaving it to time out behind a widget that will never answer it. The
  // superseded caller signs in without a token, which is the same outcome as its
  // own timeout - it just gets there at once instead of twenty seconds later.
  if (pending) {
    const superseded = pending;
    pending = null;
    clearTimeout(superseded.timer);
    superseded.resolve(null);
  }

  const id = nextRequestId++;
  return new Promise<string | null>((resolve) => {
    const timer = setTimeout(() => {
      if (pending?.id !== id) return;
      pending = null;
      notify();
      resolve(null);
    }, TOKEN_TIMEOUT_MS);

    pending = {
      id,
      timer,
      resolve: (token) => {
        clearTimeout(timer);
        resolve(token);
      },
    };
    notify();
  });
}

/** The gate's answer. Ignored when it belongs to a request that is no longer pending. */
export function deliverCaptchaToken(id: number, token: string | null): void {
  if (pending?.id !== id) return;
  const request = pending;
  pending = null;
  notify();
  request.resolve(token);
}

/** Test-only: drop any pending request so specs start from a clean seam. */
export function resetCaptchaState(): void {
  if (pending) {
    clearTimeout(pending.timer);
    pending = null;
  }
  listeners.clear();
  nextRequestId = 1;
}
