import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DrawResult } from '@/lib/types';

import { useRangeAnalytics } from './useAnalytics';

// #36: the Pro ranges are computed server-side and served from the gated cache. A free
// user must not get them by falling back to the local computation over public draws.
const mockEq = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: (...args: unknown[]) => mockEq(...args) }) }),
  },
}));

/**
 * Draws dated from today backwards, one a day, so a relative range holds all of them
 * whatever day the suite runs on. Fixed dates made this file pass on 31 December and
 * fail on 1 January (#36 review).
 */
const TODAY = new Date();
const draws: DrawResult[] = Array.from({ length: 12 }, (_, i) => {
  const day = new Date(TODAY);
  day.setDate(day.getDate() - i);
  return {
    drawNumber: 3900 + i,
    date: day.toISOString().slice(0, 10),
    time: '23:10',
    numbers: [1 + (i % 5), 8, 15, 22, 29, 34],
    strongNumber: 3,
    totalPrizes: 0,
  };
});

function Probe({ range, allow }: { range: 'all_time' | 'last_30_days'; allow: boolean }) {
  const { data } = useRangeAnalytics(draws, range as never, { allowLocalFallback: allow });
  return (
    <Text>
      {`draws=${data.frequency.totalDraws} pairs=${data.commonPairs.length} freq=${Object.keys(data.frequency.frequencies).length}`}
    </Text>
  );
}

async function renderProbe(range: 'all_time' | 'last_30_days', allow: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return await render(
    <QueryClientProvider client={client}>
      <Probe range={range} allow={allow} />
    </QueryClientProvider>,
  );
}

describe('Pro ranges are not computed on the client for a free user (#36)', () => {
  beforeEach(() => mockEq.mockResolvedValue({ data: [], error: null }));

  it('returns nothing for a Pro range when the gated cache has no rows', async () => {
    // An empty result is what a free caller gets from analytics_cache: RLS filters the
    // Pro rows out rather than erroring.
    const { getByText } = await renderProbe('all_time', false);
    await waitFor(() => expect(getByText('draws=0 pairs=0 freq=0')).toBeTruthy());
  });

  it('still computes the Pro range locally for a Pro user, so their screen works offline', async () => {
    const { getByText } = await renderProbe('all_time', true);
    await waitFor(() => expect(getByText(/draws=12 /)).toBeTruthy());
  });

  it('keeps the offline fallback for a free user on a free range (#36 review)', async () => {
    const { getByText } = await renderProbe('last_30_days', true);
    await waitFor(() => expect(getByText(/draws=12 /)).toBeTruthy());
  });

  it('uses the cache when the server has it', async () => {
    mockEq.mockResolvedValue({
      data: [
        {
          stat_type: 'frequency',
          computed_at: '2026-12-31T00:00:00.000Z',
          data: { totalDraws: 2965, frequencies: { 7: 400 } },
        },
      ],
      error: null,
    });
    const { getByText } = await renderProbe('all_time', false);
    await waitFor(() => expect(getByText(/draws=2965 pairs=0 freq=1/)).toBeTruthy());
  });
});
