import type { TimeRange } from './analyticsTypes.ts';
import { COUNT_RANGE_SIZES } from './analyticsTypes.ts';

// Range cutoffs shared by the Analytics screen and the precompute (#112).

export function getCutoffDateIso(range: TimeRange, now: Date = new Date()): string | null {
  if (range === 'all_time') return null;
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  let cutoff: Date;
  switch (range) {
    case 'last_year':
      cutoff = new Date(Date.UTC(y - 1, m, d));
      break;
    case 'last_6_months':
      cutoff = new Date(Date.UTC(y, m - 6, d));
      break;
    case 'last_30_days':
      cutoff = new Date(Date.UTC(y, m, d - 30));
      break;
    default:
      // all_time and count-based ranges have no date cutoff.
      return null;
  }
  return cutoff.toISOString().slice(0, 10);
}

/**
 * Filter draws by time range, or take the N newest draws for count ranges.
 * Preserves input order (expected newest-first).
 */
export function filterDrawsByRange<T extends { date: string }>(
  draws: readonly T[],
  range: TimeRange,
  now: Date = new Date(),
): T[] {
  const count = COUNT_RANGE_SIZES[range];
  if (count) return draws.slice(0, count);
  const cutoffStr = getCutoffDateIso(range, now);
  if (!cutoffStr) return [...draws];
  return draws.filter((d) => d.date.slice(0, 10) >= cutoffStr);
}
