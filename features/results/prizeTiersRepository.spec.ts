import { fetchDrawPrizes, fetchPrizeStats } from './prizeTiersRepository';

const mockCalls: Record<string, unknown[][]> = {};
let mockResult: { data: unknown; error: Error | null } = { data: [], error: null };

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      (mockCalls.from ??= []).push([table]);
      const api: Record<string, unknown> = {};
      for (const method of ['select', 'eq']) {
        api[method] = (...args: unknown[]) => {
          (mockCalls[method] ??= []).push(args);
          return method === 'eq' ? Promise.resolve(mockResult) : api;
        };
      }
      return api;
    },
    rpc: (fn: string) => {
      (mockCalls.rpc ??= []).push([fn]);
      return Promise.resolve(mockResult);
    },
  },
}));

beforeEach(() => {
  for (const key of Object.keys(mockCalls)) delete mockCalls[key];
  mockResult = { data: [], error: null };
});

/**
 * The prize queries (#57): table, columns and filter are asserted, not just
 * the mapping — a query against the wrong table that still maps rows is not
 * the query the Results screen asked for (#337 review pattern).
 */
describe('prizeTiersRepository (#57)', () => {
  it('asks draw_prizes for one draw and maps nulls to empty/zero', async () => {
    mockResult = {
      data: [
        { game: 'lotto', tier: '6', winners: 1, prize_per_winner: 5000000 },
        { game: null, tier: null, winners: null, prize_per_winner: null },
      ],
      error: null,
    };

    await expect(fetchDrawPrizes(4000)).resolves.toEqual([
      { game: 'lotto', tier: '6', winners: 1, prize_per_winner: 5000000 },
      { game: '', tier: '', winners: 0, prize_per_winner: 0 },
    ]);
    expect(mockCalls.from).toEqual([['draw_prizes']]);
    expect(mockCalls.select).toEqual([['game, tier, winners, prize_per_winner']]);
    expect(mockCalls.eq).toEqual([['draw_number', 4000]]);
  });

  it('returns an empty list when the relay has not fetched the draw yet', async () => {
    mockResult = { data: null, error: null };
    await expect(fetchDrawPrizes(4000)).resolves.toEqual([]);
  });

  it('asks the lotto_prize_stats RPC and maps its rows', async () => {
    mockResult = {
      data: [{ game: 'lotto', tier: '5+strong', draws_with_winners: 40, median_prize: 1200 }],
      error: null,
    };

    await expect(fetchPrizeStats()).resolves.toEqual([
      { game: 'lotto', tier: '5+strong', draws_with_winners: 40, median_prize: 1200 },
    ]);
    expect(mockCalls.rpc).toEqual([['lotto_prize_stats']]);
  });

  it('throws the database error instead of returning empty prizes', async () => {
    mockResult = { data: null, error: new Error('permission denied') };
    await expect(fetchDrawPrizes(4000)).rejects.toThrow('permission denied');
    await expect(fetchPrizeStats()).rejects.toThrow('permission denied');
  });
});
