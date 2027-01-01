import type { Database } from './database.types';

import { toFilterConfig, toSetSize, toSetSource } from '@/features/sets/setRowMappers';
import type { LottoSet } from './types';

jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: jest.fn() }, from: jest.fn() } }));

// The hand-written Database type is only useful if it matches the migrations, and the
// row mappers only useful if they survive a row that does not (#57). These are compile-
// time assertions with a runtime check that the mapper output is a usable set.
const row: Database['public']['Tables']['sets']['Row'] = {
  id: 'set-1',
  user_id: 'user-1',
  numbers: [1, 2, 3, 4, 5, 6],
  strong_number: 1,
  set_size: 6,
  is_double_lotto: false,
  is_pinned: false,
  source: 'manual',
  filter_config: null,
  created_at: '2026-12-29T10:00:00.000Z',
};

describe('sets row narrowing', () => {
  test('keeps a valid row as it is', () => {
    expect(toSetSize(row.set_size)).toBe(6);
    expect(toSetSource(row.source)).toBe('manual');
    expect(toFilterConfig(row.filter_config)).toBeNull();
  });

  test('accepts every set size the app can save', () => {
    const sizes: LottoSet['setSize'][] = [6, 8, 10, 12];
    for (const size of sizes) {
      expect(toSetSize(size)).toBe(size);
    }
  });

  test('falls back instead of crashing on an unexpected row', () => {
    expect(toSetSize(7)).toBe(6);
    expect(toSetSource('imported')).toBe('manual');
    expect(toFilterConfig('not an object')).toBeNull();
    expect(toFilterConfig(undefined)).toBeNull();
  });

  test('keeps a filter config object', () => {
    expect(toFilterConfig({ primeBias: true })).toMatchObject({ primeBias: true });
  });
});

describe('the Database type covers the columns the app reads', () => {
  test('draws carry the columns the results screen maps', () => {
    const draw: Database['public']['Tables']['draws']['Row'] = {
      draw_number: 3999,
      date: '2026-12-29',
      time: '23:10',
      numbers: [1, 2, 3, 4, 5, 6],
      strong_number: 1,
      total_prizes: 0,
      created_at: '2026-12-29T21:00:00.000Z',
      extra_numbers: null,
      source: null,
      fetched_at: null,
      raw_hash: null,
      max_number: 37,
    };
    expect(draw.max_number).toBe(37);
  });

  test('next_draw carries the announced sales close', () => {
    const next: Database['public']['Tables']['next_draw']['Row'] = {
      id: 1,
      draw_number: 4000,
      jackpot: 5000000,
      double_jackpot: null,
      sales_close: '2027-01-02 22:45',
      sales_close_at: '2027-01-02T20:45:00.000Z',
      updated_at: '2026-12-29T21:00:00.000Z',
    };
    expect(next.sales_close_at).toBe('2027-01-02T20:45:00.000Z');
  });
});
