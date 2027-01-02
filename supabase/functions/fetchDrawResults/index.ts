import { parseLottoResults, parseArchiveJsonLd, parseNextJackpot } from '../../../lib/paisParser.ts';
import { isAuthorized } from '../_shared/authorize.ts';
import { parseLottoYashir, type YashirDraw } from '../../../lib/lottoYashirParser.ts';
import type { DrawResult } from '../../../lib/types.ts';
import { shouldNotifyForDraw } from '../../../lib/notificationPolicy.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { readOptionalJsonObject } from '../_shared/validateInput.ts';
import { runPrecomputeAnalyticsWithRetry } from '../_shared/runPrecomputeAnalytics.ts';
import { createLogger, type Logger } from '../_shared/log.ts';
import { functionTelemetry } from '../_shared/telemetry.ts';
import { recordExistingDrawSighting } from '../_shared/drawSightings.ts';
import { feedIdentity, sha256Hex, type FeedId } from '../_shared/drawProvenance.ts';
import { LOTTO_MAX } from '../../../lib/analyticsTypes.ts';
import { planBatchCount } from '../_shared/matchJobQueue.ts';

// Every line carries the draw it belongs to, so one filter shows the whole
// fetch -> compute -> notify -> analytics chain for that draw (#99).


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

// Built once per isolate. Inert unless SENTRY_DSN is set, so local runs and CI are
// unaffected (#40).
const telemetry = functionTelemetry('fetchDrawResults', (key) => Deno.env.get(key));

