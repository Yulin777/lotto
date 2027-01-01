import { Platform } from 'react-native';

/**
 * Drops the OAuth query and hash from the address bar while staying on the same
 * path (#109). A web export served under a sub-path must not be rewritten to a
 * root-relative literal, or the user lands outside the app.
 *
 * The router's own history state is passed through: writing `null` drops it, and
 * expo-router's next sync then rebuilds the URL from its own location - which
 * puts the tokens straight back (#270).
 */
export function scrubAuthParamsFromUrl(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const path = window.location.pathname;
  window.history.replaceState(window.history.state, '', path);
}

/**
 * Scrub once, then again after the router has had its turn. Its history sync can
 * land after the first pass, and under load (four Playwright workers) it does.
 */
export const SCRUB_REASSERT_DELAYS_MS = [0, 250] as const;
