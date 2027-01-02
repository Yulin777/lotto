import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useLatestMatches } from './useLatestMatches';
type Row = Record<string, unknown>;

const mockCalls: { table: string; column: string; ids: string[] }[] = [];
let mockRows: (ids: string[]) => Row[] = () => [];
let mockErrorFor: (ids: string[]) => Error | null = () => null;

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        in: (column: string, ids: string[]) => {
          mockCalls.push({ table, column, ids });
          const error = mockErrorFor(ids);
          return Promise.resolve({ data: error ? null : mockRows(ids), error });
        },
      }),
    }),
  },
}));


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

const renderLatest = async (setIds: string[]) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return await renderHook(() => useLatestMatches(setIds), { wrapper });
};

beforeEach(() => {
  mockCalls.length = 0;
  mockRows = () => [];
  mockErrorFor = () => null;
});

describe('useLatestMatches (#91)', () => {
  it('reads one row per set from the matches_latest view', async () => {
    mockRows = () => [row('a', 4001), row('b', 4001)];

    const { result } = await renderLatest(['a', 'b']);

    await waitFor(() => expect(result.current.matchesBySet.size).toBe(2));
    expect(mockCalls[0].table).toBe('matches_latest');
    // A wrong column name would silently return nothing in production.
    expect(mockCalls[0].column).toBe('set_id');
    expect(result.current.matchesBySet.get('a')?.drawNumber).toBe(4001);
  });

  it('keeps a set whose latest draw was skipped, showing the match it has', async () => {
    // b has no row for draw 4001 because that batch skipped it; the view still
    // returns its draw-4000 row instead of dropping the set entirely.
    mockRows = () => [row('a', 4001), row('b', 4000)];

    const { result } = await renderLatest(['a', 'b']);

    await waitFor(() => expect(result.current.matchesBySet.size).toBe(2));
    expect(result.current.matchesBySet.get('b')?.drawNumber).toBe(4000);
  });

  it('chunks the id list instead of sending one unbounded request', async () => {
    const setIds = Array.from({ length: 250 }, (_, i) => `set-${i}`);
    mockRows = (ids) => ids.map((id) => row(id, 4001));

    const { result } = await renderLatest(setIds);

    await waitFor(() => expect(result.current.matchesBySet.size).toBe(250));
    expect(mockCalls.map((call) => call.ids.length)).toEqual([100, 100, 50]);
  });

  it('does not query when there are no sets', async () => {
    const { result } = await renderLatest([]);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockCalls).toEqual([]);
    expect(result.current.matchesBySet.size).toBe(0);
    expect(result.current.isError).toBe(false);
  });
});

describe('useLatestMatches error handling (#91)', () => {
  it('throws when a chunk fails instead of returning a partial map', async () => {
    mockRows = (ids) => ids.map((id) => row(id, 4001));
    mockErrorFor = (ids) => (ids.includes('c') ? new Error('chunk failed') : null);

    const { result } = await renderLatest(['a', 'b', 'c']);

    // The map stays empty rather than showing the two chunks that succeeded,
    // and the failure is reported as an error (#64) — an empty success and a
    // failed fetch must not look the same to the screen.
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.matchesBySet.size).toBe(0);
  });

  it('keeps cached matches and reports no error when a refresh fails (#64)', async () => {
    mockRows = (ids) => ids.map((id) => row(id, 4001));
    const { result } = await renderLatest(['a', 'b']);
    await waitFor(() => expect(result.current.matchesBySet.size).toBe(2));

    mockErrorFor = () => new Error('offline');
    await act(async () => { await result.current.refetch(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });

    expect(result.current.isError).toBe(false);
    expect(result.current.matchesBySet.get('a')?.drawNumber).toBe(4001);
  });

  it('enabled empty success is not an error, and a failed refresh over it stays not-error', async () => {
    // data === [] is cached data: same semantics as useMatchHistory (!data).
    // useDraws differs (draws.length === 0 reports error); pinned here so
    // the choice is deliberate, not accidental.
    const { result } = await renderLatest(['a']);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isError).toBe(false);
    expect(result.current.matchesBySet.size).toBe(0);

    mockErrorFor = () => new Error('offline');
    await act(async () => { await result.current.refetch(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect(result.current.isError).toBe(false);
  });
});
