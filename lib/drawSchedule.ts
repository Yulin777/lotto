import { useSyncExternalStore } from 'react';

const ISRAEL_TIMEZONE = 'Asia/Jerusalem';
const DRAW_DAYS = [2, 6] as const; // Tuesday, Saturday
// Pais closes Lotto sales at 22:45 Israel time (https://www.pais.co.il/, next-draw
// startDate); the draw itself follows a few minutes later.
const DRAW_TIME_HOUR = 22;
const DRAW_TIME_MINUTE = 45;
// The results window is the close plus or minus this grace: 22:00-23:30 around
// a 22:45 close. When Pais announces a different close (#90) the window moves
// with it instead of staying on those clock hours.
const RESULTS_GRACE_MINUTES = 45;
const RESULTS_WINDOW_START = 22; // 22:00
const RESULTS_WINDOW_END_HOUR = 23;
const RESULTS_WINDOW_END_MINUTE = 30; // 23:30

let _serverTimeOffset = 0;
let _announcedSalesClose: Date | null = null;

export function setServerTimeOffset(offsetMs: number): void {
  _serverTimeOffset = offsetMs;
}

export function getServerTimeOffset(): number {
  return _serverTimeOffset;
}

/**
 * The announced sales close of the upcoming draw (`next_draw.sales_close_at`).
 * Pais moves the close on some draws; the countdown, the results window and the
 * query staleTime follow it instead of the hardcoded 22:45 (#90).
 */
// A second announcement can arrive while the app is running (a refetch, a
// foreground sync). Without a subscription the screens that already rendered
// kept the schedule they were built with until their own timer fired, so the
// close is published to listeners too (#90 review).
const _announcedCloseListeners = new Set<() => void>();

export function setAnnouncedSalesClose(at: Date | null): void {
  const next = at && !Number.isNaN(at.getTime()) ? at : null;
  const changed = next?.getTime() !== _announcedSalesClose?.getTime();
  _announcedSalesClose = next;
  if (changed) _announcedCloseListeners.forEach((listener) => listener());
}

/** Subscribe to changes of the announced close. Returns the unsubscribe. */
export function subscribeAnnouncedSalesClose(listener: () => void): () => void {
  _announcedCloseListeners.add(listener);
  return () => {
    _announcedCloseListeners.delete(listener);
  };
}

/**
 * The announced close as reactive state, so a component re-renders when it
 * changes. `getStaleTime()` still reads the module value directly: a query
 * observer keeps the `staleTime` it was created with.
 */
export function useAnnouncedSalesClose(): Date | null {
  return useSyncExternalStore(
    subscribeAnnouncedSalesClose,
    getAnnouncedSalesClose,
    getAnnouncedSalesClose,
  );
}

export function getAnnouncedSalesClose(): Date | null {
  return _announcedSalesClose;
}

/**
 * An announcement older than this is data from a draw that already finished, so
 * it stops moving the schedule. It is deliberately long: the window has to stay
 * anchored to the close for the rest of the evening after the close passes.
 */
const ANNOUNCED_CLOSE_MAX_AGE_MS = 6 * 60 * 60 * 1000;

/**
 * How far ahead an announcement may move the schedule. Pais publishes the close
 * for the next draw, which is at most a few days out; anything beyond that is
 * stale or wrong data, and honouring it would skip a draw (#90).
 */
const ANNOUNCED_CLOSE_MAX_AHEAD_MS = 7 * 24 * 60 * 60 * 1000;

function readAnnouncedClose(announced?: Date | null): Date | null {
  const candidate = announced === undefined ? _announcedSalesClose : announced;
  if (!candidate || Number.isNaN(candidate.getTime())) return null;
  return candidate;
}

/**
 * Whether a close falls on a draw day, so it can move that draw's schedule.
 *
 * Pais closes on the draw day itself, or just after midnight when a holiday
 * shifts it, so a close in the small hours belongs to the draw whose day has
 * just ended. Any other date is not this schedule's close (#90).
 */
