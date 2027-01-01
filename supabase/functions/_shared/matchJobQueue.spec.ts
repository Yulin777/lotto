import { batchRange, matchJobOutcome, planBatchCount, MATCH_BATCH_SIZE, type MatchJobProgress } from './matchJobQueue';

const progress = (over: Partial<MatchJobProgress> = {}): MatchJobProgress => ({
  total: 3,
  done: 3,
  open: 0,
  failed: 0,
  notify: true,
  ...over,
});

describe('planBatchCount (#54)', () => {
  it('splits the sets into batches of 100', () => {
    expect(planBatchCount(0)).toBe(1);
    expect(planBatchCount(1)).toBe(1);
    expect(planBatchCount(100)).toBe(1);
    expect(planBatchCount(101)).toBe(2);
    expect(planBatchCount(2536)).toBe(26);
    expect(MATCH_BATCH_SIZE).toBe(100);
  });

  it('refuses a plan it cannot compute', () => {
    // A negative count or a zero batch size would plan a batch that never ends.
    expect(() => planBatchCount(-1)).toThrow(/Invalid batch plan/);
    expect(() => planBatchCount(Number.NaN)).toThrow(/Invalid batch plan/);
    expect(() => planBatchCount(10, 0)).toThrow(/Invalid batch plan/);
  });
});

describe('batchRange (#54 review)', () => {
  it('turns a batch ordinal into the rows it covers', () => {
    expect(batchRange(0)).toEqual({ from: 0, to: 99 });
    expect(batchRange(1)).toEqual({ from: 100, to: 199 });
    expect(batchRange(25)).toEqual({ from: 2500, to: 2599 });
  });

  it('covers every set exactly once, with no gap and no overlap', () => {
    // The bug this guards: passing the ordinal straight to the row range made batch k read
    // rows [k, k+99], so the batches overlapped and everything past row ~125 was never
    // computed, while every batch still reported done.
    const setCount = 2536;
    const batches = planBatchCount(setCount);
    const covered = new Set<number>();
    for (let i = 0; i < batches; i++) {
      const { from, to } = batchRange(i);
      for (let row = from; row <= to; row++) covered.add(row);
    }
    for (let row = 0; row < setCount; row++) expect(covered.has(row)).toBe(true);
    // The last batch runs past the final set, which is what a row range does; what matters
    // is that nothing inside the draw is missing and no row is counted twice.
    expect(batchRange(batches - 1).to).toBeGreaterThanOrEqual(setCount - 1);
    expect(covered.size).toBe(batches * MATCH_BATCH_SIZE);
  });

  it('refuses a range it cannot compute', () => {
    expect(() => batchRange(-1)).toThrow(/Invalid batch range/);
    expect(() => batchRange(1.5)).toThrow(/Invalid batch range/);
    expect(() => batchRange(0, 0)).toThrow(/Invalid batch range/);
  });
});

describe('matchJobOutcome (#54)', () => {
  it('announces a draw only when every batch is done', () => {
    expect(matchJobOutcome(progress())).toBe('notify');
  });

  it('waits while any batch is still open, so a push never covers a partial table', () => {
    expect(matchJobOutcome(progress({ done: 2, open: 1 }))).toBe('wait');
  });

  it('gives up, rather than announcing, when a batch used all its attempts', () => {
    // A failed batch means the match table is missing sets; the reveal screen would show
    // wrong results for those sets, so this is a Sentry alert and no push.
    expect(matchJobOutcome(progress({ done: 2, failed: 1 }))).toBe('give-up');
    expect(matchJobOutcome(progress({ failed: 1, open: 1 }))).toBe('give-up');
  });

  it('stays silent when the plan itself was a backfill', () => {
    expect(matchJobOutcome(progress({ notify: false }))).toBe('wait');
  });

  it('waits on a draw with no plan rather than announcing nothing', () => {
    expect(matchJobOutcome(progress({ total: 0, done: 0 }))).toBe('wait');
  });
});
