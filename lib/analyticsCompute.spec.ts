import {
  computeAllRangeStats,
  computeCommonPairs,
  computeFrequency,
  computeNumberDetails,
  computeOddEven,
  computeOverdue,
  computePercentiles,
  computeSumDistribution,
  sumDistributionShares,
  sumBucketKeyFor,
  isSumDistributionBuckets,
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

  it('buckets sums into 20-wide ranges (under 80, 80-99, ..., 160+)', () => {
    // Sample sums: 36, 42 (under 80); 106 (100-119); 126 (120-139); 172 (160+)
    const buckets = computeSumDistribution(SAMPLE_DRAWS);
    expect(buckets.map((b) => [b.key, b.count])).toEqual([
      ['under_80', 2],
      ['80_99', 0],
      ['100_119', 1],
      ['120_139', 1],
      ['140_159', 0],
      ['160_plus', 1],
    ]);
  });

  it('places boundary sums in the right bucket', () => {
    const mk = (drawNumber: number, numbers: number[]) => ({ drawNumber, date: '2026-01-01', numbers });
    const buckets = computeSumDistribution([
      mk(1, [1, 2, 3, 4, 5, 6]), // 21
      mk(2, [4, 9, 14, 15, 17, 20]), // 79
      mk(3, [5, 9, 14, 15, 17, 20]), // 80
      mk(4, [9, 14, 15, 17, 20, 24]), // 99
      mk(5, [10, 14, 15, 17, 20, 24]), // 100
      mk(6, [14, 17, 20, 24, 36, 37]), // 148
      mk(7, [19, 24, 27, 28, 30, 31]), // 159
      mk(8, [20, 24, 27, 28, 30, 31]), // 160
      mk(9, [32, 33, 34, 35, 36, 37]), // 207
    ]);
    expect(buckets.map((b) => b.count)).toEqual([2, 2, 1, 0, 2, 2]);
  });;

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

describe('sumDistributionShares & isSumDistributionBuckets', () => {
  const allTime = [
    { key: 'under_80' as const, min: 21, max: 79, count: 124 },
    { key: '80_99' as const, min: 80, max: 99, count: 384 },
    { key: '100_119' as const, min: 100, max: 119, count: 508 },
    { key: '120_139' as const, min: 120, max: 139, count: 450 },
    { key: '140_159' as const, min: 140, max: 159, count: 227 },
    { key: '160_plus' as const, min: 160, max: 300, count: 52 },
  ];

  it('computes 1-decimal shares sorted by share descending', () => {
    expect(allTime.reduce((a, b) => a + b.count, 0)).toBe(1745);
    expect(sumDistributionShares(allTime).map((b) => [b.key, b.percent])).toEqual([
      ['100_119', 29.1],
      ['120_139', 25.8],
      ['80_99', 22.0],
      ['140_159', 13.0],
      ['under_80', 7.1],
      ['160_plus', 3.0],
    ]);
  });

  it('keeps natural order on ties and handles empty input', () => {
    const tied = allTime.map((b) => ({ ...b, count: 0 }));
    expect(sumDistributionShares(tied).map((b) => b.key)).toEqual(allTime.map((b) => b.key));
    expect(sumDistributionShares(tied).every((b) => b.percent === 0)).toBe(true);
  });

  it('maps sums to bucket keys at boundaries', () => {
    expect([21, 79, 80, 99, 100, 119, 120, 139, 140, 159, 160, 207].map(sumBucketKeyFor)).toEqual([
      'under_80', 'under_80', '80_99', '80_99', '100_119', '100_119',
      '120_139', '120_139', '140_159', '140_159', '160_plus', '160_plus',
    ]);
  });

  it('rejects the old 3-bucket cache shape', () => {
    expect(isSumDistributionBuckets(allTime)).toBe(true);
    expect(
      isSumDistributionBuckets([
        { key: 'low', min: 21, max: 99, count: 30 },
        { key: 'avg', min: 100, max: 130, count: 45 },
        { key: 'high', min: 131, max: 300, count: 25 },
      ]),
    ).toBe(false);
    expect(isSumDistributionBuckets(null)).toBe(false);
  });
});

describe('count-based ranges', () => {
  const many: AnalyticsDrawInput[] = Array.from({ length: 120 }, (_, i) => ({
    drawNumber: 3999 - i,
    date: '2026-01-01',
    numbers: i < 50 ? [19, 1, 2, 3, 4, 5] : [6, 7, 8, 9, 10, 11],
  }));

  it('takes the N newest draws regardless of date', () => {
    expect(filterDrawsByRange(many, 'last_50_draws', NOW)).toHaveLength(50);
    expect(filterDrawsByRange(many, 'last_100_draws', NOW)).toHaveLength(100);
    expect(filterDrawsByRange(many, 'last_100_draws', NOW)[0].drawNumber).toBe(3999);
    // Fewer draws available than requested: use what exists.
    expect(filterDrawsByRange(many, 'last_500_draws', NOW)).toHaveLength(120);
    expect(filterDrawsByRange(many, 'last_1000_draws', NOW)).toHaveLength(120);
  });

  it('computes stats over exactly that many draws', () => {
    const s50 = computeAllRangeStats(many, 'last_50_draws', NOW);
    const s100 = computeAllRangeStats(many, 'last_100_draws', NOW);
    expect(s50.frequency.totalDraws).toBe(50);
    expect(s50.frequency.frequencies[19]).toBe(50);
    expect(s100.frequency.totalDraws).toBe(100);
    expect(s100.frequency.frequencies[19]).toBe(50);
    expect(s100.number_details[19].frequency).toBe(50);
  });
});
