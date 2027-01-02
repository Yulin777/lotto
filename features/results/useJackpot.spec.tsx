import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useJackpot } from './useJackpot';
import { getAnnouncedSalesClose, setAnnouncedSalesClose } from '@/lib/drawSchedule';

const mockMaybeSingle = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: () => mockMaybeSingle() }),
      }),
    }),
  },
}));

const wrapperFor = (client: QueryClient) =>
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };

afterEach(() => {
  setAnnouncedSalesClose(null);
});

describe('the announced close reaches the schedule (#90)', () => {
  it('publishes it from a fetch', async () => {
    mockMaybeSingle.mockResolvedValue({
      data: {
        draw_number: 4133,
        jackpot: 4000000,
        double_jackpot: null,
        sales_close: '2026-12-31T20:30:00.000Z',
        sales_close_at: '2026-12-31T20:30:00.000Z',
      },
      error: null,
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { result } = await renderHook(() => useJackpot(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(result.current.announcedClose?.toISOString()).toBe('2026-12-31T20:30:00.000Z'));
    expect(getAnnouncedSalesClose()?.toISOString()).toBe('2026-12-31T20:30:00.000Z');
  });

  it('publishes it from restored cache data, without a fetch', async () => {
    // A cold start restores the cache and does not run the query function, so
    // publishing from the fetch left the schedule on the hardcoded close (#90).
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['jackpot', 'next_draw'], {
      jackpot: 4000000,
      doubleJackpot: null,
      drawNumber: 4133,
      salesClose: '2026-12-31T20:30:00.000Z',
      announcedCloseIso: '2026-12-31T20:30:00.000Z',
    });
    mockMaybeSingle.mockImplementation(() => new Promise(() => {}));

    const { result } = await renderHook(() => useJackpot(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(getAnnouncedSalesClose()?.toISOString()).toBe('2026-12-31T20:30:00.000Z'));
    expect(result.current.announcedClose?.toISOString()).toBe('2026-12-31T20:30:00.000Z');
  });

  it('treats an unparseable close as no announcement', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['jackpot', 'next_draw'], {
      jackpot: null,
      doubleJackpot: null,
      drawNumber: null,
      salesClose: null,
      announcedCloseIso: 'not-a-date',
    });
    mockMaybeSingle.mockImplementation(() => new Promise(() => {}));

    const { result } = await renderHook(() => useJackpot(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(result.current.announcedClose).toBeNull());
    expect(getAnnouncedSalesClose()).toBeNull();
  });
});

describe('useJackpot error paths (#64)', () => {
  it('reports an error and no jackpot when the fetch fails with nothing cached', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'offline' } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { result } = await renderHook(() => useJackpot(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.jackpot).toBeNull();
    expect(result.current.announcedClose).toBeNull();
    // A failed fetch must not publish a close to the schedule.
    expect(getAnnouncedSalesClose()).toBeNull();
  });

  it('keeps the cached jackpot and reports no error when a refresh fails', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['jackpot', 'next_draw'], {
      jackpot: 4000000,
      doubleJackpot: null,
      drawNumber: 4133,
      salesClose: '2026-12-31T20:30:00.000Z',
      announcedCloseIso: '2026-12-31T20:30:00.000Z',
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'offline' } });

    const { result } = await renderHook(() => useJackpot(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(mockMaybeSingle).toHaveBeenCalled());
    expect(result.current.isError).toBe(false);
    expect(result.current.jackpot).toBe(4000000);
  });

  it('surfaces a rejected fetch the same way as a database error', async () => {
    mockMaybeSingle.mockRejectedValue(new Error('network down'));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const { result } = await renderHook(() => useJackpot(), { wrapper: wrapperFor(client) });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.jackpot).toBeNull();
  });
});
