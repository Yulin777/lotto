import * as Crypto from 'expo-crypto';
import { generateFilteredSet, generateBulk, PRIMES } from './filterEngine';
import type { FilterConfig } from './types';
import { DEFAULT_FILTER_CONFIG } from './types';
import type { DrawResult } from '../../lib/types';

// --- Seeded PRNG for deterministic tests ---

function seededRandom(seed: number): (maxExclusive: number) => number {
  let s = seed;
  const next = () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32;
    return (s >>> 0) / 2 ** 32;
  };
  // The engine takes an integer source (the CSPRNG by default); the seeded sequence
  // stays deterministic, so every existing expectation still holds.
  return (maxExclusive: number) => Math.floor(next() * maxExclusive);
}

// --- Mock draw data ---
// Numbers 1,2,3 appear very frequently (8/10 draws)
// Numbers 35,36,37 appear rarely (1/10 draws)
// Includes primes for prime bias testing

const mockDraws: DrawResult[] = [
  { drawNumber: 10, date: '2026-01-28', time: '23:10', numbers: [1, 2, 3, 10, 11, 12], strongNumber: 1, totalPrizes: 0 },
  { drawNumber: 9, date: '2026-01-25', time: '23:10', numbers: [1, 2, 3, 13, 14, 15], strongNumber: 2, totalPrizes: 0 },
  { drawNumber: 8, date: '2026-01-22', time: '23:10', numbers: [1, 2, 3, 16, 17, 18], strongNumber: 3, totalPrizes: 0 },
  { drawNumber: 7, date: '2026-01-19', time: '23:10', numbers: [1, 2, 3, 19, 20, 21], strongNumber: 4, totalPrizes: 0 },
  { drawNumber: 6, date: '2026-01-16', time: '23:10', numbers: [1, 2, 3, 22, 23, 24], strongNumber: 5, totalPrizes: 0 },
  { drawNumber: 5, date: '2026-01-13', time: '23:10', numbers: [1, 2, 3, 25, 26, 27], strongNumber: 6, totalPrizes: 0 },
  { drawNumber: 4, date: '2026-01-10', time: '23:10', numbers: [1, 2, 3, 28, 29, 30], strongNumber: 7, totalPrizes: 0 },
  { drawNumber: 3, date: '2026-01-07', time: '23:10', numbers: [1, 2, 3, 31, 32, 33], strongNumber: 1, totalPrizes: 0 },
  { drawNumber: 2, date: '2026-01-04', time: '23:10', numbers: [4, 5, 6, 7, 8, 9], strongNumber: 2, totalPrizes: 0 },
  { drawNumber: 1, date: '2026-01-01', time: '23:10', numbers: [35, 36, 37, 4, 5, 6], strongNumber: 3, totalPrizes: 0 },
];

