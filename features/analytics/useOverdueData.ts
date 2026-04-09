import { useMemo } from 'react';
import type { DrawResult } from '@/lib/types';
import { useAnalytics } from './useAnalytics';

export interface OverdueEntry {
  number: number;
  drawsSince: number;
  daysSince: number;
  lastDate: string | null;
}

/**
 * Compute overdue data from draw results.
 * Expects draws sorted newest-first (draws[0] is most recent).
 */
export function computeOverdueFromDraws(draws: DrawResult[]): OverdueEntry[] {
  const entries: OverdueEntry[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let n = 1; n <= 37; n++) {
    let drawsSince = 0;
    let lastDate: string | null = null;
    let found = false;

    for (let i = 0; i < draws.length; i++) {
      if (draws[i].numbers.includes(n)) {
        drawsSince = i; // i draws have passed since last appearance (0-indexed from newest)
        lastDate = draws[i].date;
        found = true;
        break;
      }
    }

    if (!found) {
      // Number never appeared in the provided draws
      drawsSince = draws.length;
      lastDate = null;
    }

    let daysSince = 0;
    if (lastDate) {
      const lastDateObj = new Date(lastDate);
      lastDateObj.setHours(0, 0, 0, 0);
      daysSince = Math.round((today.getTime() - lastDateObj.getTime()) / (1000 * 60 * 60 * 24));
    } else if (draws.length > 0) {
      // If never appeared, use the oldest draw date as a lower bound
      const oldestDate = new Date(draws[draws.length - 1].date);
      oldestDate.setHours(0, 0, 0, 0);
      daysSince = Math.round((today.getTime() - oldestDate.getTime()) / (1000 * 60 * 60 * 24));
    }

    entries.push({ number: n, drawsSince, daysSince, lastDate });
  }

  // Sort descending by drawsSince (most overdue first)
  entries.sort((a, b) => b.drawsSince - a.drawsSince);

  return entries;
}

export function useOverdueData(draws: DrawResult[]) {
  const { data: cached, isLoading: cacheLoading } = useAnalytics('overdue', 'all_time');

  const clientData = useMemo(() => computeOverdueFromDraws(draws), [draws]);

  if (cached?.data && Array.isArray(cached.data)) {
    return {
      entries: cached.data as OverdueEntry[],
      isLoading: false,
    };
  }

  return {
    entries: clientData,
    isLoading: cacheLoading && draws.length === 0,
  };
}
