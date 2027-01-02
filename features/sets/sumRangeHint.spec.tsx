import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { computeSumRangeHint } from './sumRangeHint';
import { SumRangeHint } from './components/sumRangeHint';
import { translateIn } from '@/lib/i18n';

jest.mock('@/features/results', () => ({
  useDraws: () => ({ latestDraw: null, pastDraws: [] }),
}));

const mockRange = jest.fn();
jest.mock('@/features/analytics', () => ({
  useRangeAnalytics: (...args: unknown[]) => mockRange(...args),
  SUM_BUCKET_LABEL_KEYS: jest.requireActual('@/features/analytics/components/sumDistributionChart').SUM_BUCKET_LABEL_KEYS,
}));

// All-time counts verified against SQL over 1,745 draws.
const ALL_TIME = [
  { key: 'under_80', min: 21, max: 79, count: 124 },
  { key: '80_99', min: 80, max: 99, count: 384 },
  { key: '100_119', min: 100, max: 119, count: 508 },
  { key: '120_139', min: 120, max: 139, count: 450 },
  { key: '140_159', min: 140, max: 159, count: 227 },
  { key: '160_plus', min: 160, max: 300, count: 52 },
];

describe('computeSumRangeHint', () => {
  it('returns sum, bucket and whole-percent all-time share for a full 6-number set', () => {
    // 5+12+18+23+25+29 = 112
    expect(computeSumRangeHint([5, 12, 18, 23, 25, 29], 6, ALL_TIME as any)).toEqual({
      sum: 112,
      bucketKey: '100_119',
      percent: 29,
    });
  });

  it('is hidden while fewer than 6 numbers are picked', () => {
    expect(computeSumRangeHint([5, 12, 18, 23, 25], 6, ALL_TIME as any)).toBeNull();
    expect(computeSumRangeHint([], 6, ALL_TIME as any)).toBeNull();
  });

  it('is skipped for systematic 8/10/12 sets', () => {
    const eight = [1, 5, 12, 18, 23, 25, 29, 33];
    expect(computeSumRangeHint(eight, 8, ALL_TIME as any)).toBeNull();
    expect(computeSumRangeHint(eight.slice(0, 6), 8, ALL_TIME as any)).toBeNull();
  });

  it('is hidden when bucket data is missing, empty, or the old 3-bucket shape', () => {
    const six = [5, 12, 18, 23, 25, 29];
    expect(computeSumRangeHint(six, 6, undefined)).toBeNull();
    expect(computeSumRangeHint(six, 6, ALL_TIME.map((b) => ({ ...b, count: 0 })) as any)).toBeNull();
    expect(
      computeSumRangeHint(six, 6, [
        { key: 'low', min: 21, max: 99, count: 30 },
        { key: 'avg', min: 100, max: 130, count: 45 },
        { key: 'high', min: 131, max: 300, count: 25 },
      ] as any),
    ).toBeNull();
  });
});

describe('sum hint text', () => {
  it('formats in English and Hebrew', () => {
    expect(
      translateIn('en', 'build.sumHint', { sum: 112, range: '100–119', percent: 29 }),
    ).toBe('Sum 112 · in the 100–119 range, like 29% of past draws');
    expect(
      translateIn('he', 'build.sumHint', { sum: 112, range: '100–119', percent: 29 }),
    ).toBe('סכום 112 · בטווח 100–119, כמו 29% מההגרלות');
  });
});

describe('SumRangeHint', () => {
  beforeEach(() => {
    mockRange.mockReturnValue({ data: { sumDistribution: ALL_TIME } });
  });

  it('shows the hint once 6 numbers are picked, reading all-time stats', async () => {
    await render(<SumRangeHint selectedNumbers={[5, 12, 18, 23, 25, 29]} setSize={6} />);
    expect(screen.getByTestId('sum-range-hint')).toHaveTextContent(
      'Sum 112 · in the 100–119 range, like 29% of past draws',
    );
    expect(mockRange).toHaveBeenCalledWith(expect.anything(), 'all_time');
  });

  it('keeps the slot but hides the text with fewer than 6 picks or for systematic sets', async () => {
    const { rerender } = await render(<SumRangeHint selectedNumbers={[5, 12, 18]} setSize={6} />);
    expect(screen.getByTestId('sum-range-hint-slot')).toBeTruthy();
    expect(screen.queryByTestId('sum-range-hint')).toBeNull();

    await rerender(<SumRangeHint selectedNumbers={[1, 5, 12, 18, 23, 25, 29, 33]} setSize={8} />);
    expect(screen.getByTestId('sum-range-hint-slot')).toBeTruthy();
    expect(screen.queryByTestId('sum-range-hint')).toBeNull();
  });
});
