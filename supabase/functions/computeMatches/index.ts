import { computeMatch, type SetInput } from '../../../lib/matchEngine.ts';
import { percentileValue } from '../../../lib/percentile.ts';
import { isAuthorizedFor } from '../_shared/authorize.ts';
import type { DrawResult } from '../../../lib/types.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { isNonNegativeInt, isPositiveInt, readJsonObject } from '../_shared/validateInput.ts';
import { createLogger, type Logger } from '../_shared/log.ts';
import { functionTelemetry } from '../_shared/telemetry.ts';
import { batchRange, matchJobOutcome, planBatchCount } from '../_shared/matchJobQueue.ts';

/**
 * Compute the matches for one draw, one queued batch at a time (#54).
 *
 * The old version paged by offset and re-invoked itself with an un-awaited
 * `fetch().catch(log)`: when that invoke failed the chain stopped, the rest of the sets
 * stayed unmatched, and the draw's push went out over a partial match table with nothing
 * recorded that work was owed.
 *
 * Now the batches are rows in `public.match_jobs`. Each invocation claims what it can,
 * computes it, and reports back; a cron posts any draw whose batches are still open (every
 * fifteen minutes through a draw night, hourly otherwise, migration 038), so a killed
 * invocation resumes instead of vanishing. The draw is announced only
 * when every batch of it is done, and a batch that used all its attempts goes to Sentry
 * instead of a push.
 */

/** Compute for at most this long, then let the next invocation (or the resume) continue. */
const TIME_BUDGET_MS = 25_000;

// The percentile table lives in lib/percentile.ts, shared with the reveal cards (#87).
function mapDrawRow(row: Record<string, unknown>): DrawResult {
  return {
    drawNumber: row.draw_number as number,
    date: row.date as string,
    time: row.time as string,
    numbers: row.numbers as number[],
    strongNumber: row.strong_number as number,
    totalPrizes: row.total_prizes as number,
  };
}

function mapSetRow(row: Record<string, unknown>): SetInput & { id: string } {
  return {
    id: row.id as string,
    numbers: row.numbers as number[],
    strongNumber: row.strong_number as number,
    setSize: row.set_size as 6 | 8 | 10 | 12,
  };
}

