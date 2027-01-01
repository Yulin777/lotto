jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));
import { normalizeOverdueEntries, computeOverdueFromDraws } from './useOverdueData';
import { FrequencyHeatmap } from './components/frequencyHeatmap';
import type { DrawResult } from '@/lib/types';
import { render } from '@testing-library/react-native';
import React from 'react';

const DAY = 24 * 60 * 60 * 1000;

function isoDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * DAY);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return yyyy + '-' + mm + '-' + dd;
}

describe('normalizeOverdueEntries', () => {
  it('derives daysSince from lastDate for Supabase cache rows that omit daysSince', () => {
    // Shape returned by the live analytics_cache overdue rows
    const cached = [
      { number: 4, lastDate: isoDaysAgo(42), drawsSince: 13 },
      { number: 10, lastDate: isoDaysAgo(42), drawsSince: 13 },
    ];
    const entries = normalizeOverdueEntries(cached);
    expect(entries).toHaveLength(2);
    for (const e of entries) {
      expect(Number.isFinite(e.daysSince)).toBe(true);
      expect(e.daysSince).toBe(42);
    }
  });

  it('supports snake_case cache rows', () => {
    const entries = normalizeOverdueEntries([
      { number: 19, last_date: isoDaysAgo(10), draws_since: 4 },
    ]);
    expect(entries[0]).toMatchObject({ number: 19, drawsSince: 4, daysSince: 10 });
  });

  it('keeps an existing finite daysSince', () => {
    const entries = normalizeOverdueEntries([
      { number: 7, lastDate: isoDaysAgo(3), drawsSince: 1, daysSince: 99 },
    ]);
    expect(entries[0].daysSince).toBe(99);
  });

  it('falls back to the oldest draw date when lastDate is null', () => {
    const draws: DrawResult[] = [
      { drawNumber: 2, date: isoDaysAgo(3), numbers: [1, 2, 3, 4, 5, 6], strongNumber: 1 } as DrawResult,
      { drawNumber: 1, date: isoDaysAgo(30), numbers: [7, 8, 9, 10, 11, 12], strongNumber: 2 } as DrawResult,
    ];
    const entries = normalizeOverdueEntries([{ number: 20, lastDate: null, drawsSince: 2 }], draws);
    expect(entries[0].daysSince).toBe(30);
  });

  it('sorts by drawsSince descending', () => {
    const entries = normalizeOverdueEntries([
      { number: 1, lastDate: isoDaysAgo(3), drawsSince: 1 },
      { number: 2, lastDate: isoDaysAgo(20), drawsSince: 8 },
    ]);
    expect(entries.map((e) => e.number)).toEqual([2, 1]);
  });

  it('client-side computation still produces finite daysSince', () => {
    const draws: DrawResult[] = [
      { drawNumber: 1, date: isoDaysAgo(5), numbers: [1, 2, 3, 4, 5, 6], strongNumber: 1 } as DrawResult,
    ];
    for (const e of computeOverdueFromDraws(draws)) {
      expect(Number.isFinite(e.daysSince)).toBe(true);
    }
  });
});

describe('FrequencyHeatmap layout', () => {
  const frequencies: Record<number, number> = {};
  for (let n = 1; n <= 37; n++) frequencies[n] = n % 5;

  it('renders all 37 numbers in 7-column LTR rows', async () => {
    const { getByText, toJSON } = await render(
      <FrequencyHeatmap data={{ frequencies, totalDraws: 10 }} />,
    );
    for (let n = 1; n <= 37; n++) {
      expect(getByText(String(n))).toBeTruthy();
    }
    const json = JSON.stringify(toJSON());
    expect(json).toContain('"direction":"ltr"');
    expect(json).not.toContain('maxWidth":"14');
  });
});

  it('exposes one accessible node per number, named on the tappable cell (#92)', async () => {
    const onNumberPress = jest.fn();
    const counts: Record<number, number> = {};
    for (let n = 1; n <= 37; n++) counts[n] = n % 5;
    const { getAllByLabelText } = await render(
      <FrequencyHeatmap data={{ frequencies: counts, totalDraws: 10 }} onNumberPress={onNumberPress} />,
    );

    const named = getAllByLabelText('Number 1, appeared 1 times');
    expect(named).toHaveLength(1);
    expect(named[0].props.accessibilityRole).toBe('button');
  });
