const ISRAEL_TIMEZONE = 'Asia/Jerusalem';
const DRAW_DAYS = [2, 6] as const; // Tuesday, Saturday
// Pais closes Lotto sales at 22:45 Israel time (https://www.pais.co.il/, next-draw
// startDate); the draw itself follows a few minutes later.
const DRAW_TIME_HOUR = 22;
const DRAW_TIME_MINUTE = 45;
const RESULTS_WINDOW_START = 22; // 22:00
const RESULTS_WINDOW_END_HOUR = 23;
const RESULTS_WINDOW_END_MINUTE = 30; // 23:30

let _serverTimeOffset = 0;

export function setServerTimeOffset(offsetMs: number): void {
  _serverTimeOffset = offsetMs;
}

export function getServerTimeOffset(): number {
  return _serverTimeOffset;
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

export function isResultsWindow(now?: Date): boolean {
  const d = now ?? getAdjustedNow();
  if (!isDrawDay(d)) return false;
  const il = getIsraelTime(d);
  const totalMinutes = il.hours * 60 + il.minutes;
  const windowStart = RESULTS_WINDOW_START * 60;
  const windowEnd = RESULTS_WINDOW_END_HOUR * 60 + RESULTS_WINDOW_END_MINUTE;
  return totalMinutes >= windowStart && totalMinutes <= windowEnd;
}

export function getNextDrawTime(now?: Date): Date {
  const d = now ?? getAdjustedNow();
  const il = getIsraelTime(d);

  // If today is a draw day and before draw time, return today at 22:45
  if ((DRAW_DAYS as readonly number[]).includes(il.dayOfWeek)) {
    const totalMinutes = il.hours * 60 + il.minutes;
    if (totalMinutes < DRAW_TIME_HOUR * 60 + DRAW_TIME_MINUTE) {
      return makeIsraelDate(il.year, il.month, il.day, DRAW_TIME_HOUR, DRAW_TIME_MINUTE);
    }
  }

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

export function getStaleTime(now?: Date): number {
  const d = now ?? getAdjustedNow();
  if (isResultsWindow(d)) return 0;
  const next = getNextDrawTime(d);
  return Math.max(0, next.getTime() - d.getTime());
}

export function isResultStale(drawDate: string, now?: Date): boolean {
  const d = now ?? getAdjustedNow();
  const drawDateObj = new Date(drawDate + 'T00:00:00Z');
  // Find the next draw time after the draw date
  // Add a day to the draw date to skip past it (draw already happened)
  const dayAfterDraw = new Date(drawDateObj.getTime() + 24 * 60 * 60 * 1000);
  const nextDrawAfter = getNextDrawTime(dayAfterDraw);
  // If that next draw time is in the past, the result is stale
  return nextDrawAfter.getTime() < d.getTime();
}

/**
 * staleTime for the cached draws list. The list is never fresh past the draw
 * time that follows the latest cached draw's date, so a client whose cache
 * missed later draws (e.g. a delayed sync) refetches instead of waiting for
 * the next upcoming draw.
 */
export function getDrawsStaleTime(latestCachedDrawDate: string | undefined, now?: Date): number {
  const d = now ?? getAdjustedNow();
  if (!latestCachedDrawDate) return 0;
  if (isResultStale(latestCachedDrawDate, d)) return 0;
  const dayAfter = new Date(new Date(latestCachedDrawDate + 'T00:00:00Z').getTime() + 24 * 60 * 60 * 1000);
  const expiresAt = getNextDrawTime(dayAfter).getTime();
  return Math.max(0, Math.min(getStaleTime(d), expiresAt - d.getTime()));
}
