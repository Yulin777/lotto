import type { DrawResult } from './types';

/**
 * A bundled snapshot of past draws, so a first launch with no network still has a
 * history to work with (#159).
 *
 * Expert Pick's filters (frequency, overdue, pairs, Avoid Past Winners) need draws, and
 * an install that has never been online has none: the app used to block Generate and
 * show an error instead.
 *
 * Two rules keep the offline path equal to the online one:
 *   * only the 6-of-37 era, because `fetchAllDraws` filters `max_number = 37`. The
 *     archive also holds draws from the 45- and 49-ball games, and mixing them would
 *     shift every filter and could produce numbers above 37;
 *   * the file is read with `require` inside the function, not a static import, so the
 *     129 KB archive is not pulled into the initial bundle for a path that only runs
 *     when there is no network.
 *
 * Format in the file is the compact `[draw, date, numbers, strong, maxNumber]` tuple.
 * It is the same fixture the tests read, which is what keeps the two paths honest: the
 * spec fails if the snapshot stops matching the live query.
 */
type Row = [number, string, number[], number, number];

/** The ball matrix of the current game, the same filter `fetchAllDraws` applies. */
export const CURRENT_MAX_NUMBER = 37;

let cached: DrawResult[] | null = null;

export function bundledDraws(): DrawResult[] {
  if (cached) return cached;
  const archive = require('./fixtures/archiveDraws.json') as Row[];
  cached = archive
    .filter((row) => row[4] === CURRENT_MAX_NUMBER)
    .map(([drawNumber, date, numbers, strongNumber]) => ({
      drawNumber,
      date,
      // The snapshot carries no draw time or prize total; the filters use neither.
      time: '',
      numbers,
      strongNumber,
      totalPrizes: 0,
    }));
  return cached;
}
