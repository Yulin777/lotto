import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Row = Record<string, unknown>;

const mockCalls: { table: string; ids: string[] }[] = [];
let mockRows: (ids: string[]) => Row[] = () => [];

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        in: (_column: string, ids: string[]) => {
          mockCalls.push({ table, ids });
          return Promise.resolve({ data: mockRows(ids), error: null });
        },
      }),
    }),
  },
}));

import { useLatestMatches } from './useLatestMatches';

const row = (setId: string, drawNumber: number): Row => ({
  id: `m-${setId}-${drawNumber}`,
  set_id: setId,
  draw_number: drawNumber,
  matched_numbers: [],
  strong_matched: false,
  best_match_count: 3,
  best_combination: null,
  percentile: 42,
  revealed: false,
  created_at: '2026-12-30T20:00:00Z',
});

const renderLatest = (setIds: string[]) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useLatestMatches(setIds), { wrapper });
};

beforeEach(() => {
  mockCalls.length = 0;
  mockRows = () => [];
});

describe('useLatestMatches (#91)', () => {
  it('reads one row per set from the matches_latest view', async () => {
    mockRows = () => [row('a', 4001), row('b', 4001)];

    const { result } = renderLatest(['a', 'b']);

    await waitFor(() => expect(result.current.matchesBySet.size).toBe(2));
    expect(mockCalls[0].table).toBe('matches_latest');
    expect(result.current.matchesBySet.get('a')?.drawNumber).toBe(4001);
  });

  it('keeps a set whose latest draw was skipped, showing the match it has', async () => {
    // b has no row for draw 4001 because that batch skipped it; the view still
    // returns its draw-4000 row instead of dropping the set entirely.
    mockRows = () => [row('a', 4001), row('b', 4000)];

    const { result } = renderLatest(['a', 'b']);

    await waitFor(() => expect(result.current.matchesBySet.size).toBe(2));
    expect(result.current.matchesBySet.get('b')?.drawNumber).toBe(4000);
  });

  it('chunks the id list instead of sending one unbounded request', async () => {
    const setIds = Array.from({ length: 250 }, (_, i) => `set-${i}`);
    mockRows = (ids) => ids.map((id) => row(id, 4001));

    const { result } = renderLatest(setIds);

    await waitFor(() => expect(result.current.matchesBySet.size).toBe(250));
    expect(mockCalls.map((call) => call.ids.length)).toEqual([100, 100, 50]);
  });

  it('does not query when there are no sets', async () => {
    const { result } = renderLatest([]);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockCalls).toEqual([]);
    expect(result.current.matchesBySet.size).toBe(0);
  });
});