Deno.serve(async (req) => {
  // One logger per request (#199): isolates are reused and requests interleave, so
  // the draw is stamped on this request's logger only.
  let log = createLogger('fetchDrawResults');
  try {
    if (!(await isAuthorized(log, req.headers.get('Authorization')))) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    // No results-window gate: the job runs on a schedule and simply inserts any
    // Pais draw that is not yet stored, so a draw published late (or a missed
    // run) is picked up on the next run instead of being skipped forever.

    // Optional relay mode: a fetcher that can reach Pais (Pais drops connections
    // from Supabase's network) posts the archive/results HTML as { html }.
    const parsedBody = await readOptionalJsonObject(req);
    if (parsedBody === 'too_large') {
      return jsonResponse({ error: true, reason: 'Request body too large' }, 413);
    }
    // A body that was sent but is not a JSON object, or whose html / lottoHtml
    // is present but not a string, is a bad relay post: answer 400 instead of
    // quietly running the scheduled sync.
    if (parsedBody === null) {
      return jsonResponse({ error: true, reason: 'Invalid JSON body' }, 400);
    }
    const body = parsedBody as { html?: unknown; lottoHtml?: unknown };
    const badField = (v: unknown) => v !== undefined && v !== null && typeof v !== 'string';
    if (badField(body.html) || badField(body.lottoHtml)) {
      return jsonResponse({ error: true, reason: 'html and lottoHtml must be strings' }, 400);
    }
    const relayHtml = body && typeof body.html === 'string' ? body.html : null;
    // The relay also posts the Pais Lotto page ({ lottoHtml }), which announces
    // the upcoming draw's jackpot. Stored independently of the results sync.
    const lottoHtml = body && typeof body.lottoHtml === 'string' ? body.lottoHtml : null;
    const jackpot = lottoHtml ? await storeNextJackpot(log, lottoHtml) : undefined;

    // Scheduled mode (pg_cron, no body): read the Lotto Yashir results page, which
    // Supabase can reach (unlike Pais). Skip without any outbound fetch when the
    // latest scheduled draw and the following jackpot are already stored.
    if (!relayHtml) {
      return await syncFromLottoYashir(log);
    }

    const fetched = parseRelayHtml(relayHtml);
    if (!fetched.ok) {
      log.error(fetched.reason);
      return jsonResponse({ error: true, reason: 'Relay HTML parse failed' });
    }
    // One hash for the page these draws were read from (#50), and the feed identity rather
    // than the parse path: 'relay-results' and 'relay-archive' are the same relay.
    const rawHash = await sha256Hex(relayHtml);
    const feed = feedIdentity(fetched.source);
    const draws = fetched.draws.slice(0, LOOKBACK);

    // Which of these draws are already stored?
    const numbers = draws.map((d) => d.drawNumber);
    const { data: existingRows, error: existingError } = await supabaseAdmin
      .from('draws')
      .select('draw_number, date, numbers, strong_number')
      .in('draw_number', numbers);
    if (existingError) {
      const reason = `DB read failed: ${existingError.message}`;
      log.error(reason);
      return jsonResponse({ error: true, reason: 'Database error' });
    }
    const storedByNumber = new Map(
      (existingRows ?? []).map((r: { draw_number: number; date: string; numbers: number[]; strong_number: number }) => [
        r.draw_number,
        r,
      ]),
    );
    const existing = new Set(storedByNumber.keys());

    // Insert missing draws oldest first.
    const missing = draws
      .filter((d) => !existing.has(d.drawNumber))
      .sort((a, b) => a.drawNumber - b.drawNumber);

    const insertedDraws: number[] = [];
    for (const draw of missing) {
      // One draw's chain is fetch -> compute -> notify -> analytics; the id goes
      // on every line from here (#99).
      log = log.withDraw(draw.drawNumber);
      const { data, error } = await supabaseAdmin
        .from('draws')
        // Provenance travels with the row: which feed, when it was read, and a hash of the
        // payload, so a bad row can be traced back instead of being permanent and anonymous (#50).
        .upsert(
          { ...toSnakeCase(draw), source: feed, fetched_at: new Date().toISOString(), raw_hash: rawHash },
          { onConflict: 'draw_number', ignoreDuplicates: true },
        )
        .select('draw_number');
      if (error) {
        const reason = `DB insert failed for draw ${draw.drawNumber}: ${error.message}`;
        log.error(reason);
        return jsonResponse({ error: true, reason: 'Database error', insertedDraws });
      }
      if (Array.isArray(data) && data.length > 0) {
        insertedDraws.push(draw.drawNumber);
        log.info(`Inserted draw ${draw.drawNumber}`);
      }
    }

    // A draw that is already stored is still worth recording: this is the second feed's
    // chance to agree with it, or to disagree loudly (#50). Before this, a draw the relay
    // had written was never looked at again by anyone.
    const provenance: Record<string, string> = {};
    const correctedDraws: number[] = [];
    for (const draw of draws) {
      const stored = storedByNumber.get(draw.drawNumber);
      if (!stored) continue;
      const decision = await recordExistingDrawSighting(
        log,
        {
          drawNumber: draw.drawNumber,
          date: draw.date,
          numbers: draw.numbers,
          strongNumber: draw.strongNumber,
          source: feed,
          rawHash,
        },
        {
          drawNumber: stored.draw_number,
          date: stored.date,
          numbers: stored.numbers,
          strongNumber: stored.strong_number,
        },
      );
      if (decision) provenance[String(draw.drawNumber)] = decision.kind;
      if (decision?.kind === 'correct') correctedDraws.push(draw.drawNumber);
    }

    // A corrected draw needs its matches computed again from scratch - the correction
    // deleted them - and it is announced again, because the numbers users were told were
    // wrong (#50 review). Newly inserted draws follow the usual catch-up rule (#108).
    const correctionPlanFailures = await dispatchMatchJobs(log, correctedDraws, () => true, 'correction');

    if (Object.keys(provenance).length > 0) {
      log.info(`Provenance for ${Object.keys(provenance).length} stored draw(s): ${JSON.stringify(provenance)}`);
    }

    const latest = draws[0].drawNumber;
    if (insertedDraws.length === 0) {
      log.info(`Up to date (latest Pais draw ${latest})`);
      return jsonResponse({ inserted: false, drawNumber: latest, insertedDraws, correctedDraws, provenance, source: fetched.source, reason: 'already exists', jackpot, ...(correctionPlanFailures.length > 0 ? { planFailedDraws: correctionPlanFailures } : {}) }, correctionPlanFailures.length > 0 ? 500 : 200);
    }

    // Chain computeMatches for each new draw (it chains sendNotifications).
    // A catch-up can insert several draws at once: only the newest one pushes,
    // the older ones are computed silently (#108).
    const planFailures = await dispatchMatchJobs(
      log,
      insertedDraws,
      (drawNumber) => shouldNotifyForDraw(insertedDraws, drawNumber),
    );
    return await respondWithAnalytics(log, {
      inserted: true,
      drawNumber: insertedDraws[insertedDraws.length - 1],
      insertedDraws,
      source: fetched.source,
      jackpot,
      ...(correctionPlanFailures.length + planFailures.length > 0
        ? { planFailedDraws: [...correctionPlanFailures, ...planFailures] }
        : {}),
    });
  } catch (error) {
    log.error('Unexpected error:', error);
    return jsonResponse(
      { error: true, reason: 'Unexpected error' },
      500
    );
  }
});


