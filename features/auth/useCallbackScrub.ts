import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SCRUB_REASSERT_DELAYS_MS, scrubAuthParamsFromUrl } from '@/lib/authCallbackUrl';

/**
 * Re-asserts the clean callback URL after the router's own history sync (#270).
 * The router syncs history on mount and can land after the callback's own scrub,
 * restoring the tokens; scrubbing twice closes that race.
 */
export function useCallbackScrub(): void {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const timers = SCRUB_REASSERT_DELAYS_MS.map((ms) => setTimeout(scrubAuthParamsFromUrl, ms));
    return () => timers.forEach(clearTimeout);
  }, []);
}
