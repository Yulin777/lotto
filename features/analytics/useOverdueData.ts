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

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function daysBetween(fromIso: string, today: Date): number | null {
  const d = new Date(fromIso.length === 10 ? fromIso + 'T00:00:00' : fromIso);
  if (Number.isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)));
}

/**
 * Normalize cached (Supabase analytics_cache) overdue rows.
 * The precompute job stores { number, lastDate, drawsSince } without daysSince
 * (and rows may use snake_case), so daysSince is derived from lastDate here.
 */
export function normalizeOverdueEntries(raw: unknown[], draws: DrawResult[] = []): OverdueEntry[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const oldestDrawDate = draws.length > 0 ? draws[draws.length - 1].date : null;

  const entries: OverdueEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const number = toFiniteNumber(r.number);
    if (number === null) continue;
    const drawsSince = toFiniteNumber(r.drawsSince ?? r.draws_since) ?? 0;
    const lastRaw = r.lastDate ?? r.last_date ?? null;
    const lastDate = typeof lastRaw === 'string' ? lastRaw : null;

    let daysSince = toFiniteNumber(r.daysSince ?? r.days_since);
    if (daysSince === null && lastDate) daysSince = daysBetween(lastDate, today);
    if (daysSince === null && oldestDrawDate) daysSince = daysBetween(oldestDrawDate, today);
    if (daysSince === null) {
      // Fall back to an estimate from draws (Israeli Lotto draws twice a week).
      daysSince = Math.round(drawsSince * 3.5);
    }

    entries.push({ number, drawsSince, daysSince, lastDate });
  }

  entries.sort((a, b) => b.drawsSince - a.drawsSince);
  return entries;
}

export function useOverdueData(draws: DrawResult[]) {
  const { data: cached, isLoading: cacheLoading } = useAnalytics('overdue', 'all_time');

  const clientData = useMemo(() => computeOverdueFromDraws(draws), [draws]);

  if (cached?.data && Array.isArray(cached.data)) {
    return {
      entries: normalizeOverdueEntries(cached.data, draws),
      isLoading: false,
    };
  }

  return {
    entries: clientData,
    isLoading: cacheLoading && draws.length === 0,
  };
}
