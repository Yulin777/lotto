import { parseLottoResults, parseArchiveJsonLd, parseNextJackpot } from '../../../lib/paisParser.ts';
import type { DrawResult } from '../../../lib/types.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { runPrecomputeAnalytics } from '../_shared/runPrecomputeAnalytics.ts';

// Primary source: the Pais results fragment the parser was built for.
const PAIS_RESULTS_URL =
  'https://www.pais.co.il/lotto/showMoreResults.aspx?fromIndex=0&amount=10';
// Fallback source: the archive page embeds the latest ~10 draws as schema.org JSON-LD.
// (showMoreResults.aspx has been returning a Pais server-error page.)
const PAIS_ARCHIVE_URL = 'https://www.pais.co.il/lotto/archive.aspx';
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

// How far back to look for draws missing from the table (catch-up after outages).
const LOOKBACK = 10;

Deno.serve(async (req) => {
  try {
    if (!(await isAuthorized(req.headers.get('Authorization')))) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    // No results-window gate: the job runs on a schedule and simply inserts any
    // Pais draw that is not yet stored, so a draw published late (or a missed
    // run) is picked up on the next run instead of being skipped forever.

    // Optional relay mode: a fetcher that can reach Pais (Pais drops connections
    // from Supabase's network) posts the archive/results HTML as { html }.
    const body = await req.json().catch(() => null) as { html?: unknown; lottoHtml?: unknown } | null;
    const relayHtml = body && typeof body.html === 'string' ? body.html : null;
    // The relay also posts the Pais Lotto page ({ lottoHtml }), which announces
    // the upcoming draw's jackpot. Stored independently of the results sync.
    const lottoHtml = body && typeof body.lottoHtml === 'string' ? body.lottoHtml : null;
    const jackpot = lottoHtml ? await storeNextJackpot(lottoHtml) : undefined;

    const fetched = relayHtml ? parseRelayHtml(relayHtml) : await fetchLatestDraws();
    if (!fetched.ok) {
      console.error('[fetchDrawResults]', fetched.reason);
      return jsonResponse({ error: true, reason: fetched.reason });
    }
    const draws = fetched.draws.slice(0, LOOKBACK);

    // Which of these draws are already stored?
    const numbers = draws.map((d) => d.drawNumber);
    const { data: existingRows, error: existingError } = await supabaseAdmin
      .from('draws')
      .select('draw_number')
      .in('draw_number', numbers);
    if (existingError) {
      const reason = `DB read failed: ${existingError.message}`;
      console.error('[fetchDrawResults]', reason);
      return jsonResponse({ error: true, reason });
    }
    const existing = new Set((existingRows ?? []).map((r: { draw_number: number }) => r.draw_number));

    // Insert missing draws oldest first.
    const missing = draws
      .filter((d) => !existing.has(d.drawNumber))
      .sort((a, b) => a.drawNumber - b.drawNumber);

    const insertedDraws: number[] = [];
    for (const draw of missing) {
      const { data, error } = await supabaseAdmin
        .from('draws')
        .upsert(toSnakeCase(draw), { onConflict: 'draw_number', ignoreDuplicates: true })
        .select('draw_number');
      if (error) {
        const reason = `DB insert failed for draw ${draw.drawNumber}: ${error.message}`;
        console.error('[fetchDrawResults]', reason);
        return jsonResponse({ error: true, reason, insertedDraws });
      }
      if (Array.isArray(data) && data.length > 0) {
        insertedDraws.push(draw.drawNumber);
        console.log(`[fetchDrawResults] Inserted draw ${draw.drawNumber}`);
      }
    }

    const latest = draws[0].drawNumber;
    if (insertedDraws.length === 0) {
      console.log(`[fetchDrawResults] Up to date (latest Pais draw ${latest})`);
      return jsonResponse({ inserted: false, drawNumber: latest, insertedDraws, source: fetched.source, reason: 'already exists', jackpot });
    }

    // Chain computeMatches for each new draw (it chains sendNotifications).
    for (const drawNumber of insertedDraws) {
      supabaseAdmin.functions.invoke('computeMatches', {
        body: { drawNumber },
      }).catch((err: unknown) =>
        console.error('[fetchDrawResults] computeMatches invoke failed:', err)
      );
    }
    let analyticsRecomputed = false;
    try {
      await runPrecomputeAnalytics(supabaseAdmin);
      analyticsRecomputed = true;
    } catch (err: unknown) {
      console.error('[fetchDrawResults] precomputeAnalytics failed:', err);
    }

    return jsonResponse({
      inserted: true,
      drawNumber: insertedDraws[insertedDraws.length - 1],
      insertedDraws,
      source: fetched.source,
      jackpot,
      analyticsRecomputed,
    });
  } catch (error) {
    console.error('[fetchDrawResults] Unexpected error:', error);
    return jsonResponse(
      { error: true, reason: String(error) },
      500
    );
  }
});

