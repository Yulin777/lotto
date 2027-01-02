import { LOTTO_MAX } from '@/lib/analyticsTypes';

const calls: Record<string, unknown[][]> = {};
function chain() {
  const api: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'order', 'limit', 'range']) {
    api[method] = (...args: unknown[]) => {
      (calls[method] ??= []).push(args);
      // The two terminal calls resolve; the rest keep the builder going.
      return method === 'limit' || method === 'range'
        ? Promise.resolve({ data: [], error: null })
        : api;
    };
  }
  return api;
}

jest.mock('@/lib/supabase', () => ({ supabase: { from: () => chain() } }));

import { fetchRecentDraws, fetchAllDraws } from './drawsRepository';

beforeEach(() => {
  for (const key of Object.keys(calls)) delete calls[key];
});

/**
 * The query the Results screen and Expert Pick build (#321). This replaces a
 * source-text assertion that read the file and matched `.eq('max_number', 37)`:
 * the same property, asserted by running the function instead of by reading it.
 */
describe('drawsRepository queries (#321)', () => {
  it('filters both queries to the current pool size', async () => {
    await fetchRecentDraws();
    await fetchAllDraws();

    expect(calls.eq).toEqual([
      ['max_number', LOTTO_MAX],
      ['max_number', LOTTO_MAX],
    ]);
  });

  it('asks for the latest draws newest-first, limited', async () => {
    await fetchRecentDraws(25);

    expect(calls.order?.[0]).toEqual(['draw_number', { ascending: false }]);
    expect(calls.limit?.[0]).toEqual([25]);
  });

  it('pages the full history from the start', async () => {
    await fetchAllDraws();

    expect(calls.range?.[0]).toEqual([0, 999]);
  });
});