function closeBelongsToDrawDay(close: Date): boolean {
  const il = getIsraelTime(close);
  if ((DRAW_DAYS as readonly number[]).includes(il.dayOfWeek)) return true;
  if (il.hours >= 2) return false;
  const previousDay = getIsraelTime(new Date(close.getTime() - 24 * 60 * 60 * 1000));
  return (DRAW_DAYS as readonly number[]).includes(previousDay.dayOfWeek);
}

/** The close still ahead of `now` and belonging to a draw day, else null. */
function futureClose(now: Date, announced?: Date | null): Date | null {
  const close = readAnnouncedClose(announced);
  if (!close) return null;
  if (close.getTime() <= now.getTime()) return null;
  if (close.getTime() - now.getTime() > ANNOUNCED_CLOSE_MAX_AHEAD_MS) return null;
  if (!closeBelongsToDrawDay(close)) return null;
  return close;
}

/**
 * The close that anchors the results window at `now`: the announced instant
 * while it is recent, whether it is still ahead or just passed, else null.
 */
function windowClose(now: Date, announced?: Date | null): Date | null {
  const close = readAnnouncedClose(announced);
  if (!close) return null;
  if (now.getTime() - close.getTime() > ANNOUNCED_CLOSE_MAX_AGE_MS) return null;
  if (!closeBelongsToDrawDay(close)) return null;
  return close;
}

function sameIsraelDate(a: IsraelTime, b: IsraelTime): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

function getAdjustedNow(): Date {
  return new Date(Date.now() + _serverTimeOffset);
}

interface IsraelTime {
  dayOfWeek: number;
  hours: number;
  minutes: number;
  year: number;
  month: number;
  day: number;
}

function getIsraelTime(date: Date): IsraelTime {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: ISRAEL_TIMEZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
    hourCycle: 'h23',
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';

  const weekdayMap: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };

  return {
    dayOfWeek: weekdayMap[get('weekday')] ?? 0,
    hours: parseInt(get('hour'), 10),
    minutes: parseInt(get('minute'), 10),
    year: parseInt(get('year'), 10),
    month: parseInt(get('month'), 10),
    day: parseInt(get('day'), 10),
  };
}

/** Returns the UTC offset in ms for a given date in Israel timezone */
function getIsraelUtcOffsetMs(date: Date): number {
  const il = getIsraelTime(date);
  // Create a UTC date at the same calendar date/time as the Israel time
  const israelAsUtc = Date.UTC(il.year, il.month - 1, il.day, il.hours, il.minutes);
  // The offset is the difference between the "Israel calendar" time and the actual UTC time
  return israelAsUtc - date.getTime();
}

/** Create a Date for a specific Israel time on a specific date */
function makeIsraelDate(year: number, month: number, day: number, hour: number, minute: number): Date {
  // Start with an estimate: UTC date at the given time minus 2 or 3 hours
  const estimate = new Date(Date.UTC(year, month - 1, day, hour - 2, minute));
  const offset = getIsraelUtcOffsetMs(estimate);
  // 22:00 Israel time = 22:00 - offset/ms
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - offset);
}

export function isDrawDay(now?: Date): boolean {
  const d = now ?? getAdjustedNow();
  const il = getIsraelTime(d);
  return (DRAW_DAYS as readonly number[]).includes(il.dayOfWeek);
}

export function isResultsWindow(now?: Date, announcedClose?: Date | null): boolean {
  const d = now ?? getAdjustedNow();

  // An announced close owns its own window, so a close that runs past midnight
  // keeps the part of the window that falls on the next day (#90).
  //
  // It only owns it while `now` is inside that window. Once `next_draw` has moved
  // on to the following draw - which it does right after the draw night - the
  // announcement is days ahead and says nothing about tonight, so the draw that
  // just closed keeps the default window instead of losing it (#90 review).
  const close = windowClose(d, announcedClose);
  if (close) {
    const grace = RESULTS_GRACE_MINUTES * 60 * 1000;
    const delta = d.getTime() - close.getTime();
    if (Math.abs(delta) <= grace) return true;
    // A close on today's Israel date is tonight's draw, so it owns the window
    // outright: an earlier close ends the window earlier.
    if (sameIsraelDate(getIsraelTime(close), getIsraelTime(d))) return false;
    // Any other close is the following draw's, announced the moment the draw
    // night ends. It must not switch off the window for the draw that just
    // closed, which is what left Saturday's results unpolled (#90 review).
  }

  if (!isDrawDay(d)) return false;

  const il = getIsraelTime(d);
  const totalMinutes = il.hours * 60 + il.minutes;
  const windowStart = RESULTS_WINDOW_START * 60;
  const windowEnd = RESULTS_WINDOW_END_HOUR * 60 + RESULTS_WINDOW_END_MINUTE;
  return totalMinutes >= windowStart && totalMinutes <= windowEnd;
}

