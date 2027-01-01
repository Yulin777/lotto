import archive from './fixtures/archiveDraws.json';
import type { DrawResult } from './types';

/**
 * A bundled snapshot of past draws, so a first launch with no network still has a
 * history to work with (#159).
 *
 * Expert Pick's filters (frequency, overdue, pairs, Avoid Past Winners) need draws, and
 * an install that has never been online has none: the app used to block Generate and
 * show an error instead. The snapshot is the same archive the tests use, so it cannot
 * drift from the real data shape; it is a starting point, not a replacement, and the
 * live fetch overwrites it as soon as one succeeds.
 *
 * Format in the file is the compact `[draw, date, numbers, strong, maxNumber]` tuple.
 */
type Row = [number, string, number[], number, number];

let cached: DrawResult[] | null = null;

export function bundledDraws(): DrawResult[] {
  if (cached) return cached;
  cached = (archive as Row[]).map(([drawNumber, date, numbers, strongNumber]) => ({
    drawNumber,
    date,
    // The snapshot carries no draw time or prize total; neither is used by the filters.
    time: '',
    numbers,
    strongNumber,
    totalPrizes: 0,
  }));
  return cached;
}
