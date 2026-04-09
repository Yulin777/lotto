import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { isDrawDay, isResultsWindow, getNextDrawTime } from '@/lib/drawSchedule';

export type DrawDayPhase = 'inactive' | 'countdown' | 'resultsWindow' | 'resultsReady';

export interface DrawDayState {
  phase: DrawDayPhase;
  bannerText: string;
}

/**
 * Computes draw day state from the current time.
 * Pure function — testable without hooks.
 */
export function computeDrawDayState(
  now: Date,
  hasSets: boolean,
  hasNewResults: boolean,
): DrawDayState {
  if (!isDrawDay(now)) {
    return { phase: 'inactive', bannerText: '' };
  }

  // After results have arrived
  if (hasNewResults) {
    const text = hasSets
      ? 'Results are in \u2014 reveal your sets'
      : 'Results are in \u2014 check the winning numbers';
    return { phase: 'resultsReady', bannerText: text };
  }

  // During results window (22:00-23:30)
  if (isResultsWindow(now)) {
    return { phase: 'resultsWindow', bannerText: 'Draw happening now...' };
  }

  // Countdown to draw
  const nextDraw = getNextDrawTime(now);
  const diffMs = nextDraw.getTime() - now.getTime();

  if (diffMs <= 0) {
    // Past draw time but not yet in results window — treat as results window
    return { phase: 'resultsWindow', bannerText: 'Draw happening now...' };
  }

  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  let bannerText: string;
  if (hours > 0) {
    bannerText = `Draw in ${hours}h ${minutes}m`;
  } else {
    bannerText = `Draw in ${minutes}m`;
  }

  return { phase: 'countdown', bannerText };
}

/**
 * Hook that provides draw day state, re-computing every minute
 * and on app foreground. Uses its own clock to avoid stale `now`.
 */
export function useDrawDayState(hasSets: boolean, hasNewResults: boolean): DrawDayState {
  // Use refs to avoid stale closures in the interval/AppState callbacks
  const hasSetsRef = useRef(hasSets);
  const hasNewResultsRef = useRef(hasNewResults);
  hasSetsRef.current = hasSets;
  hasNewResultsRef.current = hasNewResults;

  const compute = useCallback(
    () => computeDrawDayState(new Date(), hasSetsRef.current, hasNewResultsRef.current),
    [],
  );

  const [state, setState] = useState(() => compute());

  useEffect(() => {
    // Re-compute when inputs change
    setState((prev) => {
      const next = compute();
      return prev.phase === next.phase && prev.bannerText === next.bannerText ? prev : next;
    });
  }, [hasSets, hasNewResults, compute]);

  useEffect(() => {
    // Update every minute
    const interval = setInterval(() => {
      setState((prev) => {
        const next = compute();
        return prev.phase === next.phase && prev.bannerText === next.bannerText ? prev : next;
      });
    }, 60_000);

    // Recalculate on app foreground
    const handleAppState = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        setState((prev) => {
          const next = compute();
          return prev.phase === next.phase && prev.bannerText === next.bannerText ? prev : next;
        });
      }
    };
    const sub = AppState.addEventListener('change', handleAppState);

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [compute]);

  return state;
}