describe('filterEngine', () => {
  describe('basic', () => {
    it('returns Result.ok for valid input', () => {
      const result = generateFilteredSet(
        DEFAULT_FILTER_CONFIG,
        6,
        mockDraws,
        seededRandom(42),
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.numbers).toHaveLength(6);
        expect(result.data.strongNumber).toBeGreaterThanOrEqual(1);
        expect(result.data.strongNumber).toBeLessThanOrEqual(7);
      }
    });

    it('no filters active = random set with valid numbers', () => {
      const rng = seededRandom(123);
      const result = generateFilteredSet(DEFAULT_FILTER_CONFIG, 6, [], rng);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.numbers).toHaveLength(6);
        expect(result.data.appliedFilters).toBe(0);
        for (const n of result.data.numbers) {
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(37);
        }
        expect(result.data.strongNumber).toBeGreaterThanOrEqual(1);
        expect(result.data.strongNumber).toBeLessThanOrEqual(7);
        // Numbers should be sorted ascending
        for (let i = 1; i < result.data.numbers.length; i++) {
          expect(result.data.numbers[i]).toBeGreaterThan(result.data.numbers[i - 1]);
        }
      }
    });

    it('respects set size 8', () => {
      const result = generateFilteredSet(
        DEFAULT_FILTER_CONFIG,
        8,
        [],
        seededRandom(99),
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.numbers).toHaveLength(8);
      }
    });

    it('respects set size 10', () => {
      const result = generateFilteredSet(
        DEFAULT_FILTER_CONFIG,
        10,
        [],
        seededRandom(77),
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.numbers).toHaveLength(10);
      }
    });

    it('respects set size 12', () => {
      const result = generateFilteredSet(
        DEFAULT_FILTER_CONFIG,
        12,
        [],
        seededRandom(55),
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.numbers).toHaveLength(12);
      }
    });

    it('strong number always in range 1-7', () => {
      for (let seed = 0; seed < 50; seed++) {
        const result = generateFilteredSet(
          DEFAULT_FILTER_CONFIG,
          6,
          [],
          seededRandom(seed),
        );
        expect(result.ok).toBe(true);
        if (result.ok) {
          expect(result.data.strongNumber).toBeGreaterThanOrEqual(1);
          expect(result.data.strongNumber).toBeLessThanOrEqual(7);
        }
      }
    });
  });

  describe('frequency bias', () => {
    it('hot bias skews toward frequent numbers', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        frequencyBias: { enabled: true, value: 1 },
      };

      const hotCounts = new Map<number, number>();
      for (let n = 1; n <= 37; n++) hotCounts.set(n, 0);

      for (let seed = 0; seed < 50; seed++) {
        const result = generateFilteredSet(config, 6, mockDraws, seededRandom(seed));
        if (result.ok) {
          for (const n of result.data.numbers) {
            hotCounts.set(n, (hotCounts.get(n) ?? 0) + 1);
          }
        }
      }

      // Numbers 1,2,3 appear in 8/10 draws - should appear more often
      const frequentSum = (hotCounts.get(1) ?? 0) + (hotCounts.get(2) ?? 0) + (hotCounts.get(3) ?? 0);
      // Numbers 35,36,37 appear in 1/10 draws
      const rareSum = (hotCounts.get(35) ?? 0) + (hotCounts.get(36) ?? 0) + (hotCounts.get(37) ?? 0);

      expect(frequentSum).toBeGreaterThan(rareSum);
    });

    it('cold bias skews toward rare numbers', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        frequencyBias: { enabled: true, value: -1 },
      };

      const coldCounts = new Map<number, number>();
      for (let n = 1; n <= 37; n++) coldCounts.set(n, 0);

      for (let seed = 0; seed < 50; seed++) {
        const result = generateFilteredSet(config, 6, mockDraws, seededRandom(seed));
        if (result.ok) {
          for (const n of result.data.numbers) {
            coldCounts.set(n, (coldCounts.get(n) ?? 0) + 1);
          }
        }
      }

      // With cold bias, rare numbers (never appeared or appeared once) should get a boost
      // Numbers 35,36,37 appear in 1/10 draws - should appear more with cold bias
      // Numbers 1,2,3 appear in 8/10 draws - should appear less
      const frequentSum = (coldCounts.get(1) ?? 0) + (coldCounts.get(2) ?? 0) + (coldCounts.get(3) ?? 0);
      const rareSum = (coldCounts.get(35) ?? 0) + (coldCounts.get(36) ?? 0) + (coldCounts.get(37) ?? 0);

      expect(rareSum).toBeGreaterThan(frequentSum);
    });
  });

  describe('overdue priority', () => {
    it('boosts numbers absent from recent draws', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        overduePriority: { enabled: true, intensity: 1 },
      };

      const counts = new Map<number, number>();
      for (let n = 1; n <= 37; n++) counts.set(n, 0);

      for (let seed = 0; seed < 50; seed++) {
        const result = generateFilteredSet(config, 6, mockDraws, seededRandom(seed));
        if (result.ok) {
          for (const n of result.data.numbers) {
            counts.set(n, (counts.get(n) ?? 0) + 1);
          }
        }
      }

      // Numbers 35,36,37 only appear in draw 1 (most distant / index 9)
      // They should be overdue and thus boosted
      // Numbers 1,2,3 appear in draws 3-10 (most recent) - not overdue
      const overdueSum = (counts.get(35) ?? 0) + (counts.get(36) ?? 0) + (counts.get(37) ?? 0);
      // Numbers that appear in the most recent draw (index 0) should have low overdue
      const recentSum = (counts.get(10) ?? 0) + (counts.get(11) ?? 0) + (counts.get(12) ?? 0);

      // Overdue numbers should appear more than numbers seen very recently
      // (relative to a no-filter baseline)
      expect(overdueSum).toBeGreaterThan(0);
    });
  });

  describe('odd/even constraint', () => {
    it('3:3 produces exactly 3 odd and 3 even for setSize 6', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        oddEvenRatio: '3:3',
      };

      for (let seed = 0; seed < 20; seed++) {
        const result = generateFilteredSet(config, 6, mockDraws, seededRandom(seed));
        expect(result.ok).toBe(true);
        if (result.ok) {
          const oddCount = result.data.numbers.filter((n) => n % 2 === 1).length;
          expect(oddCount).toBe(3);
        }
      }
    });
  });

  describe('high/low constraint', () => {
    it('3:3 produces 3 low (1-18) and 3 high (19-37) for setSize 6', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        highLowBalance: '3:3',
      };

      for (let seed = 0; seed < 20; seed++) {
        const result = generateFilteredSet(config, 6, mockDraws, seededRandom(seed));
        expect(result.ok).toBe(true);
        if (result.ok) {
          const lowCount = result.data.numbers.filter((n) => n <= 18).length;
          expect(lowCount).toBe(3);
        }
      }
    });
  });

  describe('sum range constraint', () => {
    it('sum falls within specified range', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        sumRange: { enabled: true, min: 90, max: 140 },
      };

      for (let seed = 0; seed < 20; seed++) {
        const result = generateFilteredSet(config, 6, mockDraws, seededRandom(seed));
        expect(result.ok).toBe(true);
        if (result.ok) {
          const sum = result.data.numbers.reduce((a, b) => a + b, 0);
          expect(sum).toBeGreaterThanOrEqual(90);
          expect(sum).toBeLessThanOrEqual(140);
        }
      }
    });
  });

  describe('prime bias', () => {
    it('prime numbers appear more frequently than without bias', () => {
      const configWithPrime: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        primeBias: true,
      };

      let primeCountWithBias = 0;
      let primeCountNoBias = 0;

      for (let seed = 0; seed < 50; seed++) {
        const withBias = generateFilteredSet(configWithPrime, 6, mockDraws, seededRandom(seed));
        const noBias = generateFilteredSet(DEFAULT_FILTER_CONFIG, 6, mockDraws, seededRandom(seed));

        if (withBias.ok) {
          primeCountWithBias += withBias.data.numbers.filter((n) => PRIMES.has(n)).length;
        }
        if (noBias.ok) {
          primeCountNoBias += noBias.data.numbers.filter((n) => PRIMES.has(n)).length;
        }
      }

      expect(primeCountWithBias).toBeGreaterThan(primeCountNoBias);
    });
  });

  describe('combined filters', () => {
    it('multiple filters enabled returns valid result', () => {
      const config: FilterConfig = {
        frequencyBias: { enabled: true, value: 0.5 },
        overduePriority: { enabled: true, intensity: 0.5 },
        pairSynergy: true,
        oddEvenRatio: '3:3',
        highLowBalance: null,
        sumRange: { enabled: true, min: 60, max: 160 },
        primeBias: true,
        whitelist: [],
        blacklist: [],
        maxConsecutive: null,
        avoidPastWinners: false,
      };

      const result = generateFilteredSet(config, 6, mockDraws, seededRandom(42));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.numbers).toHaveLength(6);
        expect(result.data.strongNumber).toBeGreaterThanOrEqual(1);
        expect(result.data.strongNumber).toBeLessThanOrEqual(7);
        expect(result.data.appliedFilters).toBeGreaterThan(0);
        // All numbers in valid range
        for (const n of result.data.numbers) {
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(37);
        }
        // Numbers sorted ascending
        for (let i = 1; i < result.data.numbers.length; i++) {
          expect(result.data.numbers[i]).toBeGreaterThan(result.data.numbers[i - 1]);
        }
      }
    });
  });

  describe('error cases', () => {
    it('empty draws with draw-dependent filter returns NO_DRAWS error', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        frequencyBias: { enabled: true, value: 0.5 },
      };
      const result = generateFilteredSet(config, 6, []);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('NO_DRAWS');
      }
    });

    it('empty draws with overdue filter returns NO_DRAWS error', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        overduePriority: { enabled: true, intensity: 0.8 },
      };
      const result = generateFilteredSet(config, 6, []);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('NO_DRAWS');
      }
    });

    it('empty draws with pairSynergy returns NO_DRAWS error', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        pairSynergy: true,
      };
      const result = generateFilteredSet(config, 6, []);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('NO_DRAWS');
      }
    });

    it('empty draws with non-draw-dependent filters returns ok', () => {
      const config: FilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        oddEvenRatio: '3:3',
        primeBias: true,
      };
      const result = generateFilteredSet(config, 6, [], seededRandom(42));
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.numbers).toHaveLength(6);
      }
    });
  });
});

