const mockGetSession = jest.fn();
const mockRpc = jest.fn();
jest.mock('./supabase', () => ({
  supabase: {
    auth: { getSession: () => mockGetSession() },
    from: jest.fn(() => ({ select: jest.fn() })),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

import {
  computeEntitlements,
  recordSmartPickUsage,
  FREE_SET_LIMIT,
  FREE_SMART_PICKS_PER_WEEK,
  FREE_TIME_RANGES,
  ALL_TIME_RANGES,
} from './entitlements';

describe('computeEntitlements', () => {
  describe('free tier', () => {
    it('allows smart pick when usage is below limit', () => {
      const e = computeEntitlements(false, 1, 0);
      expect(e.canSmartPick).toBe(true);
      expect(e.smartPicksRemaining).toBe(FREE_SMART_PICKS_PER_WEEK - 1);
    });

    it('blocks smart pick when weekly limit is reached', () => {
      const e = computeEntitlements(false, 3, 0);
      expect(e.canSmartPick).toBe(false);
      expect(e.smartPicksRemaining).toBe(0);
    });

    it('allows saving a set when below limit', () => {
      const e = computeEntitlements(false, 0, 5);
      expect(e.canSaveSet).toBe(true);
      expect(e.setLimit).toBe(FREE_SET_LIMIT);
    });

    it('blocks saving a set when at limit', () => {
      const e = computeEntitlements(false, 0, 10);
      expect(e.canSaveSet).toBe(false);
    });

    it('returns set limit gate reason when sets are at limit', () => {
      const e = computeEntitlements(false, 0, 10);
      expect(e.gateReason).toBe('10/10 sets saved — Upgrade for unlimited');
    });

    it('returns smart pick gate reason when picks are exhausted', () => {
      const e = computeEntitlements(false, 3, 5);
      expect(e.gateReason).toBe('3/3 Expert Picks used this week');
    });

    it('prioritises set limit gate reason over smart pick gate reason', () => {
      const e = computeEntitlements(false, 3, 10);
      expect(e.gateReason).toContain('sets saved');
    });

    it('returns null gateReason when both limits are fine', () => {
      const e = computeEntitlements(false, 0, 0);
      expect(e.gateReason).toBeNull();
    });

    it('restricts time ranges to free tier only', () => {
      const e = computeEntitlements(false, 0, 0);
      expect(e.allowedTimeRanges).toEqual(FREE_TIME_RANGES);
      expect(e.allowedTimeRanges).not.toContain('all_time');
      expect(e.allowedTimeRanges).not.toContain('last_year');
    });

    it('reports isPro as false', () => {
      const e = computeEntitlements(false, 0, 0);
      expect(e.isPro).toBe(false);
    });
  });

  describe('pro tier', () => {
    it('has no set limit', () => {
      const e = computeEntitlements(true, 0, 100);
      expect(e.canSaveSet).toBe(true);
      expect(e.setLimit).toBe(Infinity);
    });

    it('has unlimited smart picks', () => {
      const e = computeEntitlements(true, 50, 0);
      expect(e.canSmartPick).toBe(true);
      expect(e.smartPicksRemaining).toBe(Infinity);
    });

    it('unlocks all time ranges', () => {
      const e = computeEntitlements(true, 0, 0);
      expect(e.allowedTimeRanges).toEqual(ALL_TIME_RANGES);
    });

    it('never has a gate reason', () => {
      const e = computeEntitlements(true, 100, 999);
      expect(e.gateReason).toBeNull();
    });

    it('reports isPro as true', () => {
      const e = computeEntitlements(true, 0, 0);
      expect(e.isPro).toBe(true);
    });

    it('preserves actual smartPicksUsed count', () => {
      const e = computeEntitlements(true, 7, 0);
      expect(e.smartPicksUsed).toBe(7);
    });

    it('preserves actual setCount', () => {
      const e = computeEntitlements(true, 0, 42);
      expect(e.setCount).toBe(42);
    });
  });
});

describe('recordSmartPickUsage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends no week and no user id: the server derives both (#84)', async () => {
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: 'user-1' } } } });
    mockRpc.mockResolvedValue({ data: 1, error: null });

    await recordSmartPickUsage();

    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc.mock.calls[0]).toEqual(['increment_smart_picks']);
  });

  it('throws when the write fails, so the mutation can report it (#101)', async () => {
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: 'user-1' } } } });
    mockRpc.mockResolvedValue({ data: null, error: { message: 'rpc failed' } });

    await expect(recordSmartPickUsage()).rejects.toThrow('rpc failed');
  });

  it('does nothing when nobody is signed in', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });

    await recordSmartPickUsage();

    expect(mockRpc).not.toHaveBeenCalled();
  });
});
