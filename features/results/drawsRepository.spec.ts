import { LOTTO_MAX } from '@/lib/analyticsTypes';
import { fetchRecentDraws, fetchAllDraws } from './drawsRepository';

const mockCalls: Record<string, unknown[][]> = {};
let mockResult: { data: unknown[]; error: Error | null } = { data: [], error: null };
function mockChain() {
  const api: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'order', 'limit', 'range']) {
    api[method] = (...args: unknown[]) => {
      (mockCalls[method] ??= []).push(args);
      // The two terminal calls resolve; the rest keep the builder going.
      return method === 'limit' || method === 'range' ? Promise.resolve(mockResult) : api;
    };
  }
  return api;
}

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      (mockCalls.from ??= []).push([table]);
      return mockChain();
    },
  },
}));

beforeEach(() => {
  for (const key of Object.keys(mockCalls)) delete mockCalls[key];
  mockResult = { data: [], error: null };
});

/**
 * The query the Results screen and Expert Pick build (#321). This replaces a
 * source-text assertion that read the file and matched `.eq('max_number', LOTTO_MAX)`:
 * the same property, asserted by running the function instead of by reading it.
 * The table, the selected columns and the ordering are asserted too: a query
 * against the wrong table that still filters on the pool size is not the query
 * either screen asked for (#337 review).
 */
describe('drawsRepository queries (#321)', () => {
  it('filters both queries to the current pool size', async () => {
    await fetchRecentDraws();
    await fetchAllDraws();

    expect(mockCalls.from).toEqual([['draws'], ['draws']]);
    // The no-argument call is the Results screen's: its default limit is part
    // of the query, not a detail a refactor may shrink unnoticed.
    expect(mockCalls.limit).toEqual([[50]]);
    expect(mockCalls.eq).toEqual([
      ['max_number', LOTTO_MAX],
      ['max_number', LOTTO_MAX],
    ]);
  });

  it('asks for the latest draws newest-first, limited', async () => {
    await fetchRecentDraws(25);

    expect(mockCalls.select?.[0]).toEqual(['*']);
    expect(mockCalls.order?.[0]).toEqual(['draw_number', { ascending: false }]);
    expect(mockCalls.limit?.[0]).toEqual([25]);
  });

  it('pages the full history from the start, newest-first', async () => {
    await fetchAllDraws();

    expect(mockCalls.select?.[0]).toEqual([
      'draw_number, date, time, numbers, strong_number, total_prizes',
    ]);
    expect(mockCalls.order?.[0]).toEqual(['draw_number', { ascending: false }]);
    expect(mockCalls.range).toEqual([[0, 999]]);
  });

  it('throws the database error instead of returning an empty history', async () => {
    mockResult = { data: [], error: new Error('permission denied') };

    await expect(fetchRecentDraws()).rejects.toThrow('permission denied');
    await expect(fetchAllDraws()).rejects.toThrow('permission denied');
  });
});
