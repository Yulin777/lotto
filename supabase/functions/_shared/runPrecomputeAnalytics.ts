import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createLogger, type Logger } from './log.ts';
import { LOTTO_MAX } from '../../../lib/analyticsTypes.ts';

import {
  TIME_RANGES,
  STAT_TYPES,
  computeAllRangeStats,
  type AnalyticsDrawInput,
} from '../../../lib/analyticsCompute.ts';

// Regular-number stats use every draw of the 6-of-37 matrix (draw 1464, 2005, onward).
// Draws with max_number 45 or 49 come from earlier, larger matrices.

interface DrawRow {
  draw_number: number;
  date: string;
  numbers: number[];
}

const PAGE_SIZE = 1000;

/** Used when a caller has no logger of its own; the draw is unknown to it. */
const defaultLog = createLogger('precomputeAnalytics');

async function fetchAllDraws(supabaseAdmin: SupabaseClient): Promise<AnalyticsDrawInput[]> {
  const all: AnalyticsDrawInput[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabaseAdmin
      .from('draws')
      .select('draw_number, date, numbers')
      // Only 6-of-37 draws (1464 onward); older archive draws use other matrices.
      .eq('max_number', LOTTO_MAX)
      .order('draw_number', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Failed to fetch draws (offset ${from}): ${error.message}`);
    }

    const rows = (data ?? []) as DrawRow[];
    for (const row of rows) {
      all.push({
        drawNumber: row.draw_number,
        date: row.date,
        numbers: row.numbers,
      });
    }

    if (rows.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return all;
}

export async function runPrecomputeAnalytics(supabaseAdmin: SupabaseClient, log?: Logger) {
  const draws = await fetchAllDraws(supabaseAdmin);

  if (draws.length === 0) {
    (log ?? defaultLog).info('No draws found, nothing to compute');
    return { computed: 0, totalDraws: 0, statTypes: [] as string[], timeRanges: [] as string[] };
  }

  const now = new Date();
  const computedAt = now.toISOString();
  const upsertRows: Array<{
    stat_type: string;
    time_range: string;
    data: unknown;
    computed_at: string;
  }> = [];

  for (const timeRange of TIME_RANGES) {
    const stats = computeAllRangeStats(draws, timeRange, now);
    for (const statType of STAT_TYPES) {
      upsertRows.push({
        stat_type: statType,
        time_range: timeRange,
        data: stats[statType],
        computed_at: computedAt,
      });
    }
  }

  const { error: upsertError } = await supabaseAdmin
    .from('analytics_cache')
    .upsert(upsertRows, { onConflict: 'stat_type,time_range' });

  if (upsertError) {
    throw new Error(`analytics_cache upsert failed: ${upsertError.message}`);
  }

  // The analytics leg belongs to the same draw chain as the rest: with a logger
  // threaded in, its lines carry the draw instead of a bare prefix (#199 review).
  (log ?? defaultLog).info(
    `Computed ${upsertRows.length} analytics entries ` +
      `(${STAT_TYPES.length} stat types × ${TIME_RANGES.length} time ranges) ` +
      `from ${draws.length} draws`,
  );

  return {
    computed: upsertRows.length,
    totalDraws: draws.length,
    statTypes: [...STAT_TYPES],
    timeRanges: [...TIME_RANGES],
  };
}

/** Wait before the retry, doubled per attempt. */
const RETRY_BACKOFF_MS = 500;

export interface PrecomputeOutcome {
  ok: boolean;
  attempts: number;
  error?: string;
}

/**
 * Run the precompute, retrying once. Callers that chain it (fetchDrawResults) report
 * the outcome instead of logging and swallowing it, so a stale cache shows up as a
 * failed run rather than as plausible-but-old numbers on the Analytics screen (#100).
 */
export async function runPrecomputeAnalyticsWithRetry(
  supabaseAdmin: SupabaseClient,
  run: (client: SupabaseClient, log?: Logger) => Promise<unknown> = runPrecomputeAnalytics,
  attempts = 2,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log: Logger = defaultLog,
): Promise<PrecomputeOutcome> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await run(supabaseAdmin);
      return { ok: true, attempts: attempt };
    } catch (err: unknown) {
      lastError = err;
      log.error(`attempt ${attempt}/${attempts} failed:`, err);
      // Back off before the next attempt: an immediate retry hits the same
      // overloaded database and burns the second chance (#100 review).
      if (attempt < attempts) await sleep(RETRY_BACKOFF_MS * attempt);
    }
  }
  return {
    ok: false,
    attempts,
    error: lastError instanceof Error ? lastError.message : String(lastError),
  };
}