// Tell sendNotifications a draw is ready. A failed call used to be invisible
// except in logs, so check the status and retry once. sendNotifications returns
// an error status only when a database read failed, before any push is sent,
// so one retry cannot double-send for that reason.
async function notifyDrawResults(
  log: Logger,
  drawNumber: number,
  serviceRoleKey: string | undefined,
): Promise<boolean> {
  const notifyUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/sendNotifications`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(notifyUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ drawNumber }),
      });
      if (res.ok) return true;
      log.error(`sendNotifications returned ${res.status} (attempt ${attempt})`);
      if (attempt === 2) {
        // Both attempts failed: matches exist but nobody is being told. That is a
        // user-visible loss, so it goes to Sentry, not only to the log (#40).
        void telemetry.captureError(new Error(`sendNotifications returned ${res.status}`), {
          tags: { function: 'computeMatches', step: 'notify', draw: drawNumber, status: res.status },
        });
      }
    } catch (err) {
      log.error(`sendNotifications invoke failed (attempt ${attempt}):`, err);
      if (attempt === 2) {
        void telemetry.captureError(err, {
          tags: { function: 'computeMatches', step: 'notify', draw: drawNumber },
        });
      }
    }
  }
  return false;
}

/** Count the sets once, so the plan matches the work the batches will find. */
async function countSets(log: Logger): Promise<number | null> {
  const { count, error } = await supabaseAdmin
    .from('sets')
    .select('id', { count: 'exact', head: true });
  if (error) {
    log.error(`Failed to count sets: ${error.message}`);
    return null;
  }
  return count ?? 0;
}

interface BatchResult {
  processed: number;
  inserted: number;
  computeErrors: number;
  /** Set when the batch could not be completed; the job goes back for another attempt. */
  error?: string;
}

/** Compute and store one batch of sets. `batchIndex` is the queue's ordinal, not a row offset. */
async function runBatch(
  log: Logger,
  drawNumber: number,
  draw: DrawResult,
  batchIndex: number,
): Promise<BatchResult> {
  const { from, to } = batchRange(batchIndex);
  const { data: setRows, error: setsError } = await supabaseAdmin
    .from('sets')
    .select('id, numbers, strong_number, set_size')
    .order('id', { ascending: true })
    .range(from, to);

  if (setsError) {
    return { processed: 0, inserted: 0, computeErrors: 0, error: `Failed to fetch sets: ${setsError.message}` };
  }

  const sets = (setRows ?? []).map(mapSetRow);
  if (sets.length === 0) return { processed: 0, inserted: 0, computeErrors: 0 };

  const matchRows: Record<string, unknown>[] = [];
  let computeErrors = 0;

  for (const set of sets) {
    const result = computeMatch(set, draw);
    if (!result.ok) {
      computeErrors++;
      log.warn(`Compute failed for set ${set.id}: ${result.error.message}`);
      continue;
    }

    const match = result.data;
    matchRows.push({
      set_id: set.id,
      draw_number: drawNumber,
      matched_numbers: match.matchedNumbers,
      strong_matched: match.strongMatched,
      best_match_count: match.bestMatchCount,
      best_combination: match.bestCombination,
      percentile: percentileValue(match.bestMatchCount, match.strongMatched),
      revealed: false,
    });
  }

  if (matchRows.length === 0) return { processed: sets.length, inserted: 0, computeErrors };

  // Batch insert (idempotent): a resumed batch can overlap a batch that already landed.
  const { data: insertedData, error: insertError } = await supabaseAdmin
    .from('matches')
    .upsert(matchRows, { onConflict: 'set_id,draw_number', ignoreDuplicates: true })
    .select('id');

  if (insertError) {
    return {
      processed: sets.length,
      inserted: 0,
      computeErrors,
      error: `Batch insert failed: ${insertError.message}`,
    };
  }

  return {
    processed: sets.length,
    inserted: Array.isArray(insertedData) ? insertedData.length : 0,
    computeErrors,
  };
}

const telemetry = functionTelemetry('computeMatches', (key) => Deno.env.get(key));

Deno.serve(async (req) => {
  // One logger per request, stamped once the draw is validated: isolates are reused
  // and requests interleave, so a shared one would attribute lines to the wrong run.
  let log = createLogger('computeMatches');
  const startedAt = Date.now();
  try {
    // Auth: the service role key (fetchDrawResults invokes with it), CRON_SECRET,
    // or the scheduler secret in Vault. The Vault path is not optional: the
    // match-job resume (migrations 029 and 038) posts with that secret, and
    // this function used to accept only the first two, so every resume 401'd
    // and an open plan stayed open - the same shape as the sendNotifications
    // retry in #224, in the one pipeline function #330 did not move (#231).
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const authorized = await isAuthorizedFor(log, req.headers.get('Authorization'), [
      { name: 'service-role', value: serviceRoleKey },
      { name: 'cron', value: Deno.env.get('CRON_SECRET') },
    ]);
    if (!authorized) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    const body = await readJsonObject(req);
    if (!body) {
      return jsonResponse({ error: true, reason: 'Invalid JSON body' }, 400);
    }
    // `offset` is gone: a batch is identified by the queue, not by a caller's page number.
    // An old caller still sending it is accepted and ignored, so a redeploy mid-catch-up
    // does not start failing requests.
    const { drawNumber, notify = true } = body;

    if (!isPositiveInt(drawNumber)) {
      return jsonResponse({ error: true, reason: 'Missing or invalid drawNumber' }, 400);
    }
    log = log.withDraw(drawNumber);
    if (body.offset !== undefined && !isNonNegativeInt(body.offset)) {
      return jsonResponse({ error: true, reason: 'Invalid offset' }, 400);
    }
    // `notify: "false"` and `notify: 0` used to notify: this endpoint validates
    // every other field strictly, so it validates this one too (#45, #108).
    if (notify !== undefined && typeof notify !== 'boolean') {
      return jsonResponse({ error: true, reason: 'Invalid notify' }, 400);
    }

    // A catch-up passes notify:false for the older draws it backfilled (#108).
    const shouldNotify = notify !== false;

    // Fetch draw
    const { data: drawRow, error: drawError } = await supabaseAdmin
      .from('draws')
      .select('*')
      .eq('draw_number', drawNumber)
      .single();

    if (drawError || !drawRow) {
      const reason = `Draw ${drawNumber} not found: ${drawError?.message ?? 'no data'}`;
      log.error(reason);
      return jsonResponse({ error: true, reason: 'Database error' });
    }

    const draw = mapDrawRow(drawRow);

    // Plan the draw's batches. Idempotent: a replay, a resume or a redeploy adds nothing,
    // and the first plan's notify flag is the one that sticks.
    const setCount = await countSets(log);
    if (setCount === null) {
      return jsonResponse({ error: true, reason: 'Database error' });
    }
    const batches = planBatchCount(setCount);
    const { error: enqueueError } = await supabaseAdmin.rpc('lotto_enqueue_match_jobs', {
      p_draw_number: drawNumber,
      p_batches: batches,
      p_notify: shouldNotify,
    });
    if (enqueueError) {
      log.error(`Failed to plan match jobs: ${enqueueError.message}`);
      return jsonResponse({ error: true, reason: 'Database error' });
    }

    let claimed = 0;
    let processed = 0;
    let inserted = 0;
    let computeErrors = 0;

    // Work until the budget is spent or the draw has nothing claimable left. Whatever is
    // left is the resume's job, so a slow or killed invocation loses nothing.
    while (Date.now() - startedAt < TIME_BUDGET_MS) {
      const { data: claimedRows, error: claimError } = await supabaseAdmin.rpc(
        'lotto_claim_next_match_job',
        { p_draw_number: drawNumber },
      );
      if (claimError) {
        log.error(`Failed to claim a match job: ${claimError.message}`);
        break;
      }
      const job = Array.isArray(claimedRows) ? claimedRows[0] : claimedRows;
      if (!job) break;

      claimed++;
      const batch = await runBatch(log, drawNumber, draw, job.batch_index as number);

      const { error: finishError } = await supabaseAdmin.rpc('lotto_finish_match_job', {
        p_draw_number: drawNumber,
        p_batch_index: job.batch_index as number,
        p_error: batch.error ?? null,
      });
      if (finishError) {
        // The batch is done but the queue does not know: leave the claim to time out and be
        // retried, rather than reporting success for a draw that still shows as open.
        log.error(`Failed to report batch ${job.batch_index}: ${finishError.message}`);
        break;
      }

      processed += batch.processed;
      inserted += batch.inserted;
      computeErrors += batch.computeErrors;
      log.info(
        `batch=${job.batch_index} attempt=${job.attempts} processed=${batch.processed} ` +
        `inserted=${batch.inserted} errors=${batch.computeErrors}${batch.error ? ` error=${batch.error}` : ''}`,
      );

      // A database error will repeat on the next batch too: stop and let the resume retry
      // this one, instead of burning every attempt of every batch on the same failure.
      if (batch.error) break;
    }

    const { data: progressRows, error: progressError } = await supabaseAdmin.rpc(
      'lotto_match_job_progress',
      { p_draw_number: drawNumber },
    );
    if (progressError || !progressRows?.[0]) {
      log.error(`Failed to read match job progress: ${progressError?.message ?? 'no row'}`);
      return jsonResponse({ error: true, reason: 'Database error' });
    }
    const progress = {
      total: progressRows[0].total as number,
      done: progressRows[0].done as number,
      open: progressRows[0].open as number,
      failed: progressRows[0].failed as number,
      notify: progressRows[0].notify as boolean,
    };
    let outcome = matchJobOutcome(progress);

    // The plan is a snapshot of the set count at planning time. Sets saved while the draw
    // was being computed fall outside every batch, so a draw that looks finished can still
    // be missing rows. Before announcing it, recount and append whatever the growth needs;
    // those batches are computed by this loop's next run or by the resume (#54 review).
    if (outcome === 'notify') {
      const latestSetCount = await countSets(log);
      const neededBatches = latestSetCount === null ? progress.total : planBatchCount(latestSetCount);
      if (neededBatches > progress.total) {
        const { error: replanError } = await supabaseAdmin.rpc('lotto_enqueue_match_jobs', {
          p_draw_number: drawNumber,
          p_batches: neededBatches,
          p_notify: progress.notify,
        });
        if (replanError) {
          log.error(`Failed to extend the match plan: ${replanError.message}`);
          outcome = 'wait';
        } else {
          log.info(`set count grew: plan extended from ${progress.total} to ${neededBatches} batches`);
          progress.total = neededBatches;
          progress.open = neededBatches - progress.done;
          outcome = 'wait';
        }
      }
    }

    log.info(
      `plan=${progress.total} done=${progress.done} open=${progress.open} ` +
      `failed=${progress.failed} claimed=${claimed} processed=${processed} ` +
      `inserted=${inserted} computeErrors=${computeErrors} outcome=${outcome}`,
    );

    let notified = false;
    if (outcome === 'notify') {
      notified = await notifyDrawResults(log, drawNumber, serviceRoleKey);
    } else if (outcome === 'give-up') {
      // The match table is missing sets for this draw. Announcing it would show wrong
      // reveal results, so the push is withheld and a human is told instead.
      void telemetry.captureError(
        new Error(`Match computation failed for draw ${drawNumber} after ${progress.failed} batch(es)`),
        { tags: { function: 'computeMatches', step: 'match-jobs', draw: drawNumber } },
      );
    }

    return jsonResponse({
      claimed,
      processed,
      inserted,
      computeErrors,
      batches: progress.total,
      done: progress.done,
      open: progress.open,
      failed: progress.failed,
      outcome,
      notified,
    });
  } catch (error) {
    log.error('Unexpected error:', error);
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
