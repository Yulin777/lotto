import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DrawResult } from '@/lib/types';

// #41 review: when the analytics cache request fails but local draws exist,
// stats must come from the local fallback instead of showing the error.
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

function Probe({ list }: { list: DrawResult[] }) {
  const { data, isError } = useRangeAnalytics(list, 'all_time' as never);
  return <Text>{(isError ? 'error' : 'ok') + ':' + data.frequency.totalDraws}</Text>;
}

describe('useRangeAnalytics local fallback (#41)', () => {
  it('computes stats from local draws when the cache request fails', async () => {
    mockEq.mockResolvedValue({ data: null, error: { message: 'offline', code: '500' } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { getByText } = await render(
      <QueryClientProvider client={client}>
        <Probe list={draws} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(mockEq).toHaveBeenCalled());
    await waitFor(() => expect(getByText('error:12')).toBeTruthy());
    client.clear();
  });
});
