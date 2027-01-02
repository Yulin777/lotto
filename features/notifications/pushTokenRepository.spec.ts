import { registerPushToken, deletePushToken } from './pushTokenRepository';

const mockCalls: Record<string, unknown[][]> = {};
let mockResult: { data: unknown; error: { message: string; code?: string } | null } = {
  data: [],
  error: null,
};

jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (fn: string, args: unknown) => {
      (mockCalls.rpc ??= []).push([fn, args]);
      return Promise.resolve(mockResult);
    },
    from: (table: string) => {
      (mockCalls.from ??= []).push([table]);
      const api: Record<string, unknown> = {};
      for (const method of ['delete', 'eq', 'select']) {
        api[method] = (...args: unknown[]) => {
          (mockCalls[method] ??= []).push(args);
          return method === 'select' ? Promise.resolve(mockResult) : api;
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

describe('pushTokenRepository (#57)', () => {
  it('registers through the RPC with token and platform, error as a value', async () => {
    await expect(registerPushToken('ExponentPushToken[x]', 'ios')).resolves.toEqual({ error: null });
    expect(mockCalls.rpc).toEqual([
      ['lotto_register_push_token', { p_token: 'ExponentPushToken[x]', p_platform: 'ios' }],
    ]);

    const failure = { message: 'function does not exist', code: '42883' };
    mockResult = { data: null, error: failure };
    await expect(registerPushToken('t', 'android')).resolves.toEqual({ error: failure });
  });

  it('deletes only this user and token row and reports the deleted count', async () => {
    mockResult = { data: [{ id: 'row-1' }], error: null };
    await expect(deletePushToken('user-1', 'tok')).resolves.toEqual({ deleted: 1, error: null });
    expect(mockCalls.from).toEqual([['push_tokens']]);
    expect(mockCalls.eq).toEqual([
      ['user_id', 'user-1'],
      ['token', 'tok'],
    ]);
    expect(mockCalls.select).toEqual([['id']]);
  });

  it('reports zero deleted when nothing matched, and the error when rejected', async () => {
    mockResult = { data: [], error: null };
    await expect(deletePushToken('user-1', 'tok')).resolves.toEqual({ deleted: 0, error: null });

    const failure = { message: 'permission denied', code: '42501' };
    mockResult = { data: null, error: failure };
    await expect(deletePushToken('user-1', 'tok')).resolves.toEqual({ deleted: 0, error: failure });
  });
});
