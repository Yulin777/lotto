import { fetchAnalyticsCache } from './analyticsCacheRepository';

const mockCalls: Record<string, unknown[][]> = {};
let mockResult: { data: unknown; error: { message: string; code?: string } | null } = {
  data: [],
  error: null,
};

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
  },
}));

beforeEach(() => {
  for (const key of Object.keys(mockCalls)) delete mockCalls[key];
  mockResult = { data: [], error: null };
});

describe('analyticsCacheRepository (#57)', () => {
  it('keys the range rows by stat_type', async () => {
    mockResult = {
      data: [
        { stat_type: 'frequency', data: { frequencies: {} }, computed_at: '2026-04-06T00:00:00Z' },
        { stat_type: 'overdue', data: [], computed_at: '2026-04-06T00:00:00Z' },
      ],
      error: null,
    };

    const byType = await fetchAnalyticsCache('last_30_days');
    expect(Object.keys(byType ?? {})).toEqual(['frequency', 'overdue']);
    expect(byType?.frequency.computed_at).toBe('2026-04-06T00:00:00Z');
    expect(mockCalls.from).toEqual([['analytics_cache']]);
    expect(mockCalls.select).toEqual([['stat_type, data, computed_at']]);
    expect(mockCalls.eq).toEqual([['time_range', 'last_30_days']]);
  });

  it('returns null for an empty cache and for a missing table (42P01)', async () => {
    await expect(fetchAnalyticsCache('all_time')).resolves.toBeNull();

    mockResult = { data: null, error: { message: 'relation does not exist', code: '42P01' } };
    await expect(fetchAnalyticsCache('all_time')).resolves.toBeNull();
  });

  it('throws any other database error', async () => {
    mockResult = { data: null, error: { message: 'permission denied', code: '42501' } };
    await expect(fetchAnalyticsCache('all_time')).rejects.toMatchObject({ code: '42501' });
  });
});
