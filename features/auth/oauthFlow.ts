import { Platform } from 'react-native';

/**
 * The OAuth callback/fallback logic the sign-in screen and the /auth/callback
 * route share (#319, 3/6): callback param parsing, identity-already-linked
 * detection, and the one-retry fallback flags. Moved verbatim out of
 * signInScreen.tsx so the screen is rendering plus its handler, and this
 * logic can be tested below the screen level.
 */


/** Collect params from both the query string and the hash fragment of a URL. */
export function parseAuthCallbackParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const collect = (part: string) => {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const rawKey = eq === -1 ? pair : pair.slice(0, eq);
      const rawValue = eq === -1 ? '' : pair.slice(eq + 1);
      const decode = (s: string) => {
        try {
          return decodeURIComponent(s.replace(/\+/g, ' '));
        } catch {
          return s;
        }
      };
      params[decode(rawKey)] = decode(rawValue);
    }
  };

  const hashIndex = url.indexOf('#');
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf('?');
  if (queryIndex !== -1) collect(beforeHash.slice(queryIndex + 1));
  if (hash) collect(hash);
  return params;
}

type ErrorLike =
  | string
  | { code?: string | null; message?: string | null; error_code?: string | null; error_description?: string | null; error?: string | null }
  | Record<string, string>
  | null
  | undefined;

/**
 * True when an anonymous user tried to link a Google identity that already
 * belongs to an existing user (Supabase: error_code=identity_already_exists,
 * "Identity is already linked to another user").
 */
export function isIdentityAlreadyLinkedError(input: ErrorLike): boolean {
  if (!input) return false;
  const text =
    typeof input === 'string'
      ? input
      : Object.values(input)
          .filter((v): v is string => typeof v === 'string')
          .join(' ');
  const lower = text.toLowerCase();
  return (
    lower.includes('identity_already_exists') ||
    lower.includes('already linked') ||
    lower.includes('already exists')
  );
}

const FALLBACK_FLAG = 'lotto.oauth.existingAccountFallback';
let nativeFallbackFlag = false;

/** Marks that we already retried once via plain signInWithOAuth (prevents loops). */
export function markExistingAccountFallback(): void {
  nativeFallbackFlag = true;
  if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(FALLBACK_FLAG, '1');
    } catch {
      // ignore storage failures
    }
  }
}

export function hasExistingAccountFallback(): boolean {
  if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined') {
    try {
      return sessionStorage.getItem(FALLBACK_FLAG) === '1';
    } catch {
      return nativeFallbackFlag;
    }
  }
  return nativeFallbackFlag;
}

export function clearExistingAccountFallback(): void {
  nativeFallbackFlag = false;
  if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem(FALLBACK_FLAG);
    } catch {
      // ignore
    }
  }
}

/**
 * Native: who is allowed to start the existing-account fallback browser.
 * The sign-in screen claims it while its own auth session is open; otherwise
 * the /auth/callback route handles it (e.g. cold start from the deep link).
 */
let signInFlowActive = false;
export function setSignInFlowActive(active: boolean): void {
  signInFlowActive = active;
}
export function isSignInFlowActive(): boolean {
  return signInFlowActive;
}
