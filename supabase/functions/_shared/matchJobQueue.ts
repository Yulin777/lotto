/**
 * The parts of the match-job queue that are decisions rather than SQL (#54).
 *
 * The queue itself lives in `supabase/migrations/029_match_jobs.sql` and its claim, retry
 * and completion rules are tested there against a real Postgres. What is left is the two
 * things the edge function has to decide from the numbers the database returns: how many
 * batches a draw needs, and what a progress row means. Keeping them here means they are
 * covered by jest, like the rest of the function's logic.
 */

/** Sets per batch. Big enough that a normal draw is a handful of batches, small enough that
 * one failed batch is cheap to redo. */
export const MATCH_BATCH_SIZE = 100;

/** Batches a draw gets before the queue marks it failed. Mirrors
 * `lotto_match_job_max_attempts()` in migration 029. */
export const MATCH_JOB_MAX_ATTEMPTS = 3;

/**
 * How many batches a draw with `setCount` sets needs. Always at least one: a draw with no
 * sets still gets a batch, so it takes the same path (claim, compute nothing, mark done,
 * notify) as every other draw instead of a special case in the function.
 */
export function planBatchCount(setCount: number, batchSize: number = MATCH_BATCH_SIZE): number {
  if (!Number.isFinite(setCount) || setCount < 0 || !Number.isFinite(batchSize) || batchSize <= 0) {
    throw new Error(`Invalid batch plan: setCount=${setCount} batchSize=${batchSize}`);
  }
  return Math.max(1, Math.ceil(setCount / batchSize));
}

export interface BatchRange {
  /** First row of the batch, inclusive. */
  from: number;
  /** Last row of the batch, inclusive. */
  to: number;
}

/**
 * The rows a batch covers. The queue stores the batch's ordinal, not a row offset, so this
 * multiplication is the only place the two units meet (#54 review).
 *
 * Getting it wrong is silent in every direction: batch k would read rows [k, k+99] instead
 * of [k*100, k*100+99], the batches would overlap, sets past the first hundred or so would
 * never get a match row, and every batch would still report done.
 */
export function batchRange(batchIndex: number, batchSize: number = MATCH_BATCH_SIZE): BatchRange {
  if (!Number.isInteger(batchIndex) || batchIndex < 0 || !Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error(`Invalid batch range: batchIndex=${batchIndex} batchSize=${batchSize}`);
  }
  const from = batchIndex * batchSize;
  return { from, to: from + batchSize - 1 };
}

export interface MatchJobProgress {
  total: number;
  done: number;
  open: number;
  failed: number;
  notify: boolean;
}

/**
 * What this draw needs next.
 *
 * - `give-up`: at least one batch used all its attempts. The match table is incomplete, so
 *   the draw is not announced (a push over a partial table shows wrong reveal results) and
 *   the failure goes to Sentry for a human.
 * - `wait`: batches are still open, so the five-minute resume will pick them up.
 * - `notify`: every batch is done and the plan allows a push.
 */
export type MatchJobOutcome = 'notify' | 'wait' | 'give-up';

export function matchJobOutcome(progress: MatchJobProgress): MatchJobOutcome {
  if (progress.failed > 0) return 'give-up';
  if (progress.total === 0 || progress.open > 0) return 'wait';
  return progress.notify ? 'notify' : 'wait';
}
