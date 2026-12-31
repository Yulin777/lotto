import { computeMatch, type SetInput } from '../../../lib/matchEngine.ts';
import { bearerMatches } from '../_shared/timingSafeEqual.ts';
import type { DrawResult } from '../../../lib/types.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { isNonNegativeInt, isPositiveInt, readJsonObject } from '../_shared/validateInput.ts';

const BATCH_SIZE = 100;

const PERCENTILES: Record<string, number> = {
  '0': 0, '1': 43, '2': 82, '3': 97, '4': 99.8, '5': 99.99, '6': 99.9999,
  '0s': 14, '1s': 50, '2s': 86, '3s': 98, '4s': 99.9, '5s': 99.999, '6s': 100,
};

function getPercentile(matchCount: number, strongMatched: boolean): number {
  return PERCENTILES[`${matchCount}${strongMatched ? 's' : ''}`] ?? 0;
}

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
async function notifyDrawResults(drawNumber: number, serviceRoleKey: string | undefined): Promise<void> {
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
      if (res.ok) return;
      console.error(`[computeMatches] sendNotifications returned ${res.status} (attempt ${attempt})`);
    } catch (err) {
      console.error(`[computeMatches] sendNotifications invoke failed (attempt ${attempt}):`, err);
    }
  }
}

Deno.serve(async (req) => {
  try {
    // Auth: service role or CRON_SECRET
    const authHeader = req.headers.get('Authorization');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const cronSecret = Deno.env.get('CRON_SECRET');
    const isServiceRole = await bearerMatches(authHeader, serviceRoleKey);
    const isCron = await bearerMatches(authHeader, cronSecret);
    if (!isServiceRole && !isCron) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    const body = await readJsonObject(req);
    if (!body) {
      return jsonResponse({ error: true, reason: 'Invalid JSON body' }, 400);
    }
    const { drawNumber, offset = 0, notify = true } = body;

    if (!isPositiveInt(drawNumber)) {
      return jsonResponse({ error: true, reason: 'Missing or invalid drawNumber' }, 400);
    }
    if (!isNonNegativeInt(offset)) {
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
      console.error('[computeMatches]', reason);
      return jsonResponse({ error: true, reason: 'Database error' });
    }

    const draw = mapDrawRow(drawRow);

    // Fetch batch of sets
    const { data: setRows, error: setsError } = await supabaseAdmin
      .from('sets')
      .select('id, numbers, strong_number, set_size')
      .order('id', { ascending: true })
      .range(offset, offset + BATCH_SIZE - 1);

    if (setsError) {
      const reason = `Failed to fetch sets: ${setsError.message}`;
      console.error('[computeMatches]', reason);
      return jsonResponse({ error: true, reason: 'Database error' });
    }

    const sets = (setRows ?? []).map(mapSetRow);

    if (sets.length === 0) {
      console.log(`[computeMatches] No sets at offset ${offset}, done`);
      // Same gate as the final batch: a backfilled older draw stays silent (#108).
      if (offset > 0 && shouldNotify) {
        notifyDrawResults(drawNumber, serviceRoleKey);
      }
      return jsonResponse({ processed: 0, inserted: 0, skipped: 0, hasMore: false });
    }

    // Compute matches
    const matchRows: Record<string, unknown>[] = [];
    let computeErrors = 0;

    for (const set of sets) {
      const result = computeMatch(set, draw);
      if (!result.ok) {
        computeErrors++;
        console.warn(`[computeMatches] Compute failed for set ${set.id}: ${result.error.message}`);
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
        percentile: getPercentile(match.bestMatchCount, match.strongMatched),
        revealed: false,
      });
    }

    // Batch insert (idempotent)
    let inserted = 0;
    let skipped = 0;

    if (matchRows.length > 0) {
      const { data: insertedData, error: insertError } = await supabaseAdmin
        .from('matches')
        .upsert(matchRows, { onConflict: 'set_id,draw_number', ignoreDuplicates: true })
        .select('id');

      if (insertError) {
        const reason = `Batch insert failed: ${insertError.message}`;
        console.error('[computeMatches]', reason);
        return jsonResponse({ error: true, reason: 'Database error' });
      }

      inserted = Array.isArray(insertedData) ? insertedData.length : 0;
      skipped = matchRows.length - inserted;
    }

    const hasMore = sets.length === BATCH_SIZE;

    console.log(
      `[computeMatches] draw=${drawNumber} offset=${offset} processed=${sets.length} ` +
      `inserted=${inserted} skipped=${skipped} errors=${computeErrors} hasMore=${hasMore}`
    );

    // Self-invoke for next batch if needed
    if (hasMore) {
      const functionUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/computeMatches`;
      fetch(functionUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ drawNumber, offset: offset + BATCH_SIZE, notify: shouldNotify }),
      }).catch((err) =>
        console.error('[computeMatches] Self-invoke failed:', err)
      );
    }

    // Invoke sendNotifications when all batches are done
    if (!hasMore && shouldNotify) {
      notifyDrawResults(drawNumber, serviceRoleKey);
    }

    return jsonResponse({
      processed: sets.length,
      inserted,
      skipped,
      computeErrors,
      hasMore,
      notifyRequested: !hasMore && shouldNotify,
    });
  } catch (error) {
    console.error('[computeMatches] Unexpected error:', error);
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
