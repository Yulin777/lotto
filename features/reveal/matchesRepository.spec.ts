import { fetchLatestMatches, markMatchRevealed } from './matchesRepository';

const mockCalls: Record<string, unknown[][]> = {};
let mockResults: { data: unknown; error: { message: string; code?: string } | null }[] = [];

function mockChain() {
  const api: Record<string, unknown> = {};
  for (const method of ['select', 'in', 'update', 'eq']) {
    api[method] = (...args: unknown[]) => {
      (mockCalls[method] ??= []).push(args);
      return method === 'in' || method === 'eq'
        ? Promise.resolve(mockResults.shift() ?? { data: [], error: null })
        : api;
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

const row = (id: string, setId: string) => ({
  id,
  set_id: setId,
  draw_number: 4000,
  matched_numbers: [3, 7],
  strong_matched: false,
  best_match_count: 2,
  best_combination: null,
  percentile: 50,
  revealed: false,
  created_at: '2026-04-06T12:00:00.000Z',
});

beforeEach(() => {
  for (const key of Object.keys(mockCalls)) delete mockCalls[key];
  mockResults = [];
});

/**
 * The matches queries (#57): chunking, table and filters asserted by running
 * the functions, plus the reveal write's error-as-value contract (#320).
 */
describe('matchesRepository (#57)', () => {
  it('does not query at all for no sets', async () => {
    await expect(fetchLatestMatches([])).resolves.toEqual([]);
    expect(mockCalls.from).toBeUndefined();
  });

  it('reads matches_latest for the set ids and maps rows to Match', async () => {
    mockResults = [{ data: [row('m1', 's1')], error: null }];

    const matches = await fetchLatestMatches(['s1', 's2']);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ id: 'm1', setId: 's1', drawNumber: 4000, revealed: false });
    expect(mockCalls.from).toEqual([['matches_latest']]);
    expect(mockCalls.select).toEqual([['*']]);
    expect(mockCalls.in).toEqual([['set_id', ['s1', 's2']]]);
  });

  it('chunks set ids at 100 per request', async () => {
    const ids = Array.from({ length: 250 }, (_, i) => `s${i}`);
    mockResults = [
      { data: [], error: null },
      { data: [], error: null },
      { data: [], error: null },
    ];

    await fetchLatestMatches(ids);
    expect(mockCalls.in?.map((c) => (c[1] as string[]).length)).toEqual([100, 100, 50]);
  });

  it('throws when any chunk fails instead of returning a partial list', async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `s${i}`);
    mockResults = [
      { data: [row('m1', 's0')], error: null },
      { data: null, error: { message: 'permission denied', code: '42501' } },
    ];

    await expect(fetchLatestMatches(ids)).rejects.toMatchObject({ code: '42501' });
  });

  it('marks a match revealed by id and returns the error as a value', async () => {
    mockResults = [{ data: null, error: null }];
    await expect(markMatchRevealed('m1')).resolves.toEqual({ error: null });
    expect(mockCalls.from).toEqual([['matches']]);
    expect(mockCalls.update).toEqual([[{ revealed: true }]]);
    expect(mockCalls.eq).toEqual([['id', 'm1']]);

    const failure = { message: 'permission denied', code: '42501' };
    mockResults = [{ data: null, error: failure }];
    await expect(markMatchRevealed('m1')).resolves.toEqual({ error: failure });
  });
});