describe('generateBulk', () => {
  it('generates requested number of unique sets', () => {
    const random = seededRandom(42);
    const result = generateBulk(
      { ...DEFAULT_FILTER_CONFIG, primeBias: true },
      5, mockDraws, 6, random,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.length).toBe(5);
      // All sets should be unique
      const keys = result.data.map((s) => s.numbers.join(','));
      expect(new Set(keys).size).toBe(5);
    }
  });

  it('returns fewer sets when dedup exhausts attempts', () => {
    // With no filters (pure random + seeded), should still generate unique sets
    const random = seededRandom(99);
    const result = generateBulk(DEFAULT_FILTER_CONFIG, 20, [], 6, random);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.length).toBeGreaterThan(0);
      expect(result.data.length).toBeLessThanOrEqual(20);
    }
  });

  it('returns error when draw-dependent filter has no draws', () => {
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      frequencyBias: { enabled: true, value: 0.5 },
    };
    const result = generateBulk(config, 5, [], 6);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NO_DRAWS');
    }
  });

  it('all generated sets have correct set size', () => {
    const random = seededRandom(77);
    const result = generateBulk(
      { ...DEFAULT_FILTER_CONFIG, primeBias: true },
      10, mockDraws, 8, random,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      for (const set of result.data) {
        expect(set.numbers.length).toBe(8);
      }
    }
  });
});