const FIRST_EXTRA_DRAW = 3891; // first draw published with EXTRA digits
const YASHIR_URL = 'https://www.lottoyashir.co.il/lotto/results';
const IL_TZ = 'Asia/Jerusalem';

/** Israel-local calendar date (YYYY-MM-DD), weekday (0=Sun) and minutes since midnight. */
function israelNow(now: Date): { date: string; weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    weekday,
    minutes: parseInt(get('hour'), 10) * 60 + parseInt(get('minute'), 10),
  };
}

/**
 * Date (Israel) of the latest draw whose sales have closed (Tue/Sat 22:45).
 * Draws are on Tuesday (2) and Saturday (6).
 */
function latestClosedDrawDate(now: Date): string {
  const il = israelNow(now);
  const base = new Date(`${il.date}T12:00:00Z`);
  for (let back = 0; back < 8; back++) {
    const d = new Date(base.getTime() - back * 86_400_000);
    const wd = d.getUTCDay();
    if (wd !== 2 && wd !== 6) continue;
    if (back === 0 && il.minutes < 22 * 60 + 45) continue;
    return d.toISOString().slice(0, 10);
  }
  throw new Error('no draw day found');
}

/**
 * The Lotto Yashir sync (#318): named steps, in the order they run.
 *
 * This was one 202-line function with the fetch, the parse, the correction pass and the
 * persist interleaved. Each step below is a slice of that function, moved without
 * changing what it does or when: the orchestration reads top to bottom and every early
 * return is where it was.
 */
