import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import archive from '@/lib/fixtures/archiveDraws.json';
import { computeAllRangeStats, sumDistributionShares, TIME_RANGES } from '@/lib/analyticsCompute';
import type { TimeRange } from '@/lib/analyticsCompute';

type Row = [number, string, number[], number, number];
const rows = archive as Row[];
// Same filter the server uses: only 6-of-37 draws.
const draws = rows
  .filter((r) => r[4] === 37)
  .map((r) => ({ drawNumber: r[0], date: r[1], numbers: r[2], strongNumber: r[3] }));

const NOW = new Date('2026-12-30T10:00:00Z');
const statsByRange = Object.fromEntries(
  TIME_RANGES.map((range) => [range, computeAllRangeStats(draws, range, NOW)]),
) as Record<TimeRange, ReturnType<typeof computeAllRangeStats>>;

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      const state: { range?: string } = {};
      const chain: any = {
        select: () => chain,
        eq: (col: string, val: string) => {
          if (col === 'time_range') state.range = val;
          return chain;
        },
        order: () => chain,
        limit: () => chain,
        single: () => chain,
        maybeSingle: () => chain,
        then: (resolve: (v: unknown) => unknown) => {
          const g = globalThis as any;
          if (table === 'analytics_cache' && state.range) {
            const stats = g.__stats[state.range];
            const data = Object.entries(stats).map(([stat_type, data]) => ({
              stat_type,
              data,
              computed_at: '2026-12-30T06:00:00Z',
            }));
            return Promise.resolve({ data, error: null }).then(resolve);
          }
          if (table === 'draws') {
            const data = g.__draws.slice(0, 50).map((d: any) => ({
              draw_number: d.drawNumber,
              date: d.date,
              time: '23:00',
              numbers: d.numbers,
              strong_number: d.strongNumber,
              total_prizes: 0,
            }));
            return Promise.resolve({ data, error: null }).then(resolve);
          }
          return Promise.resolve({ data: [], error: null }).then(resolve);
        },
      };
      return chain;
    },
  },
}));

jest.mock('@/lib/entitlements', () => ({
  useEntitlements: () => ({ isPro: true, allowedTimeRanges: [] }),
}));
jest.mock('@/components/proGate', () => ({
  ProGate: ({ children }: { children: React.ReactNode }) => children,
}));

(globalThis as any).__stats = statsByRange;
(globalThis as any).__draws = draws;

import { AnalyticsScreen } from './analyticsScreen';

const CHIP_LABEL: Record<TimeRange, string> = {
  last_30_days: 'Last 30 Days',
  last_6_months: 'Last 6 Months',
  last_year: 'Last Year',
  last_50_draws: 'Last 50 draws',
  last_100_draws: 'Last 100 draws',
  last_500_draws: 'Last 500 draws',
  last_1000_draws: 'Last 1000 draws',
  all_time: 'All Time',
};

async function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return await render(
    <QueryClientProvider client={client}>
      <AnalyticsScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
});
afterEach(() => {
  jest.useRealTimers();
});

describe('analytics widgets follow the selected chip', () => {
  it.each(TIME_RANGES as readonly TimeRange[])('%s', async (range) => {
    await renderScreen();
    const chip = await screen.findByText(CHIP_LABEL[range]);
    await fireEvent.press(chip);
    const stats = statsByRange[range];

    expect(await screen.findByText(`Based on ${stats.frequency.totalDraws} draws`)).toBeTruthy();

    for (let n = 1; n <= 37; n++) {
      expect(
        screen.getByLabelText(`Number ${n}, appeared ${stats.frequency.frequencies[n]} times`),
      ).toBeTruthy();
    }

    for (const entry of stats.overdue.slice(0, 3)) {
      expect(screen.getAllByText(String(entry.number)).length).toBeGreaterThan(0);
    }

    const odd = Math.round(stats.odd_even.oddPercent);
    expect(screen.getAllByText(new RegExp(`${odd}%`)).length).toBeGreaterThan(0);

    for (const bucket of sumDistributionShares(stats.sum_distribution)) {
      const el = screen.getByTestId(`sum-bucket-${bucket.key}`);
      expect(within(el).getByText(`${bucket.percent.toFixed(1)}%`)).toBeTruthy();
    }

    const top = stats.common_pairs[0];
    expect(screen.getAllByText(String(top.a).padStart(2, '0')).length).toBeGreaterThan(0);
    expect(screen.getAllByText(`${top.count}x`).length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByLabelText(`Number 19, appeared ${stats.frequency.frequencies[19]} times`));
    const detail = stats.number_details[19];
    expect(await screen.findByTestId('number-detail-ball')).toBeTruthy();
    expect(screen.getByText(`Appeared ${detail.frequency} times total`)).toBeTruthy();
    const last = detail.lastAppearances[0];
    if (last) expect(screen.getAllByText(new RegExp(`\\b${last.drawNumber}\\b`)).length).toBeGreaterThan(0);
  });

  it('each chip yields a different draw count, so the checks above are meaningful', () => {
    const counts = TIME_RANGES.map((r) => statsByRange[r].frequency.totalDraws);
    expect(new Set(counts).size).toBe(counts.length);
    expect(statsByRange.all_time.frequency.totalDraws).toBe(2536);
  });
});
