import { mapFromDb, toFilterConfig, toSetSize, toSetSource, type SetRow } from './setRowMappers';
import { DEFAULT_FILTER_CONFIG, type FilterConfig } from './types';

const validConfig: FilterConfig = {
  frequencyBias: { enabled: true, value: 3 },
  overduePriority: { enabled: false, intensity: 2 },
  pairSynergy: true,
  oddEvenRatio: '3:3',
  highLowBalance: 'auto',
  sumRange: { enabled: true, min: 90, max: 160 },
  primeBias: true,
  whitelist: [3, 7, 11],
  blacklist: [13],
  maxConsecutive: 2,
  avoidPastWinners: true,
};

describe('toFilterConfig (#57)', () => {
  it('reads a complete stored config', () => {
    expect(toFilterConfig(validConfig)).toEqual(validConfig);
  });

  it('treats no config as no filters', () => {
    expect(toFilterConfig(null)).toBeNull();
    expect(toFilterConfig(undefined)).toBeNull();
  });

  it('fills a field the stored config does not have yet', () => {
    expect(toFilterConfig({ primeBias: true })).toEqual({ ...DEFAULT_FILTER_CONFIG, primeBias: true });
  });

  it('ignores a field it does not know', () => {
    expect(toFilterConfig({ ...validConfig, somethingNew: 1 })).toEqual(validConfig);
  });

  it('refuses a config that is not an object at all', () => {
    expect(toFilterConfig('not an object')).toBeNull();
    expect(toFilterConfig(42)).toBeNull();
    expect(toFilterConfig([1, 2, 3])).toBeNull();
  });

  // The point of the change: a cast would pass these to the filter engine.
  it.each([
    ['a boolean given a string', { primeBias: 'yes' }],
    ['a whitelist given a string', { whitelist: 'x' }],
    ['a whitelist out of range', { whitelist: [0, 38] }],
    ['a whitelist of non-integers', { whitelist: [1.5] }],
    ['a ratio the engine does not know', { oddEvenRatio: '5:1' }],
    ['a bias with no strength', { frequencyBias: { enabled: true } }],
    ['a bias whose strength is a string', { frequencyBias: { enabled: true, value: '3' } }],
    ['a bias whose enabled flag is a string', { frequencyBias: { enabled: 'yes', value: 3 } }],
    ['a bias that is not an object', { overduePriority: true }],
    ['a sum range missing its maximum', { sumRange: { enabled: true, min: 90 } }],
    ['a maxConsecutive that is not a number', { maxConsecutive: '2' }],
  ])('returns null for %s', (_name, config) => {
    expect(toFilterConfig(config)).toBeNull();
  });

  it('keeps a disabled bias as a bias, not as null', () => {
    expect(toFilterConfig({ frequencyBias: { enabled: false, value: 0 } })?.frequencyBias).toEqual({
      enabled: false,
      value: 0,
    });
  });
});

describe('set row narrowing', () => {
  const row: SetRow = {
    id: 'set-1',
    user_id: 'user-1',
    numbers: [1, 2, 3, 4, 5, 6],
    strong_number: 1,
    set_size: 6,
    is_double_lotto: false,
    is_pinned: false,
    source: 'manual',
    filter_config: validConfig,
    created_at: '2026-12-29T10:00:00.000Z',
  };

  it('maps a valid row', () => {
    expect(mapFromDb(row)).toEqual({
      id: 'set-1',
      userId: 'user-1',
      numbers: [1, 2, 3, 4, 5, 6],
      strongNumber: 1,
      setSize: 6,
      isDoubleLotto: false,
      isPinned: false,
      source: 'manual',
      filterConfig: validConfig,
      createdAt: '2026-12-29T10:00:00.000Z',
    });
  });

  it('turns an unreadable stored config into no filters', () => {
    expect(mapFromDb({ ...row, filter_config: { primeBias: 'yes' } }).filterConfig).toBeNull();
  });

  it('keeps every set size the app can save, and falls back for the rest', () => {
    for (const size of [6, 8, 10, 12] as const) {
      expect(toSetSize(size)).toBe(size);
    }
    expect(toSetSize(7)).toBe(6);
    expect(toSetSource('imported')).toBe('manual');
  });
});
