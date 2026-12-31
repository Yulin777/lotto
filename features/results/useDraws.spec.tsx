import React from 'react';
import { Text } from 'react-native';
import { render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockOrder = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ order: () => ({ limit: () => mockOrder() }) }),
      }),
    }),
  },
}));

import { useDrawHistory, useDraws } from './useDraws';

const row = (n: number, date: string) => ({
  draw_number: n,
  date,
  time: '23:10',
  numbers: [1, 2, 3, 4, 5, 6],
  strong_number: 1,
  total_prizes: 0,
});

function Probe() {
  const { latestDraw } = useDraws();
  return <Text>{latestDraw ? String(latestDraw.drawNumber) : 'none'}</Text>;
}

describe('useDraws cache', () => {
  it('shows a persisted old list instantly and refetches newer draws on mount', async () => {
    jest.useFakeTimers();
    // Monday: far from any draw, so the old time-until-next-draw staleTime is long.
    jest.setSystemTime(new Date('2026-12-28T10:00:00Z'));
    mockOrder.mockResolvedValue({ data: [row(3998, '2026-12-26'), row(3997, '2026-12-22'), row(3996, '2026-12-19')], error: null });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    // Old persisted cache: latest draw 3996, fetched days ago but still "fresh".
    client.setQueryData(['draws', 'history'], [
      { drawNumber: 3996, date: '2026-12-19', time: '23:10', numbers: [], strongNumber: 1, totalPrizes: 0 },
    ], { updatedAt: Date.now() - 3 * 24 * 60 * 60 * 1000 });

    const { getByText } = render(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    expect(getByText('3996')).toBeTruthy();

    await waitFor(() => expect(getByText('3998')).toBeTruthy());
    expect(mockOrder).toHaveBeenCalled();
    client.clear();
    jest.useRealTimers();
  });
});

describe('useDrawHistory', () => {
  it('asks for the requested number of draws under its own query key', async () => {
    mockOrder.mockResolvedValue({ data: [row(3998, '2026-12-26')], error: null });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    function Probe() {
      const { draws, isLoading } = useDrawHistory(500);
      return <Text>{isLoading ? 'loading' : String(draws.length)}</Text>;
    }

    const { getByText } = render(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );

    await waitFor(() => expect(getByText('1')).toBeTruthy());
    expect(client.getQueryData(['draws', 'history', 500])).toBeDefined();
    expect(client.getQueryData(['draws', 'history'])).toBeUndefined();
  });
});
