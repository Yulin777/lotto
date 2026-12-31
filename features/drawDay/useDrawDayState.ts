import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { getNextDrawTime, useAnnouncedSalesClose } from '@/lib/drawSchedule';

export type DrawDayPhase = 'inactive' | 'countdown' | 'resultsWindow' | 'resultsReady';

export interface DrawDayState {
  phase: DrawDayPhase;
  bannerText: string;
}

const ISRAEL_TIMEZONE = 'Asia/Jerusalem';
const DRAW_DAYS = [2, 6] as const; // Tuesday, Saturday
const DRAW_TIME_MINUTES = 22 * 60 + 45; // sales close / draw at 22:45 Israel time
// "Results are in" stays up from when the draw's results appear until 08:00
// Israel time the next morning.
const RESULTS_READY_END_MINUTES = 8 * 60;

interface IsraelParts {
  dayOfWeek: number;
  minutesOfDay: number;
  /** Israel calendar date as YYYY-MM-DD. */
  date: string;
}

function getIsraelParts(d: Date): IsraelParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ISRAEL_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekdayMap: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };
  return {
    dayOfWeek: weekdayMap[get('weekday')] ?? 0,
    minutesOfDay: parseInt(get('hour'), 10) * 60 + parseInt(get('minute'), 10),
    date: `${get('year')}-${get('month')}-${get('day')}`,
  };
}

/** Shift a YYYY-MM-DD calendar date by whole days. */
function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * The most recent scheduled draw (Tue/Sat 22:45 Israel time) at or before now,
 * plus whether `now` is still before 08:00 the morning after it.
 */
export function getLastScheduledDraw(now: Date): { date: string; inResultsReadyWindow: boolean } {
  const il = getIsraelParts(now);
  const todayIsDrawDay = (DRAW_DAYS as readonly number[]).includes(il.dayOfWeek);

  if (todayIsDrawDay && il.minutesOfDay >= DRAW_TIME_MINUTES) {
    return { date: il.date, inResultsReadyWindow: true };
  }

  // Before today's draw (or not a draw day): look back for the previous draw day.
  for (let back = todayIsDrawDay ? 1 : 0; back <= 7; back++) {
    const candidate = shiftDate(il.date, -back);
    if ((DRAW_DAYS as readonly number[]).includes(weekdayOf(candidate))) {
      const morningAfter = back === 1 && il.minutesOfDay < RESULTS_READY_END_MINUTES;
      return { date: candidate, inResultsReadyWindow: morningAfter };
    }
  }
  // Unreachable: a draw day occurs every 3-4 days.
  return { date: il.date, inResultsReadyWindow: false };
}

function countdownState(now: Date): DrawDayState {
  const diffMs = getNextDrawTime(now).getTime() - now.getTime();
  const totalMinutes = Math.max(0, Math.ceil(diffMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const bannerText = hours > 0 ? `Draw in ${hours}h ${minutes}m` : `Draw in ${minutes}m`;
  return { phase: 'countdown', bannerText };
}

/**
 * Computes the top banner state from the current time and the latest known
 * draw's date (YYYY-MM-DD). Pure function — testable without hooks.
 *
 * - "Results are in" only when the latest draw is the most recent scheduled
 *   draw and we are still within its results window (draw time until 08:00 the
 *   next morning). A late backfill of an older draw never triggers it.
 * - From 22:45 on a draw day until that draw's results appear (within the same
 *   window): "Draw happening now...".
 * - Otherwise, on a draw day: countdown to the 22:45 sales close.
 * - On non-draw days: hidden (phase 'inactive'), with the countdown text kept.
 */
export function computeDrawDayState(
  now: Date,
  hasSets: boolean,
  latestDrawDate: string | null | undefined,
): DrawDayState {
  const last = getLastScheduledDraw(now);
  const latestDate = latestDrawDate ? latestDrawDate.slice(0, 10) : null;
  const latestIsLastDraw = latestDate !== null && latestDate >= last.date;

  if (last.inResultsReadyWindow) {
    if (latestIsLastDraw) {
      const text = hasSets
        ? 'Results are in \u2014 reveal your sets'
        : 'Results are in \u2014 check the winning numbers';
      return { phase: 'resultsReady', bannerText: text };
    }
    return { phase: 'resultsWindow', bannerText: 'Draw happening now...' };
  }

  // The countdown bar only shows on a draw day. On other days the banner is
  // hidden, but the countdown text is still returned for the Home prize card.
  const countdown = countdownState(now);
  const il = getIsraelParts(now);
  const todayIsDrawDay = (DRAW_DAYS as readonly number[]).includes(il.dayOfWeek);
  return todayIsDrawDay ? countdown : { ...countdown, phase: 'inactive' };
}

/**
 * Hook that provides draw day state, re-computing every minute
 * and on app foreground. Uses its own clock to avoid stale `now`.
 */
export function useDrawDayState(
  hasSets: boolean,
  latestDrawDate: string | null | undefined,
): DrawDayState {
  // Use refs to avoid stale closures in the interval/AppState callbacks
  const hasSetsRef = useRef(hasSets);
  const latestDrawDateRef = useRef(latestDrawDate);
  hasSetsRef.current = hasSets;
  latestDrawDateRef.current = latestDrawDate;

  const compute = useCallback(
    () => computeDrawDayState(new Date(), hasSetsRef.current, latestDrawDateRef.current),
    [],
  );

  const [state, setState] = useState(() => compute());

  // A new announced close changes the countdown immediately instead of waiting
  // for the next minute tick (#90 review).
  const announcedClose = useAnnouncedSalesClose();

  useEffect(() => {
    // Re-compute when inputs change
    setState((prev) => {
      const next = compute();
      return prev.phase === next.phase && prev.bannerText === next.bannerText ? prev : next;
    });
  }, [hasSets, latestDrawDate, compute, announcedClose]);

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

/**
 * True when the most recent scheduled draw has closed, its results window
 * (until 08:00 the next morning) is over, and its results are still not stored.
 * The jackpot row then still describes that closed draw, so it must not be
 * shown as the upcoming prize.
 */
export function isLatestDrawMissingAfterWindow(
  now: Date,
  latestDrawDate: string | null | undefined,
): boolean {
  const last = getLastScheduledDraw(now);
  if (last.inResultsReadyWindow) return false;
  if (!latestDrawDate) return false;
  return latestDrawDate.slice(0, 10) < last.date;
}