async function syncFromLottoYashir(baseLog: Logger): Promise<Response> {
  // The scheduled path starts the chain, so it stamps the draw it is working on
  // just like the relay path does (#199 review).
  let log = baseLog;
  const [{ data: latestRow, error: latestError }, { data: nextRow, error: nextError }] = await readStoredDrawState();
  if (latestRow) log = baseLog.withDraw(latestRow.draw_number);
  if (latestError || nextError) {
    const reason = `DB read failed: ${(latestError ?? nextError)?.message}`;
    log.error(reason);
    return jsonResponse({ error: true, reason: 'Database error' }, 500);
  }

  const closedDate = latestClosedDrawDate(new Date());
  const skip = await upToDatePayload(log, latestRow, nextRow, closedDate);
  if (skip) return jsonResponse(skip);

  const page = await fetchYashirPage(log);
  if (!page.ok) return jsonResponse({ error: true, reason: 'Source fetch failed', source: 'lottoyashir' });

  const parsed = parseLottoYashir(page.html);
  if (!parsed.ok) {
    log.error(parsed.error.reason);
    return jsonResponse({ error: true, reason: 'Source parse failed', source: 'lottoyashir' });
  }

  const jackpot = await storeUpcomingJackpot(log, parsed.data.next, parsed.data.nextError);

  const draws = parsed.data.draws;
  const stored = await readStoredDraws(log, draws.map((d) => d.drawNumber));
  if (!stored.ok) {
    return jsonResponse({ error: true, reason: 'Database error', jackpot }, 500);
  }
  const yashirStored = stored.rows;
  const existing = new Set(yashirStored.keys());
  const latestStored: number | null = latestRow?.draw_number ?? null;
  const missing = missingDraws(draws, existing, latestStored, closedDate);
  const gap = gapReason(missing, latestStored);
  if (gap) {
    log.error(gap);
    return jsonResponse({ error: true, reason: 'Draw gap detected', jackpot, source: 'lottoyashir' });
  }

  const yashirHash = await sha256Hex(page.html);
  const yashirFeed = feedIdentity('lottoyashir');

  await fillStoredDrawDetails(draws, existing);
  const { provenance, correctedDraws } = await reconcileCorrections(
    log,
    draws,
    yashirStored,
    yashirFeed,
    yashirHash,
  );

  const persisted = await persistNewDraws(log, missing, yashirFeed, yashirHash);
  const insertedDraws = persisted.insertedDraws;
  if (!persisted.ok) {
    return jsonResponse({ error: true, reason: 'Database error', insertedDraws, jackpot }, 500);
  }

  // The old body reassigned `log` inside the insert loop, so everything after it ran stamped
  // with the last inserted draw (#318 review). persistNewDraws keeps its stamp to itself, so
  // the stamp is taken here instead: same lines, same draw on them.
  const dispatchLog = insertedDraws.length > 0 ? log.withDraw(insertedDraws[insertedDraws.length - 1]) : log;

  // A correction deleted this draw's matches and its notification claim, so it is computed
  // and announced again; a new draw follows the usual rule (#50 review, #108).
  const correctionPlanFailures = await dispatchMatchJobs(dispatchLog, correctedDraws, () => true, 'correction');

  if (Object.keys(provenance).length > 0) {
    dispatchLog.info(`Provenance for ${Object.keys(provenance).length} stored draw(s): ${JSON.stringify(provenance)}`);
  }

  if (insertedDraws.length === 0) {
    log.info(`No new draws on Lotto Yashir (latest stored ${latestStored})`);
    return jsonResponse({ inserted: false, drawNumber: latestStored, insertedDraws, correctedDraws, provenance, source: 'lottoyashir', jackpot, ...(correctionPlanFailures.length > 0 ? { planFailedDraws: correctionPlanFailures } : {}) }, correctionPlanFailures.length > 0 ? 500 : 200);
  }

  // A catch-up that inserts several draws announces only the newest (#108).
  // This path used to pass no notify flag at all, so computeMatches defaulted
  // every backfilled draw to a push of its own.
  const planFailures = await dispatchMatchJobs(
    dispatchLog,
    insertedDraws,
    (drawNumber) => shouldNotifyForDraw(insertedDraws, drawNumber),
  );
  return await respondWithAnalytics(log.withDraw(latestStored), {
    inserted: true,
    drawNumber: insertedDraws[insertedDraws.length - 1],
    insertedDraws,
    source: 'lottoyashir',
    jackpot,
    ...(correctionPlanFailures.length + planFailures.length > 0
      ? { planFailedDraws: [...correctionPlanFailures, ...planFailures] }
      : {}),
  });
}

/** The latest stored draw and the pending jackpot, read together. */
function readStoredDrawState() {
  return Promise.all([
    supabaseAdmin.from('draws').select('draw_number, date, extra_numbers').order('draw_number', { ascending: false }).limit(1).maybeSingle(),
    supabaseAdmin.from('next_draw').select('draw_number, jackpot').eq('id', 1).maybeSingle(),
  ]);
}

