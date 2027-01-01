import { parsePaisDrawPage } from '../../../lib/paisDrawPrizes.ts';
import { mapPaisApiDraw } from '../../../lib/paisApiDrawPrizes.ts';
import type { DrawPrizeRow, DrawPrizes } from '../../../lib/paisDrawPrizes.ts';
import { bearerMatches } from '../_shared/timingSafeEqual.ts';
import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { readBodyTextCapped, MAX_RELAY_BODY_BYTES, isPositiveInt } from '../_shared/validateInput.ts';
import { createLogger, type Logger } from '../_shared/log.ts';

// Per-tier prize breakdown ingest (#166).
//
// Pais blocks Supabase's network, so the box relay does every fetch and posts the
// raw source here: the per-draw page HTML (JSON-LD) or the Azure API's JSON. This
// function owns the parse and the write, which keeps one parser and one table
// behind both sources.
//
// Write once: a draw's prize table never changes after the draw, so a draw that
// already has rows is never parsed, stored or fetched again. That is also why
// `{ need: true }` exists: the relay asks which draws are still missing, and the
// answer only ever reaches NEED_WINDOW draws back, so an empty table cannot turn
// into a silent history backfill.

/** Draws a single request may carry. Each page is about 130 KB, well inside the cap. */
const MAX_PAGES_PER_REQUEST = 10;
/** API draws a single request may carry: they are a few hundred bytes each. */
const MAX_API_DRAWS_PER_REQUEST = 200;
/** How far back `{ need: true }` looks for a draw with no prizes: a self-heal window, not a backfill. */
const NEED_WINDOW = 3;

