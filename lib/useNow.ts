import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * The current time as state, refreshed every minute and on app foreground.
 *
 * Reading `new Date()` during render is impure, and under the React Compiler
 * (#95) a render-time `now` can be memoised past the draw close it was meant
 * to observe. Components that decide from the clock subscribe here instead,
 * so the value they render with is explicit state with a known freshness.
 */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const interval = setInterval(tick, intervalMs);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [intervalMs]);

  return now;
}