/**
 * The skip decision: everything the next run would fetch is already stored.
 *
 * Returns the payload to answer with, or null when there is work to do.
 */
async function upToDatePayload(
  log: Logger,
  latestRow: { draw_number: number; date: string; extra_numbers: number[] | null } | null,
  nextRow: { draw_number: number; jackpot: number | null } | null,
  closedDate: string,
): Promise<Record<string, unknown> | null> {
  const resultsStored = !!latestRow && String(latestRow.date) >= closedDate;
  const jackpotStored = !!latestRow && !!nextRow && nextRow.draw_number === latestRow.draw_number + 1 && nextRow.jackpot != null;
  // A draw inserted by the Pais backup relay has no EXTRA digits; fetch once to fill them.
  const extraStored = !!latestRow && (latestRow.draw_number < FIRST_EXTRA_DRAW || latestRow.extra_numbers != null);
  // The second opinion needs the page: a draw the relay supplied has no Lotto Yashir sighting
  // until this sync has read one, and skipping the fetch meant the two feeds could never
  // disagree in practice (#50 review).
  const { data: latestSighting } = latestRow
    ? await supabaseAdmin
        .from('draw_sources')
        .select('draw_number')
        .eq('draw_number', latestRow.draw_number)
        .eq('source', feedIdentity('lottoyashir'))
        .maybeSingle()
    : { data: null };
  const latestChecked = !!latestSighting;
  if (!(resultsStored && jackpotStored && extraStored && latestChecked)) return null;
  // The four conditions above already imply both rows; this makes that visible to the
  // compiler instead of leaving it to infer it from four booleans.
  if (!latestRow || !nextRow) return null;

  log.info(`Up to date (draw ${latestRow.draw_number}, next ${nextRow.draw_number} jackpot stored); skipped Lotto Yashir fetch`);
  return {
    skipped: true,
    inserted: false,
    drawNumber: latestRow.draw_number,
    nextDrawNumber: nextRow.draw_number,
    latestClosedDrawDate: closedDate,
    source: 'lottoyashir',
  };
}

/** Fetch the page, logging the reason when it cannot be read. */
async function fetchYashirPage(log: Logger): Promise<{ ok: true; html: string } | { ok: false }> {
  const page = await fetchPage(YASHIR_URL);
  if (!page.ok) {
    log.error(page.reason);
    return { ok: false };
  }
  return page;
}

/** Store the upcoming jackpot the page announced, or record why there is none. */
async function storeUpcomingJackpot(
  log: Logger,
  next: Parameters<typeof storeParsedNextJackpot>[1] | null | undefined,
  nextError: string | undefined,
): Promise<Record<string, unknown>> {
  if (next) return await storeParsedNextJackpot(log, next);
  if (nextError) log.error('upcoming jackpot parse failed:', nextError);
  return { stored: false, reason: nextError ? 'Upcoming jackpot parse failed' : 'no upcoming jackpot' };
}

/** The rows for these draw numbers, keyed by draw number. */
async function readStoredDraws(
  log: Logger,
  numbers: number[],
): Promise<
  | { ok: true; rows: Map<number, { draw_number: number; date: string; numbers: number[]; strong_number: number }> }
  | { ok: false }
> {
  const { data: existingRows, error: existingError } = await supabaseAdmin
    .from('draws')
    .select('draw_number, date, numbers, strong_number')
    .in('draw_number', numbers);
  if (existingError) {
    log.error(`DB read failed: ${existingError.message}`);
    return { ok: false };
  }
  const rows = new Map(
    (existingRows ?? []).map((r: { draw_number: number; date: string; numbers: number[]; strong_number: number }) => [
      r.draw_number,
      r,
    ]),
  );
  return { ok: true, rows };
}

/**
 * Only draws newer than the stored latest, and never one dated after the latest closed draw
 * (guards against a partially published draw).
 */
