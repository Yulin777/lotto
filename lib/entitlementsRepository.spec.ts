import {
  fetchSubscription,
  fetchSmartPicksUsed,
  incrementSmartPicks,
} from './entitlementsRepository';

const mockCalls: Record<string, unknown[][]> = {};
let mockResult: { data: unknown; error: { message: string; code?: string } | null } = {
  data: null,
  error: null,
};

jest.mock('./supabase', () => ({
  supabase: {
    from: (table: string) => {
      (mockCalls.from ??= []).push([table]);
      const api: Record<string, unknown> = {};
      for (const method of ['select', 'eq', 'maybeSingle']) {
        api[method] = (...args: unknown[]) => {
          (mockCalls[method] ??= []).push(args);
          return method === 'maybeSingle' ? Promise.resolve(mockResult) : api;
        };
      }
      return api;
    },
    rpc: (fn: string, args?: unknown) => {
      (mockCalls.rpc ??= []).push([fn, args]);
      return Promise.resolve(mockResult);
    },
  },
}));

beforeEach(() => {
  for (const key of Object.keys(mockCalls)) delete mockCalls[key];
  mockResult = { data: null, error: null };
});

describe('entitlementsRepository (#57)', () => {
  it('reads the subscription row for the user', async () => {
    mockResult = { data: { status: 'active', expires_at: null }, error: null };
    await expect(fetchSubscription('user-1')).resolves.toEqual({
      status: 'active',
      expires_at: null,
    });
    expect(mockCalls.from).toEqual([['subscriptions']]);
    expect(mockCalls.select).toEqual([['status, expires_at']]);
    expect(mockCalls.eq).toEqual([['user_id', 'user-1']]);
  });

  it('returns null when there is no row or the read fails', async () => {
    await expect(fetchSubscription('user-1')).resolves.toBeNull();
    mockResult = { data: null, error: { message: 'permission denied', code: '42501' } };
    await expect(fetchSubscription('user-1')).resolves.toBeNull();
  });

  it('reads smart-pick usage, defaulting to 0 on error or null', async () => {
    mockResult = { data: 2, error: null };
    await expect(fetchSmartPicksUsed()).resolves.toBe(2);
    // No second argument: the week is the server's, the client sends nothing (#84).
    expect(mockCalls.rpc).toEqual([['smart_picks_used', undefined]]);

    mockResult = { data: null, error: { message: 'nope' } };
    await expect(fetchSmartPicksUsed()).resolves.toBe(0);
  });

  it('increments through the RPC and throws the failure message', async () => {
    mockResult = { data: 3, error: null };
    await expect(incrementSmartPicks()).resolves.toBeUndefined();
    expect(mockCalls.rpc).toEqual([['increment_smart_picks', undefined]]);

    mockResult = { data: null, error: { message: 'limit reached' } };
    await expect(incrementSmartPicks()).rejects.toThrow('limit reached');
  });
});
