import { isResultsWindow } from '../../../lib/drawSchedule.ts';
import { parseLottoResults } from '../../../lib/paisParser.ts';
import type { DrawResult } from '../../../lib/types.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';

const PAIS_URL =
  'https://www.pais.co.il/lotto/showMoreResults.aspx?fromIndex=0&amount=1';

Deno.serve(async (req) => {
  try {
    // Auth check — only allow cron or authorized callers
    const authHeader = req.headers.get('Authorization');
    const cronSecret = Deno.env.get('CRON_SECRET');
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    // Early exit if not in results window (22:00-23:30 Israel time on Tue/Sat)
    if (!isResultsWindow()) {
      console.log('[fetchDrawResults] Not in results window, skipping');
      return jsonResponse({ skipped: true, reason: 'not in results window' });
    }

    // Fetch latest draw from Pais (10s timeout)
    const response = await fetch(PAIS_URL, {
      headers: { 'User-Agent': 'LottoApp/1.0' },
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      await response.body?.cancel();
      const reason = `Pais returned HTTP ${response.status}`;
      console.error('[fetchDrawResults]', reason);
      return jsonResponse({ error: true, reason });
    }

    const html = await response.text();

    // Parse HTML into DrawResult[]
    const result = parseLottoResults(html);
    if (!result.ok) {
      const reason = `Parse failed: ${result.error.reason}`;
      console.error('[fetchDrawResults]', reason);
      return jsonResponse({ error: true, reason });
    }

    const draws = result.data;
    if (draws.length === 0) {
      console.warn('[fetchDrawResults] Parser returned 0 draws');
      return jsonResponse({ error: true, reason: 'No draws parsed' });
    }

    // Insert the latest draw (first element — Pais returns newest first)
    const draw = draws[0];
    const row = toSnakeCase(draw);

    const { data, error } = await supabaseAdmin
      .from('draws')
      .upsert(row, { onConflict: 'draw_number', ignoreDuplicates: true })
      .select('draw_number');

    if (error) {
      const reason = `DB insert failed: ${error.message}`;
      console.error('[fetchDrawResults]', reason);
      return jsonResponse({ error: true, reason });
    }

    const inserted = Array.isArray(data) && data.length > 0;
    if (inserted) {
      console.log(`[fetchDrawResults] Inserted draw ${draw.drawNumber}`);
    } else {
      console.log(`[fetchDrawResults] Draw ${draw.drawNumber} already exists`);
    }

    // Fire-and-forget: invoke computeMatches and precomputeAnalytics for new draw
    if (inserted) {
      supabaseAdmin.functions.invoke('computeMatches', {
        body: { drawNumber: draw.drawNumber },
      }).catch((err: unknown) =>
        console.error('[fetchDrawResults] computeMatches invoke failed:', err)
      );

      supabaseAdmin.functions.invoke('precomputeAnalytics', {
        body: {},
      }).catch((err: unknown) =>
        console.error('[fetchDrawResults] precomputeAnalytics invoke failed:', err)
      );
    }
    // Note: sendNotifications is chained by computeMatches once all set batches finish

    return jsonResponse({
      inserted,
      drawNumber: draw.drawNumber,
      ...(inserted ? {} : { reason: 'already exists' }),
    });
  } catch (error) {
    console.error('[fetchDrawResults] Unexpected error:', error);
    return jsonResponse(
      { error: true, reason: String(error) },
      500
    );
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