function missingDraws(
  draws: YashirDraw[],
  existing: Set<number>,
  latestStored: number | null,
  closedDate: string,
): YashirDraw[] {
  return draws
    .filter((d) => !existing.has(d.drawNumber))
    .filter((d) => latestStored === null || d.drawNumber > latestStored)
    .filter((d) => d.date <= closedDate)
    .sort((a, b) => a.drawNumber - b.drawNumber);
}

/** Contiguity with what is stored: the first new draw must directly follow the latest stored one. */
function gapReason(missing: YashirDraw[], latestStored: number | null): string | null {
  if (missing.length === 0 || latestStored === null) return null;
  if (missing[0].drawNumber === latestStored + 1) return null;
  return `Gap: stored latest draw ${latestStored}, oldest new draw on page ${missing[0].drawNumber}`;
}

/** Fill EXTRA digits and draw time on draws that were stored without them (e.g. by the Pais relay). */
async function fillStoredDrawDetails(draws: YashirDraw[], existing: Set<number>): Promise<void> {
  for (const d of draws) {
    if (!existing.has(d.drawNumber)) continue;
    if (d.extra) {
      await supabaseAdmin.from('draws').update({ extra_numbers: d.extra }).eq('draw_number', d.drawNumber).is('extra_numbers', null);
    }
    if (d.time) {
      await supabaseAdmin.from('draws').update({ time: d.time }).eq('draw_number', d.drawNumber).is('time', null);
    }
  }
}

/**
 * Second feed, second opinion (#50): a draw the relay wrote is checked against what this
 * page says, and two feeds agreeing on different values is what allows a correction.
 */
async function reconcileCorrections(
  log: Logger,
  draws: YashirDraw[],
  yashirStored: Map<number, { draw_number: number; date: string; numbers: number[]; strong_number: number }>,
  yashirFeed: FeedId,
  yashirHash: string,
): Promise<{ provenance: Record<string, string>; correctedDraws: number[] }> {
  const provenance: Record<string, string> = {};
  const correctedDraws: number[] = [];
  for (const d of draws) {
    const stored = yashirStored.get(d.drawNumber);
    if (!stored) continue;
    const decision = await recordExistingDrawSighting(
      log,
      {
        drawNumber: d.drawNumber,
        date: d.date,
        numbers: d.numbers,
        strongNumber: d.strongNumber,
        source: yashirFeed,
        rawHash: yashirHash,
      },
      {
        drawNumber: stored.draw_number,
        date: stored.date,
        numbers: stored.numbers,
        strongNumber: stored.strong_number,
      },
    );
    if (decision) provenance[String(d.drawNumber)] = decision.kind;
    if (decision?.kind === 'correct') correctedDraws.push(d.drawNumber);
  }
  return { provenance, correctedDraws };
}

/** Insert the draws that are missing, newest last, and report which landed. */
async function persistNewDraws(
  log: Logger,
  missing: YashirDraw[],
  yashirFeed: FeedId,
  yashirHash: string,
): Promise<{ ok: boolean; insertedDraws: number[] }> {
  const insertedDraws: number[] = [];
  for (const draw of missing) {
    const row = {
      ...toSnakeCase(draw),
      time: draw.time || null,
      total_prizes: null,
      extra_numbers: draw.extra,
      max_number: LOTTO_MAX,
      // Which feed supplied the row, when it was read, and a hash of the page (#50).
      source: yashirFeed,
      fetched_at: new Date().toISOString(),
      raw_hash: yashirHash,
    };
    const { data, error } = await supabaseAdmin
      .from('draws')
      .upsert(row, { onConflict: 'draw_number', ignoreDuplicates: true })
      .select('draw_number');
    if (error) {
      log.error(`DB insert failed for draw ${draw.drawNumber}: ${error.message}`);
      return { ok: false, insertedDraws };
    }
    if (Array.isArray(data) && data.length > 0) {
      insertedDraws.push(draw.drawNumber);
      log = log.withDraw(draw.drawNumber);
    }
  }
  return { ok: true, insertedDraws };
}

