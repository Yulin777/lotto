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

import { STALE_POLL_MS, useDraws } from './useDraws';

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

    const { getByText } = await render(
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

function ErrorProbe() {
  const { latestDraw, isError, isStale } = useDraws();
  return (
    <Text>
      {(isError ? 'error' : 'ok') + ':' + (latestDraw ? String(latestDraw.drawNumber) : 'none') + ':' + (isStale ? 'stale' : 'fresh')}
    </Text>
  );
}

describe('useDraws failed refresh (#41)', () => {
  it('reports no error and keeps cached draws when a refresh fails', async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: 'offline' } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['draws', 'history'], [
      { drawNumber: 3996, date: '2026-12-19', time: '23:10', numbers: [], strongNumber: 1, totalPrizes: 0 },
    ]);
    const { getByText } = await render(
      <QueryClientProvider client={client}>
        <ErrorProbe />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(mockOrder).toHaveBeenCalled());
    // Cached draws after a failed refresh: the screen works, and says the data is old (#159).
    await waitFor(() => expect(getByText('ok:3996:stale')).toBeTruthy());
    client.clear();
  });

  it('clears the stale state on its own when the connection comes back (#159)', async () => {
    // The banner has to go away without the user doing anything: the hook polls while the
    // last refresh failed, so the first success after the network returns ends it.
    jest.useFakeTimers();
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
    mockOrder.mockResolvedValue({ data: [row(3999, '2026-12-29'), row(3998, '2026-12-26')], error: null });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['draws', 'history'], [
      { drawNumber: 3996, date: '2026-12-19', time: '23:10', numbers: [], strongNumber: 1, totalPrizes: 0 },
    ]);
    const { getByText } = await render(
      <QueryClientProvider client={client}>
        <ErrorProbe />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(getByText('ok:3996:stale')).toBeTruthy());

    jest.advanceTimersByTime(STALE_POLL_MS + 100);

    await waitFor(() => expect(getByText('ok:3999:fresh')).toBeTruthy());
    client.clear();
    jest.useRealTimers();
  });

  it('reports an error when the fetch fails and nothing is cached', async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: 'offline' } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { getByText } = await render(
      <QueryClientProvider client={client}>
        <ErrorProbe />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(getByText('error:none:fresh')).toBeTruthy());
    client.clear();
  });
});
