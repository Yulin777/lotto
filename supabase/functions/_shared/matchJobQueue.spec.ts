import { matchJobOutcome, planBatchCount, MATCH_BATCH_SIZE, type MatchJobProgress } from './matchJobQueue';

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
