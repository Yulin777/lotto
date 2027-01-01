import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { scrubAuthParamsFromUrl } from '@/lib/authCallbackUrl';

/**
 * Drops the OAuth params from the address bar and from the router's own location
 * (#109, #270, #289).
 *
 * The scrub alone is not enough: expo-router parses the callback URL at boot and
 * writes the address bar back from its location on its next history sync, which
 * put the tokens back. The 250ms re-assert that used to cover that was a guess at
 * when the sync runs and left timers alive past the screen. Clearing the params
 * the router holds is the actual fix: its location then matches the scrubbed URL,
 * so a later sync has nothing to restore.
 *
 * Clearing beats a replace navigation to the same path for one reason: replace
 * remounts this screen, which cancels the code exchange the callback is in the
 * middle of running.
 *
 * There is deliberately no one-shot guard. Both steps are idempotent and the
 * effect terminates once the params are gone, so a first attempt that ran before
 * the router had populated its params is followed by another that does the work,
 * instead of being recorded as done.
 */
export function useCallbackScrub(): void {
  const router = useRouter();
  const params = useLocalSearchParams();

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Deferred one task, and only for ordering: the screen reads the callback URL
    // in its own effect, so scrubbing synchronously here would remove the code
    // before the exchange can read it. This is not the old 250ms guess at when the
    // router syncs — the param clearing below is what replaces that.
    const timer = setTimeout(() => {
      scrubAuthParamsFromUrl();
      const keys = Object.keys(params);
      if (keys.length === 0) return;
      router.setParams(Object.fromEntries(keys.map((key) => [key, undefined])));
    }, 0);
    return () => clearTimeout(timer);
  }, [params, router]);
}
