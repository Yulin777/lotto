import { generateFilteredSet } from './filterEngine';
import { DEFAULT_FILTER_CONFIG, type FilterConfig } from './types';
import type { DrawResult } from '../../lib/types';

// #65 review: Expert Pick now sees the full history (~2,500 draws) instead of
// 50. Pair and overdue weights used raw counts or divided by the window size,
// so they changed strength with the window. They are now scaled to a 50-draw
// window. These tests compare behaviour on 50 draws and on 2,500 draws.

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

const draw = (n: number, numbers: number[]): DrawResult => ({
  drawNumber: n,
  date: '2020-01-01',
  time: '23:10',
  numbers,
  strongNumber: 1,
  totalPrizes: 0,
});

/** Newest first. Number 37 never appears in the newest 60 draws. */
function history(length: number): DrawResult[] {
  const out: DrawResult[] = [];
  for (let i = 0; i < length; i++) {
    const base = 1 + ((i * 7) % 30);
    const nums = i < 60
      ? [base, base + 1, base + 2, base + 3, base + 4, base + 5].map((n) => ((n - 1) % 36) + 1)
      : [37, base, base + 1, base + 2, base + 3, base + 4].map((n, idx) => (idx > 0 ? ((n - 1) % 36) + 1 : n));
    out.push(draw(length - i, Array.from(new Set(nums)).slice(0, 6)));
  }
  return out;
}

function rate(config: FilterConfig, draws: DrawResult[], pick: (nums: number[]) => boolean, runs = 600): number {
  const random = seededRandom(42);
  let hits = 0;
  for (let i = 0; i < runs; i++) {
    const r = generateFilteredSet(config, 6, draws, random);
    if (r.ok && pick(r.data.numbers)) hits++;
  }
  return hits / runs;
}

const overdue: FilterConfig = {
  ...DEFAULT_FILTER_CONFIG,
  overduePriority: { enabled: true, intensity: 1 },
};

describe('Expert Pick weights do not re-scale with the full history (#65)', () => {
  it('keeps Overdue Priority strong on the full history', () => {
    const long = history(2500);
    const withOverdue = rate(overdue, long, (n) => n.includes(37));
    const plain = rate(DEFAULT_FILTER_CONFIG, long, (n) => n.includes(37));
    // Before the fix the boost was drawsSince / 2500, almost nothing.
    expect(withOverdue).toBeGreaterThan(plain * 1.5);
  });

  it('gives Overdue Priority a similar effect on 50 draws and on the full history', () => {
    const short = history(50);
    const long = history(2500);
    const a = rate(overdue, short, (n) => n.includes(37));
    const b = rate(overdue, long, (n) => n.includes(37));
    expect(Math.abs(a - b)).toBeLessThan(0.08);
  });

  it('does not let pair synergy swamp the other numbers on the full history', () => {
    // 10 and 11 appear together in every draw.
    const long: DrawResult[] = [];
    for (let i = 0; i < 2500; i++) {
      const x = 12 + (i % 20);
      long.push(draw(2500 - i, [10, 11, x, x + 1 > 37 ? 1 : x + 1, 33, 34].filter((v, idx, arr) => arr.indexOf(v) === idx)));
    }
    const pairs: FilterConfig = { ...DEFAULT_FILTER_CONFIG, pairSynergy: true, whitelist: [10] };
    const partner = rate(pairs, long, (n) => n.includes(11));
    // Unscaled, co-occurrence ~2,500 boosts 11 by hundreds and it is picked almost always.
    expect(partner).toBeLessThan(0.9);
  });
});