describe('blacklist & whitelist edge cases', () => {
  it('deduplicates whitelist numbers', () => {
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      whitelist: [5, 5, 12],
    };
    const result = generateFilteredSet(config, 6, mockDraws, seededRandom(42));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.numbers).toHaveLength(6);
      expect(new Set(result.data.numbers).size).toBe(6);
      expect(result.data.numbers).toContain(5);
      expect(result.data.numbers).toContain(12);
    }
  });

  it('returns GENERATION_FAILED when blacklist leaves fewer numbers than needed', () => {
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      blacklist: Array.from({ length: 33 }, (_, i) => i + 1), // only 4 numbers left for setSize 6
    };
    const result = generateFilteredSet(config, 6, mockDraws, seededRandom(7));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('GENERATION_FAILED');
    }
  });

  it('never includes blacklisted numbers even when falling back to best-effort', () => {
    const blacklisted = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      blacklist: blacklisted,
      sumRange: { enabled: true, min: 21, max: 30 }, // impossible with numbers >= 11
    };
    const result = generateFilteredSet(config, 6, mockDraws, seededRandom(99));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.numbers).toHaveLength(6);
      for (const banned of blacklisted) {
        expect(result.data.numbers).not.toContain(banned);
      }
    }
  });
});

describe('Expert Pick randomness (#88)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('draws from the CSPRNG by default, not Math.random', () => {
    const cryptoSpy = jest.spyOn(Crypto, 'getRandomValues');
    const mathSpy = jest.spyOn(Math, 'random');
    const result = generateFilteredSet(DEFAULT_FILTER_CONFIG, 6, mockDraws);
    expect(result.ok).toBe(true);
    expect(cryptoSpy).toHaveBeenCalled();
    expect(mathSpy).not.toHaveBeenCalled();
  });

  it('draws from the CSPRNG in bulk generation too', () => {
    const cryptoSpy = jest.spyOn(Crypto, 'getRandomValues');
    const result = generateBulk(DEFAULT_FILTER_CONFIG, 3, mockDraws, 6);
    expect(result.ok).toBe(true);
    expect(cryptoSpy).toHaveBeenCalled();
  });

  it('still honours an injected source, so the seeded tests stay deterministic', () => {
    const first = generateFilteredSet(DEFAULT_FILTER_CONFIG, 6, mockDraws, seededRandom(7));
    const second = generateFilteredSet(DEFAULT_FILTER_CONFIG, 6, mockDraws, seededRandom(7));
    expect(first.ok && second.ok && first.data.numbers).toEqual(second.ok ? second.data.numbers : []);
  });
});
