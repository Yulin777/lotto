import {
  computeAllRangeStats,
  computeCommonPairs,
  computeFrequency,
  computeNumberDetails,
  computeOddEven,
  computeOverdue,
  computePercentiles,
  computeSumDistribution,
  filterDrawsByRange,
  type AnalyticsDrawInput,
} from './analyticsCompute';

const SAMPLE_DRAWS: AnalyticsDrawInput[] = [
  // Newest first
  { drawNumber: 105, date: '2026-12-26', numbers: [1, 3, 5, 7, 9, 11] },     // sum 36 (low), 6 odd
  { drawNumber: 104, date: '2026-12-10', numbers: [2, 4, 6, 8, 10, 12] },    // sum 42 (low), 0 odd
  { drawNumber: 103, date: '2026-08-15', numbers: [1, 19, 20, 21, 22, 23] }, // sum 106 (avg), 4 odd
  { drawNumber: 102, date: '2026-07-10', numbers: [1, 19, 25, 26, 27, 28] }, // sum 126 (avg), 4 odd
  { drawNumber: 101, date: '2025-05-01', numbers: [19, 20, 30, 31, 35, 37] }, // sum 172 (high), 4 odd
];

const NOW = new Date('2026-12-29T12:00:00Z');

describe('filterDrawsByRange', () => {
  it('filters draws accurately for each range', () => {
    expect(filterDrawsByRange(SAMPLE_DRAWS, 'all_time', NOW)).toHaveLength(5);
    expect(filterDrawsByRange(SAMPLE_DRAWS, 'last_year', NOW)).toHaveLength(4);
    expect(filterDrawsByRange(SAMPLE_DRAWS, 'last_6_months', NOW)).toHaveLength(4);
    expect(filterDrawsByRange(SAMPLE_DRAWS, 'last_30_days', NOW)).toHaveLength(2);
  });
});

describe('computeFrequency & computePercentiles', () => {
  it('counts appearances for 1..37 and ignores out-of-range legacy numbers', () => {
    const withLegacy: AnalyticsDrawInput[] = [
      ...SAMPLE_DRAWS,
      { drawNumber: 100, date: '2008-01-01', numbers: [1, 2, 3, 4, 42, 45] },
    ];
    const freq = computeFrequency(withLegacy);
    expect(freq.totalDraws).toBe(6);
    expect(freq.frequencies[1]).toBe(4);
    expect(freq.frequencies[19]).toBe(3);
    expect(freq.frequencies[42]).toBeUndefined();
    expect(Object.keys(freq.frequencies)).toHaveLength(37);
  });

  it('produces deterministic rank percentiles in (0, 1]', () => {
    const { frequencies } = computeFrequency(SAMPLE_DRAWS);
    const p = computePercentiles(frequencies);
    expect(p.size).toBe(37);
    expect(p.get(1)).toBeGreaterThan(0.9);
    expect(p.get(19)).toBeGreaterThan(0.9);
  });
});

describe('computeOverdue', () => {
  it('tracks drawsSince and lastDate within the provided slice', () => {
    const overdue = computeOverdue(SAMPLE_DRAWS);
    const entry1 = overdue.find((e) => e.number === 1);
    const entry19 = overdue.find((e) => e.number === 19);
    const entry36 = overdue.find((e) => e.number === 36);
    expect(entry1).toEqual({ number: 1, drawsSince: 0, lastDate: '2026-12-26' });
    expect(entry19).toEqual({ number: 19, drawsSince: 2, lastDate: '2026-08-15' });
    expect(entry36).toEqual({ number: 36, drawsSince: 5, lastDate: null });
  });
});

describe('computeOddEven & computeSumDistribution & computeCommonPairs', () => {
  it('computes odd/even percentages accurately', () => {
    // Total 30 numbers, odd = 6 + 0 + 4 + 4 + 4 = 18 => 60%
    const oe = computeOddEven(SAMPLE_DRAWS);
    expect(oe).toEqual({ oddPercent: 60, evenPercent: 40, totalDraws: 5 });
  });

  it('buckets sums into low (21-99), avg (100-130), high (131-300)', () => {
    const buckets = computeSumDistribution(SAMPLE_DRAWS);
    expect(buckets.map((b) => [b.key, b.count])).toEqual([
      ['low', 2],
      ['avg', 2],
      ['high', 1],
    ]);
  });

  it('finds top co-occurring pairs deterministically', () => {
    const pairs = computeCommonPairs(SAMPLE_DRAWS, 4);
    expect(pairs[0]).toEqual({ a: 1, b: 19, count: 2 });
  });
});

describe('computeNumberDetails', () => {
  it('computes frequency, trend (recent half vs earlier half), and last appearances', () => {
    const details = computeNumberDetails(SAMPLE_DRAWS);
    // mid = 2: recent = [105, 104], earlier = [103, 102, 101]
    // 19 appeared 0/2 in recent, 3/3 in earlier => 'down'
    expect(details[19]).toEqual({
      frequency: 3,
      trend: 'down',
      lastAppearances: [
        { drawNumber: 103, date: '2026-08-15' },
        { drawNumber: 102, date: '2026-07-10' },
        { drawNumber: 101, date: '2025-05-01' },
      ],
    });
    // 3 appeared 1/2 in recent, 0/3 in earlier => 'up'
    expect(details[3].trend).toBe('up');
    // 36 appeared 0/2 and 0/3 => 'flat'
    expect(details[36].trend).toBe('flat');
  });

  it('keeps frequency consistent across computeAllRangeStats', () => {
    const all = computeAllRangeStats(SAMPLE_DRAWS, 'all_time', NOW);
    const m30 = computeAllRangeStats(SAMPLE_DRAWS, 'last_30_days', NOW);
    expect(all.number_details[19].frequency).toBe(all.frequency.frequencies[19]);
    expect(m30.number_details[19].frequency).toBe(0);
    expect(m30.number_details[19].lastAppearances).toEqual([]);
  });
});