/**
 * Parse the upcoming jackpot from the Pais Lotto page and upsert it into the
 * single-row next_draw table. Never throws: a jackpot problem must not break
 * the results sync.
 */
async function storeNextJackpot(html: string): Promise<Record<string, unknown>> {
  try {
    const parsed = parseNextJackpot(html);
    if (!parsed.ok) {
      console.error('[fetchDrawResults] jackpot parse failed:', parsed.error.reason);
      return { stored: false, reason: parsed.error.reason };
    }
    const next = parsed.data;

    // Ignore an older announcement (e.g. a cached page) than the one stored.
    const { data: current, error: readError } = await supabaseAdmin
      .from('next_draw')
      .select('draw_number')
      .eq('id', 1)
      .maybeSingle();
    if (readError) return { stored: false, reason: `next_draw read failed: ${readError.message}` };
    if (current && current.draw_number > next.drawNumber) {
      return { stored: false, drawNumber: next.drawNumber, reason: `older than stored draw ${current.draw_number}` };
    }

    const { error } = await supabaseAdmin.from('next_draw').upsert({
      id: 1,
      draw_number: next.drawNumber,
      jackpot: next.jackpot,
      double_jackpot: next.doubleJackpot,
      sales_close: next.salesClose,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' });
    if (error) return { stored: false, reason: `next_draw upsert failed: ${error.message}` };
    return { stored: true, drawNumber: next.drawNumber, jackpot: next.jackpot, doubleJackpot: next.doubleJackpot };
  } catch (e) {
    return { stored: false, reason: String(e) };
  }
}

/**
 * Auth: cron secret, or the scheduler secret stored in Supabase Vault
 * (used by the pg_cron job, which cannot read Edge Function secrets).
 */
async function isAuthorized(authHeader: string | null): Promise<boolean> {
  if (!authHeader) return false;
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true;

  const { data, error } = await supabaseAdmin.rpc('lotto_check_fetch_secret', {
    candidate: authHeader.replace(/^Bearer\s+/i, ''),
  });
  if (error) {
    console.error('[fetchDrawResults] secret check failed:', error.message);
    return false;
  }
  return data === true;
}

function parseRelayHtml(html: string): { ok: true; draws: DrawResult[]; source: string } | { ok: false; reason: string } {
  const archive = parseArchiveJsonLd(html);
  if (archive.ok && archive.data.length > 0) return { ok: true, draws: archive.data, source: 'relay-archive' };
  const results = parseLottoResults(html);
  if (results.ok && results.data.length > 0) {
    return { ok: true, draws: [...results.data].sort((a, b) => b.drawNumber - a.drawNumber), source: 'relay-results' };
  }
  return { ok: false, reason: `relay html parse failed: ${archive.ok ? 'no draws' : archive.error.reason}` };
}

async function fetchPage(url: string): Promise<{ ok: true; html: string } | { ok: false; reason: string }> {
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'he-IL,he' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      return { ok: false, reason: `${url} returned HTTP ${response.status}` };
    }
    return { ok: true, html: await response.text() };
  } catch (e) {
    return { ok: false, reason: `${url} fetch failed: ${String(e)}` };
  }
}

async function fetchLatestDraws(): Promise<
  | { ok: true; draws: DrawResult[]; source: string }
  | { ok: false; reason: string }
> {
  const reasons: string[] = [];

  const primary = await fetchPage(PAIS_RESULTS_URL);
  if (primary.ok) {
    const parsed = parseLottoResults(primary.html);
    if (parsed.ok && parsed.data.length > 0) {
      return { ok: true, draws: [...parsed.data].sort((a, b) => b.drawNumber - a.drawNumber), source: 'showMoreResults' };
    }
    reasons.push(`showMoreResults parse failed: ${parsed.ok ? 'no draws' : parsed.error.reason}`);
  } else {
    reasons.push(primary.reason);
  }

  const fallback = await fetchPage(PAIS_ARCHIVE_URL);
  if (fallback.ok) {
    const parsed = parseArchiveJsonLd(fallback.html);
    if (parsed.ok && parsed.data.length > 0) {
      return { ok: true, draws: parsed.data, source: 'archive' };
    }
    reasons.push(`archive parse failed: ${parsed.ok ? 'no draws' : parsed.error.reason}`);
  } else {
    reasons.push(fallback.reason);
  }

  return { ok: false, reason: reasons.join(' | ') };
}

function toSnakeCase(draw: DrawResult) {
  return {
    draw_number: draw.drawNumber,
    date: draw.date,
    time: draw.time || null,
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
