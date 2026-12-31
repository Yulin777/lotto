import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DrawResult } from '@/lib/types';

// #36: the Pro ranges are computed server-side and served from the gated cache. A free
// user must not get them by falling back to the local computation over public draws.
const mockEq = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: (...args: unknown[]) => mockEq(...args) }) }),
  },
}));

import { useRangeAnalytics } from './useAnalytics';

const draws: DrawResult[] = Array.from({ length: 12 }, (_, i) => ({
  drawNumber: 3900 + i,
  date: '2026-12-' + String(1 + i).padStart(2, '0'),
  time: '23:10',
  numbers: [1 + (i % 5), 8, 15, 22, 29, 34],
  strongNumber: 3,
  totalPrizes: 0,
}));

function Probe({ allow }: { allow: boolean }) {
  const { data } = useRangeAnalytics(draws, 'all_time' as never, { allowLocalFallback: allow });
  return <Text>{`draws=${data.frequency.totalDraws} pairs=${data.commonPairs.length}`}</Text>;
}

function renderProbe(allow: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Probe allow={allow} />
    </QueryClientProvider>,
  );
}

describe('Pro ranges are not computed on the client for a free user (#36)', () => {
  it('returns nothing for the range when the gated cache has no rows', async () => {
    // An empty result is what a free caller gets from analytics_cache: RLS filters the
    // Pro rows out rather than erroring.
    mockEq.mockResolvedValue({ data: [], error: null });
    const { getByText } = renderProbe(false);
    await waitFor(() => expect(getByText('draws=0 pairs=0')).toBeTruthy());
  });

  it('still computes locally for a Pro user, so their screen works offline', async () => {
    mockEq.mockResolvedValue({ data: [], error: null });
    const { getByText } = renderProbe(true);
    await waitFor(() => expect(getByText(/draws=12/)).toBeTruthy());
  });

  it('uses the cache when the server has it', async () => {
    mockEq.mockResolvedValue({
      data: [
        {
          stat_type: 'frequency',
          computed_at: '2026-12-31T00:00:00.000Z',
          data: { totalDraws: 2965, numbers: [], pairs: [] },
        },
      ],
      error: null,
    });
    const { getByText } = renderProbe(false);
    await waitFor(() => expect(getByText('draws=2965 pairs=0')).toBeTruthy());
  });
});