export function getNextDrawTime(now?: Date, announcedClose?: Date | null): Date {
  const d = now ?? getAdjustedNow();
  const il = getIsraelTime(d);
  const close = futureClose(d, announcedClose);

  // Tonight's draw is still ahead. Only an announcement for tonight may move it:
  // an announcement that already points at the next draw day must not skip this
  // one, which is what a stale or early `next_draw` row would otherwise do (#90).
  if ((DRAW_DAYS as readonly number[]).includes(il.dayOfWeek)) {
    const totalMinutes = il.hours * 60 + il.minutes;
    if (totalMinutes < DRAW_TIME_HOUR * 60 + DRAW_TIME_MINUTE) {
      if (close && sameIsraelDate(getIsraelTime(close), il)) return close;
      return makeIsraelDate(il.year, il.month, il.day, DRAW_TIME_HOUR, DRAW_TIME_MINUTE);
    }
  }

  // Any other day: the announced close for the upcoming draw day is the next
  // draw, so the countdown and every staleTime follow it (#90).
  if (close) return close;

  // Find next draw day
  let daysAhead = 1;
  for (let i = 1; i <= 7; i++) {
    const candidate = (il.dayOfWeek + i) % 7;
    if ((DRAW_DAYS as readonly number[]).includes(candidate)) {
      daysAhead = i;
      break;
    }
  }

  // Advance by daysAhead days from current Israel date
  const nextDate = new Date(Date.UTC(il.year, il.month - 1, il.day + daysAhead));
  const nextIl = getIsraelTime(nextDate);
  return makeIsraelDate(nextIl.year, nextIl.month, nextIl.day, DRAW_TIME_HOUR, DRAW_TIME_MINUTE);
}

export function getStaleTime(now?: Date, announcedClose?: Date | null): number {
  const d = now ?? getAdjustedNow();
  if (isResultsWindow(d, announcedClose)) return 0;
  const next = getNextDrawTime(d, announcedClose);
  return Math.max(0, next.getTime() - d.getTime());
}

export function isResultStale(drawDate: string, now?: Date): boolean {
  const d = now ?? getAdjustedNow();
  const drawDateObj = new Date(drawDate + 'T00:00:00Z');
  // Find the next draw time after the draw date
  // Add a day to the draw date to skip past it (draw already happened)
  const dayAfterDraw = new Date(drawDateObj.getTime() + 24 * 60 * 60 * 1000);
  const nextDrawAfter = getNextDrawTime(dayAfterDraw, null);
  // If that next draw time is in the past, the result is stale
  return nextDrawAfter.getTime() < d.getTime();
}

/**
 * staleTime for the cached draws list. The list is never fresh past the draw
 * time that follows the latest cached draw's date, so a client whose cache
 * missed later draws (e.g. a delayed sync) refetches instead of waiting for
 * the next upcoming draw.
 */
export function getDrawsStaleTime(
  latestCachedDrawDate: string | undefined,
  now?: Date,
  announcedClose?: Date | null,
): number {
  const d = now ?? getAdjustedNow();
  if (!latestCachedDrawDate) return 0;
  if (isResultStale(latestCachedDrawDate, d)) return 0;
  const dayAfter = new Date(new Date(latestCachedDrawDate + 'T00:00:00Z').getTime() + 24 * 60 * 60 * 1000);
  // Both ends take the announcement explicitly: without it the list went stale on
  // the hardcoded close while the rest of the app followed the announced one (#90).
  const expiresAt = getNextDrawTime(dayAfter, announcedClose).getTime();
  return Math.max(0, Math.min(getStaleTime(d, announcedClose), expiresAt - d.getTime()));
}
