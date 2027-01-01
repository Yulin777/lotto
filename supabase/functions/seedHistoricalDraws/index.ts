import { parseLottoResults } from '../../../lib/paisParser.ts';
import { bearerMatches } from '../_shared/timingSafeEqual.ts';
import type { DrawResult } from '../../../lib/types.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { createLogger, type Logger } from '../_shared/log.ts';

const PAIS_BASE_URL =
  'https://www.pais.co.il/lotto/showMoreResults.aspx';
const BATCH_SIZE = 100;
const MIN_DRAW_NUMBER = 2254; // Post-Strong Number change (1-7 range)
const BATCH_DELAY_MS = 1500;
const MAX_CONSECUTIVE_ERRORS = 3;
const MAX_BATCHES = 50; // Safety cap (~5000 draws)

Deno.serve(async (req) => {
  // Declared outside the try so the catch can log with it (#99). withDraw returns a new logger
  // with the draw replaced, so each batch reassigns this one instead of nesting stamps.
  let log: Logger = createLogger('seedHistoricalDraws');
  try {
    // Auth check
    const authHeader = req.headers.get('Authorization');
    const cronSecret = Deno.env.get('CRON_SECRET');
    if (!(await bearerMatches(authHeader, cronSecret))) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    let fromIndex = 0;
    let totalFetched = 0;
    let totalInserted = 0;
    let totalSkipped = 0;
    let totalFetchErrors = 0;
    let totalParseErrors = 0;
    let totalDbErrors = 0;
    let batchNum = 0;
    let consecutiveErrors = 0;

    while (batchNum < MAX_BATCHES) {
      batchNum++;
      const url = `${PAIS_BASE_URL}?fromIndex=${fromIndex}&amount=${BATCH_SIZE}`;

      // Fetch batch with timeout
      let response: Response;
      try {
        response = await fetch(url, {
          headers: { 'User-Agent': 'LottoApp/1.0' },
          signal: AbortSignal.timeout(10_000),
        });
      } catch (fetchErr) {
        log.error(`Batch ${batchNum}: fetch failed:`, fetchErr);
        totalFetchErrors++;
        consecutiveErrors++;
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          log.error(`${MAX_CONSECUTIVE_ERRORS} consecutive errors, stopping`);
          break;
        }
        fromIndex += BATCH_SIZE;
        await delay(BATCH_DELAY_MS);
        continue;
      }

      if (!response.ok) {
        await response.body?.cancel();
        log.error(`Batch ${batchNum}: Pais returned HTTP ${response.status}`);
        totalFetchErrors++;
        consecutiveErrors++;
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          log.error(`${MAX_CONSECUTIVE_ERRORS} consecutive errors, stopping`);
          break;
        }
        fromIndex += BATCH_SIZE;
        await delay(BATCH_DELAY_MS);
        continue;
      }

      // Reset consecutive error counter on successful fetch
      consecutiveErrors = 0;

      const html = await response.text();
      const result = parseLottoResults(html);

      if (!result.ok) {
        log.error(`Batch ${batchNum}: parse failed: ${result.error.reason}`);
        totalParseErrors++;
        // Complete parse failure likely means we've gone past all draws
        break;
      }

      const draws = result.data;
      if (draws.length === 0) {
        log.info(`Batch ${batchNum}: 0 draws returned, stopping`);
        break;
      }

      // Use raw parsed count for batch termination (before filtering)
      const rawParsedCount = draws.length;
      totalFetched += rawParsedCount;
      log = log.withDraw(Math.min(...draws.map((d) => d.drawNumber)));

      // Filter to draws >= 2254 (post-Strong Number change)
      const eligible = draws.filter((d) => d.drawNumber >= MIN_DRAW_NUMBER);

      if (eligible.length > 0) {
        // Backfill rows carry their provenance too (#50): a draw seeded from the archive is
        // distinguishable from one a live feed supplied, months later.
        const rows = eligible.map((d) => ({
          ...toSnakeCase(d),
          source: 'seed',
          fetched_at: new Date().toISOString(),
        }));

        const { data, error } = await supabaseAdmin
          .from('draws')
          .upsert(rows, { onConflict: 'draw_number', ignoreDuplicates: true })
          .select('draw_number');

        if (error) {
          log.error(`Batch ${batchNum}: DB error: ${error.message}`);
          totalDbErrors++;
        } else {
          const inserted = Array.isArray(data) ? data.length : 0;
          const skipped = eligible.length - inserted;
          totalInserted += inserted;
          totalSkipped += skipped;
        }
      }

      log.info(
        `Batch ${batchNum}: parsed ${rawParsedCount}, eligible ${eligible.length} (>= ${MIN_DRAW_NUMBER}), total fetched ${totalFetched}`
      );

      // Stop if fewer than BATCH_SIZE draws returned (last batch)
      // Use rawParsedCount (before filtering) to avoid premature termination
      if (rawParsedCount < BATCH_SIZE) {
        log.info(`Last batch (${rawParsedCount} < ${BATCH_SIZE}), stopping`);
        break;
      }

      fromIndex += BATCH_SIZE;
      await delay(BATCH_DELAY_MS);
    }

    const summary = {
      totalFetched,
      totalInserted,
      totalSkipped,
      totalFetchErrors,
      totalParseErrors,
      totalDbErrors,
      batches: batchNum,
    };
    log.info('Complete:', summary);
    return jsonResponse(summary);
  } catch (error) {
    log.error('Unexpected error:', error);
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

function toSnakeCase(draw: DrawResult) {
  return {
    draw_number: draw.drawNumber,
    date: draw.date,
    time: draw.time,
    numbers: draw.numbers,
    strong_number: draw.strongNumber,
    total_prizes: draw.totalPrizes,
  };
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