/**
 * Plan the match jobs in the database first, then fire the invoke (#231).
 *
 * The plan used to be created inside computeMatches, so the un-awaited invoke
 * was the only thing standing between a stored draw and its matches: when it
 * was lost, no plan existed, the five-minute resume had nothing to resume,
 * and the next sync saw the draw already stored and never dispatched again.
 * That is draw 3999's shape exactly. A correction already plans in the
 * database (migration 030); a new draw now does the same here, so the invoke
 * is only an accelerator and a lost one costs five minutes, not the draw.
 *
 * The invoke's result is checked, not only its rejection: supabase-js
 * resolves with `{ error }` on an HTTP failure instead of throwing, so the
 * old `.catch(...)` never saw a 401 or a 500 from computeMatches.
 *
 * Returns the draws whose plan could not be written. Those are reported to
 * Sentry and fail the run, because nothing durable owns them yet - but the
 * invoke still fires for them: computeMatches plans the draw itself on
 * invoke (the enqueue is idempotent), so it is the fallback planner for the
 * transient failure that just hit the count/enqueue here. Skipping it would
 * strand a stored draw with no plan and no resume, which is #231 again.
 */
async function dispatchMatchJobs(
  log: Logger,
  drawNumbers: number[],
  notifyFor: (drawNumber: number) => boolean,
  reason?: 'correction',
): Promise<number[]> {
  const planFailures: number[] = [];
  for (const drawNumber of drawNumbers) {
    const notify = notifyFor(drawNumber);
    const planned = await planMatchJobs(log, drawNumber, notify, reason);
    if (!planned) planFailures.push(drawNumber);
    supabaseAdmin.functions
      .invoke('computeMatches', { body: { drawNumber, notify } })
      .then(({ error }: { error: unknown }) => {
        if (!error) return;
        log.error(
          reason ? 'computeMatches invoke failed after correction:' : 'computeMatches invoke failed:',
          error,
        );
        void telemetry.captureError(error, {
          tags: {
            function: 'fetchDrawResults',
            step: 'invoke-computeMatches',
            draw: drawNumber,
            ...(reason ? { reason } : {}),
          },
        });
      })
      .catch((err: unknown) => {
        log.error(
          reason ? 'computeMatches invoke failed after correction:' : 'computeMatches invoke failed:',
          err,
        );
        void telemetry.captureError(err, {
          tags: {
            function: 'fetchDrawResults',
            step: 'invoke-computeMatches',
            draw: drawNumber,
            ...(reason ? { reason } : {}),
          },
        });
      });
  }
  return planFailures;
}

/** Write the draw's match-job plan, the durable record that work is owed. */
async function planMatchJobs(
  log: Logger,
  drawNumber: number,
  notify: boolean,
  reason?: 'correction',
): Promise<boolean> {
  const report = (error: unknown) => {
    log.error(`Failed to plan match jobs for draw ${drawNumber}:`, error);
    void telemetry.captureError(error, {
      tags: {
        function: 'fetchDrawResults',
        step: 'plan-match-jobs',
        draw: drawNumber,
        ...(reason ? { reason } : {}),
      },
    });
    return false;
  };
  const { count, error: countError } = await supabaseAdmin
    .from('sets')
    .select('id', { count: 'exact', head: true });
  if (countError) return report(countError);
  const { error } = await supabaseAdmin.rpc('lotto_enqueue_match_jobs', {
    p_draw_number: drawNumber,
    p_batches: planBatchCount(count ?? 0),
    p_notify: notify,
  });
  if (error) return report(error);
  return true;
}