Deno.serve(async (req) => {
  let log = createLogger('ingestDrawPrizes');
  try {
    if (!(await isAuthorized(log, req.headers.get('Authorization')))) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    const text = await readBodyTextCapped(req, MAX_RELAY_BODY_BYTES);
    if (text === null) {
      return jsonResponse({ error: true, reason: 'Request body too large' }, 413);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return jsonResponse({ error: true, reason: 'Invalid JSON body' }, 400);
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ error: true, reason: 'Invalid JSON body' }, 400);
    }
    const body = parsed as Record<string, unknown>;

    if (body.need === true) {
      const needed = await neededDraws(log);
      if (needed === null) return jsonResponse({ error: true, reason: 'Database error' }, 500);
      return jsonResponse({ needed });
    }

    const hasPages = body.prizePages !== undefined;
    const hasApiDraws = body.apiDraws !== undefined;
    if (hasPages === hasApiDraws) {
      // Both or neither: one source per request keeps the reply and the logs readable.
      return jsonResponse({ error: true, reason: 'Send prizePages or apiDraws' }, 400);
    }

    const parsedResult = hasPages ? parsePages(log, body.prizePages) : parseApiDraws(log, body.apiDraws);
    if (typeof parsedResult === 'string') {
      return jsonResponse({ error: true, reason: parsedResult }, 400);
    }
    const parsedDraws = parsedResult.draws;
    const skipped: { drawNumber: number; reason: string }[] = [...parsedResult.failed];
    if (parsedDraws.length === 0) {
      return jsonResponse({ stored: [], skipped, reason: 'Nothing to store' });
    }

    const source = hasPages ? 'pais-page' : 'pais-api';
    const stored: number[] = [];

    const known = await knownDrawNumbers(parsedDraws.map((d) => d.drawNumber));
    if (known === null) return jsonResponse({ error: true, reason: 'Database error' }, 500);
    const alreadyStored = await drawsWithPrizes(parsedDraws.map((d) => d.drawNumber));
    if (alreadyStored === null) return jsonResponse({ error: true, reason: 'Database error' }, 500);

    for (const prizes of parsedDraws) {
      log = log.withDraw(prizes.drawNumber);
      if (!known.has(prizes.drawNumber)) {
        skipped.push({ drawNumber: prizes.drawNumber, reason: 'unknown draw' });
        continue;
      }
      if (alreadyStored.has(prizes.drawNumber)) {
        // Write once: the table for a finished draw never changes.
        skipped.push({ drawNumber: prizes.drawNumber, reason: 'already stored' });
        continue;
      }
      const result = await storeDraw(log, prizes, source);
      if (result === 'error') {
        skipped.push({ drawNumber: prizes.drawNumber, reason: 'Database error' });
        continue;
      }
      stored.push(prizes.drawNumber);
      log.info(`Stored ${prizes.rows.length} prize rows from ${source}`);
    }

    return jsonResponse({ stored, skipped });
  } catch (error) {
    log.error('Unexpected error:', error);
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

/** What a posted batch parsed into, plus the entries that could not be read. */
interface ParsedBatch {
  draws: DrawPrizes[];
  failed: { drawNumber: number; reason: string }[];
}

/** Validate and parse the posted per-draw pages; a string back means a 400 reason. */
function parsePages(log: Logger, value: unknown): ParsedBatch | string {
  if (!Array.isArray(value)) return 'prizePages must be an array';
  if (value.length > MAX_PAGES_PER_REQUEST) return 'Too many prizePages';
  const draws: DrawPrizes[] = [];
  const failed: { drawNumber: number; reason: string }[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') return 'prizePages items must be objects';
    const entry = item as Record<string, unknown>;
    if (!isPositiveInt(entry.drawNumber)) return 'prizePages drawNumber must be a positive whole number';
    if (typeof entry.html !== 'string' || entry.html.trim() === '') return 'prizePages html must be a non-empty string';
    const parsed = parsePaisDrawPage(entry.html);
    if (!parsed.ok) {
      // Logged, and reported back as a skipped draw: the caller keeps the page.
      log.withDraw(entry.drawNumber).error('draw page parse failed:', parsed.error.reason);
      failed.push({ drawNumber: entry.drawNumber, reason: 'Page parse failed' });
      continue;
    }
    if (parsed.data.drawNumber !== entry.drawNumber) {
      log.withDraw(entry.drawNumber).error(`draw page is for draw ${parsed.data.drawNumber}`);
      failed.push({ drawNumber: entry.drawNumber, reason: 'Page is for another draw' });
      continue;
    }
    draws.push(parsed.data);
  }
  return { draws, failed };
}

/** Validate and map the posted Azure API draws; a string back means a 400 reason. */
function parseApiDraws(log: Logger, value: unknown): ParsedBatch | string {
  if (!Array.isArray(value)) return 'apiDraws must be an array';
  if (value.length > MAX_API_DRAWS_PER_REQUEST) return 'Too many apiDraws';
  const draws: DrawPrizes[] = [];
  const failed: { drawNumber: number; reason: string }[] = [];
  for (const item of value) {
    const mapped = mapPaisApiDraw(item);
    if (!mapped.ok) {
      log.error('API draw mapping failed:', mapped.error.reason);
      const drawNumber = Number((item as { _id?: unknown })?._id);
      if (Number.isSafeInteger(drawNumber) && drawNumber > 0) {
        failed.push({ drawNumber, reason: 'API draw unreadable' });
      }
      continue;
    }
    draws.push(mapped.data);
  }
  return { draws, failed };
}

/** Insert one draw's rows, and fill draws.total_prizes while the column is still null. */
async function storeDraw(
  log: Logger,
  prizes: DrawPrizes,
  source: 'pais-page' | 'pais-api',
): Promise<'stored' | 'error'> {
  const rows = prizes.rows.map((row: DrawPrizeRow) => ({
    draw_number: prizes.drawNumber,
    game: row.game,
    tier: row.tier,
    winners: row.winners,
    prize_per_winner: row.prizePerWinner,
    source,
  }));
  const { error } = await supabaseAdmin
    .from('draw_prizes')
    .upsert(rows, { onConflict: 'draw_number,game,tier', ignoreDuplicates: true });
  if (error) {
    log.error('draw_prizes insert failed:', error.message);
    return 'error';
  }
  if (prizes.totalPrizes !== null) {
    // Only when it is still null: a value written by another source is not this
    // request's to overwrite.
    const { error: totalError } = await supabaseAdmin
      .from('draws')
      .update({ total_prizes: prizes.totalPrizes })
      .eq('draw_number', prizes.drawNumber)
      .is('total_prizes', null);
    if (totalError) log.warn('draws.total_prizes update failed:', totalError.message);
  }
  return 'stored';
}

/** The newest draws that have no prize rows yet, at most NEED_WINDOW of them. */
async function neededDraws(log: Logger): Promise<number[] | null> {
  const { data: latest, error } = await supabaseAdmin
    .from('draws')
    .select('draw_number')
    .order('draw_number', { ascending: false })
    .limit(NEED_WINDOW);
  if (error) {
    log.error('draws read failed:', error.message);
    return null;
  }
  const numbers = (latest ?? []).map((row: { draw_number: number }) => row.draw_number);
  if (numbers.length === 0) return [];
  const stored = await drawsWithPrizes(numbers);
  if (stored === null) return null;
  return numbers.filter((n) => !stored.has(n));
}

/** Which of these draws already have prize rows. */
async function drawsWithPrizes(numbers: number[]): Promise<Set<number> | null> {
  const { data, error } = await supabaseAdmin
    .from('draw_prizes')
    .select('draw_number')
    .in('draw_number', numbers);
  if (error) return null;
  return new Set((data ?? []).map((row: { draw_number: number }) => row.draw_number));
}

/** Which of these draw numbers exist in the draws table. */
async function knownDrawNumbers(numbers: number[]): Promise<Set<number> | null> {
  const { data, error } = await supabaseAdmin
    .from('draws')
    .select('draw_number')
    .in('draw_number', numbers);
  if (error) return null;
  return new Set((data ?? []).map((row: { draw_number: number }) => row.draw_number));
}

/**
 * Auth: cron secret, or the scheduler secret stored in Supabase Vault (the same
 * pair fetchDrawResults accepts, because the same relay and pg_cron callers post here).
 */
async function isAuthorized(log: Logger, authHeader: string | null): Promise<boolean> {
  if (!authHeader) return false;
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (await bearerMatches(authHeader, cronSecret)) return true;

  const { data, error } = await supabaseAdmin.rpc('lotto_check_fetch_secret', {
    candidate: authHeader.replace(/^Bearer\s+/i, ''),
  });
  if (error) {
    log.error('secret check failed:', error.message);
    return false;
  }
  return data === true;
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
