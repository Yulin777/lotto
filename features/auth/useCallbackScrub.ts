import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SCRUB_REASSERT_DELAYS_MS, scrubAuthParamsFromUrl } from '@/lib/authCallbackUrl';

/**
 * Re-asserts the clean callback URL after the router's own history sync (#270).
 *
 * CI history is the reason this exists rather than the `history.state`
 * passthrough alone: with the passthrough and a single immediate pass the
 * implicit-flow test still saw the tokens come back, and with a later pass it
 * did not. Until the router's own location matches the scrubbed URL (#289),
 * this timer is the mechanism, not a guess on top of one.
 */
export function useCallbackScrub(): void {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const timers = SCRUB_REASSERT_DELAYS_MS.map((ms) => setTimeout(scrubAuthParamsFromUrl, ms));
    return () => timers.forEach(clearTimeout);
  }, []);
}