/** Upsert an already parsed upcoming jackpot into next_draw (same rules as the Pais path). */
async function storeParsedNextJackpot(log: Logger, next: {
  drawNumber: number;
  jackpot: number;
  doubleJackpot: number | null;
  salesClose: string | null;
  salesCloseAt: string | null;
}): Promise<Record<string, unknown>> {
  const { data: current, error: readError } = await supabaseAdmin
    .from('next_draw')
    .select('draw_number')
    .eq('id', 1)
    .maybeSingle();
  if (readError) {
    log.error('next_draw read failed:', readError.message);
    return { stored: false, reason: 'Database error' };
  }
  if (current && current.draw_number > next.drawNumber) {
    return { stored: false, drawNumber: next.drawNumber, reason: `older than stored draw ${current.draw_number}` };
  }
  const { error } = await supabaseAdmin.from('next_draw').upsert({
    id: 1,
    draw_number: next.drawNumber,
    jackpot: next.jackpot,
    double_jackpot: next.doubleJackpot,
    sales_close: next.salesClose,
    sales_close_at: next.salesCloseAt,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'id' });
  if (error) {
    log.error('next_draw upsert failed:', error.message);
    return { stored: false, reason: 'Database error' };
  }
  return { stored: true, drawNumber: next.drawNumber, jackpot: next.jackpot, doubleJackpot: next.doubleJackpot };
}

/**
 * Parse the upcoming jackpot from the Pais Lotto page and upsert it into the
 * single-row next_draw table. Never throws: a jackpot problem must not break
 * the results sync.
 */
async function storeNextJackpot(log: Logger, html: string): Promise<Record<string, unknown>> {
  try {
    const parsed = parseNextJackpot(html);
    if (!parsed.ok) {
      log.error('jackpot parse failed:', parsed.error.reason);
      return { stored: false, reason: 'Jackpot parse failed' };
    }
    const next = parsed.data;

    // Ignore an older announcement (e.g. a cached page) than the one stored.
    const { data: current, error: readError } = await supabaseAdmin
      .from('next_draw')
      .select('draw_number')
      .eq('id', 1)
      .maybeSingle();
    if (readError) {
      log.error('next_draw read failed:', readError.message);
      return { stored: false, reason: 'Database error' };
    }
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
    if (error) {
      log.error('next_draw upsert failed:', error.message);
      return { stored: false, reason: 'Database error' };
    }
    return { stored: true, drawNumber: next.drawNumber, jackpot: next.jackpot, doubleJackpot: next.doubleJackpot };
  } catch (e) {
    log.error('jackpot store failed:', e);
    return { stored: false, reason: 'Unexpected error' };
  }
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

/**
 * The draws are stored at this point, so the only open question is the stats cache.
 * A failure is reported as a failed run (500) with `analyticsRecomputed: false` so the
 * cron job's run history and any alerting on it see it, instead of a 200 that hides a
 * stale Analytics screen (#100). Re-running fetchDrawResults is safe: the draw is
 * already there and the daily precomputeAnalytics job repairs the cache regardless.
 */
async function respondWithAnalytics(log: Logger, body: Record<string, unknown>) {
  const analytics = await runPrecomputeAnalyticsWithRetry(supabaseAdmin, undefined, undefined, undefined, log);
  if (analytics.ok) {
    // A draw whose match plan could not be written has nothing durable owning
    // it, so the run is a failure even when the cache recomputed (#231): the
    // pg_net snapshot and the pipeline check are how that reaches a human the
    // same night instead of at the next draw.
    const planFailed = Array.isArray(body.planFailedDraws) && body.planFailedDraws.length > 0;
    return jsonResponse({ ...body, analyticsRecomputed: true }, planFailed ? 500 : 200);
  }
  // The detail goes to the logs: the response follows the same generic-errors
  // contract as every other path here, even for the scheduler (#44, #100).
  log.error('Analytics recompute failed:', analytics.error);
  return jsonResponse(
    {
      ...body,
      analyticsRecomputed: false,
      analyticsReason: 'Analytics recompute failed',
      analyticsAttempts: analytics.attempts,
    },
    500,
  );
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
