import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { selectAllPages } from '../_shared/selectAllPages.ts';
import { isPositiveInt, readJsonObject } from '../_shared/validateInput.ts';
import { bearerMatches } from '../_shared/timingSafeEqual.ts';
import { isRetryableStatus, withRetry } from '../_shared/retry.ts';
import { createLogger } from '../_shared/log.ts';

// Every line carries the draw it belongs to, so one filter shows the whole
// fetch -> compute -> notify -> analytics chain for that draw (#99).

const BATCH_SIZE = 100; // Expo Push API max 100 messages per request
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const USER_CHUNK = 100;
/** A claim open longer than this is treated as abandoned by a killed run. */
const CLAIM_TIMEOUT_MS = 15 * 60 * 1000;

interface TokenRow {
  id: string;
  user_id: string;
  token: string;
  platform: string;
}

interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound: 'default';
  channelId: string;
}

Deno.serve(async (req) => {
  // One logger per request; the draw is stamped once the body is validated (#199).
  let log = createLogger('sendNotifications');
  let claimedDrawNumber: number | null = null;
  // What this run has actually put on the wire. The catch below needs it: a run
  // that sent some batches must not release the claim, or the retry sends the
  // same push again to the users who already got it (#89).
  let sentTotal = 0;
  let failedTotal = 0;

  // Give the claim back when a run stops before sending anything, so a genuine
  // retry can still notify; only a run that reached the end keeps it (#89).
  const releaseClaim = async () => {
    if (claimedDrawNumber === null) return;
    const drawToRelease = claimedDrawNumber;
    claimedDrawNumber = null;
    const { error: releaseError } = await supabaseAdmin
      .from('notification_runs')
      .delete()
      .eq('draw_number', drawToRelease);
    if (releaseError) {
      log.error('Releasing the claim failed:', releaseError.message);
    }
  };

  // Close the run without releasing it: used when the draw is deliberately not
  // announced, and when a run dies after some batches were already sent.
  const finishClaim = async (sent: number, failed: number) => {
    if (claimedDrawNumber === null) return true;
    const { error: finishError } = await supabaseAdmin
      .from('notification_runs')
      .update({ finished_at: new Date().toISOString(), sent, failed })
      .eq('draw_number', claimedDrawNumber);
    if (finishError) {
      log.error('Recording the run failed:', finishError.message);
      return false;
    }
    return true;
  };
  try {
    // Auth: the service role key (computeMatches), or the scheduler secret stored
    // in Supabase Vault, which the retry cron in migration 018 sends and which is
    // random rather than a JWT. Without the second path that cron 401s every ten
    // minutes and nothing surfaces it: pg_cron's http_post is fire-and-forget.
    const authHeader = req.headers.get('Authorization');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const isServiceRole = await bearerMatches(authHeader, serviceRoleKey);
    let isVaultSecret = false;
    if (!isServiceRole && authHeader) {
      const { data } = await supabaseAdmin.rpc('lotto_check_fetch_secret', {
        candidate: authHeader.replace(/^Bearer\s+/i, ''),
      });
      isVaultSecret = data === true;
    }
    if (!isServiceRole && !isVaultSecret) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    const requestBody = await readJsonObject(req);
    if (!requestBody) {
      return jsonResponse({ error: true, reason: 'Invalid JSON body' }, 400);
    }
    const { drawNumber } = requestBody;
    if (!isPositiveInt(drawNumber)) {
      return jsonResponse({ error: true, reason: 'Missing or invalid drawNumber' }, 400);
    }
    log = log.withDraw(drawNumber);

    // Claim this draw before doing anything else: the primary key on
    // draw_number is the lock, so a replayed chain cannot notify twice (#89).
    const { error: claimError } = await supabaseAdmin
      .from('notification_runs')
      .insert({ draw_number: drawNumber });

    if (claimError) {
      if (claimError.code === '23505') {
        // A run that was killed mid-send (timeout, redeploy, container stop) never
        // reached the release path, so its claim would silence this draw forever.
        // A claim that is still open after CLAIM_TIMEOUT_MS is taken over (#89).
        const { data: existing, error: existingError } = await supabaseAdmin
          .from('notification_runs')
          .select('started_at, finished_at')
          .eq('draw_number', drawNumber)
          .maybeSingle();
        if (existingError) {
          log.error('Reading the existing claim failed:', existingError.message);
          return jsonResponse({ error: true, reason: 'Database error' }, 500);
        }
        const startedAt = existing?.started_at ? Date.parse(existing.started_at) : 0;
        const abandoned =
          existing !== null &&
          existing?.finished_at === null &&
          Number.isFinite(startedAt) &&
          Date.now() - startedAt > CLAIM_TIMEOUT_MS;
        if (!abandoned) {
          log.info('already notified, skipping');
          return jsonResponse({ skipped: true, reason: 'already notified', drawNumber });
        }
        const { error: takeoverError } = await supabaseAdmin
          .from('notification_runs')
          .update({ started_at: new Date().toISOString(), sent: 0, failed: 0 })
          .eq('draw_number', drawNumber);
        if (takeoverError) {
          log.error('Taking over an abandoned claim failed:', takeoverError.message);
          return jsonResponse({ error: true, reason: 'Database error' }, 500);
        }
        log.info('took over an abandoned claim');
      } else {
        log.error('Claim failed:', claimError.message);
        return jsonResponse({ error: true, reason: 'Database error' }, 500);
      }
    }
    claimedDrawNumber = drawNumber;

    // Get all users with active push tokens (paged: see selectAllPages).
    let tokens: TokenRow[];
    try {
      tokens = await selectAllPages<TokenRow>((afterId, limit) => {
          let q = supabaseAdmin
            .from('push_tokens')
            .select('id, user_id, token, platform')
            .order('id', { ascending: true })
            .limit(limit);
          if (afterId) q = q.gt('id', afterId);
          return q;
      });
    } catch (err) {
      log.error('Token fetch failed:', err instanceof Error ? err.message : err);
      await releaseClaim();
      return jsonResponse({ error: true, reason: 'Database error' }, 500);
    }

    if (!tokens || tokens.length === 0) {
      log.info('No push tokens found');
      // Finish the claim before returning: leaving it open strands it until the
      // takeover window, and a later run for the same draw finds a holder that
      // already gave up (#136, review 186-1).
      await finishClaim(0, 0);
      return jsonResponse({ sent: 0, skipped: 0 });
    }

    // Group tokens by user_id
    const userTokens = new Map<string, string[]>();
    for (const t of tokens) {
      const existing = userTokens.get(t.user_id) ?? [];
      if (!existing.includes(t.token)) existing.push(t.token);
      userTokens.set(t.user_id, existing);
    }

    // A catch-up sync inserts several missing draws and computes matches for
    // each one, and every compute chains this function. Only the newest stored
    // draw sends the "Tonight's results are in" alert, so older backfilled
    // draws are computed silently instead of sending one push each.
    const { data: latestDraw, error: latestError } = await supabaseAdmin
      .from('draws')
      .select('draw_number')
      .order('draw_number', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (latestError) {
      log.error('Latest draw lookup failed:', latestError.message);
      await releaseClaim();
      return jsonResponse({ error: true, reason: 'Database error' }, 500);
    }
    if (latestDraw && drawNumber < latestDraw.draw_number) {
      log.info(`is older than latest ${latestDraw.draw_number}; no push`);
      // Close the claim rather than leaving an open row: an unfinished run looks
      // like a crashed one to the health check and blocks a later re-send (#89).
      await finishClaim(0, 0);
      return jsonResponse({ sent: 0, skipped: 0, reason: 'older draw' });
    }

    // Which of these users own at least one set. One RPC call per chunk of
    // users returns distinct user ids, so the work grows with users, not with
    // the number of sets they own, and stays far below the row cap.
    const tokenUserIds = Array.from(userTokens.keys());
    const usersWithSets = new Set<string>();
    try {
      for (let i = 0; i < tokenUserIds.length; i += USER_CHUNK) {
        const chunk = tokenUserIds.slice(i, i + USER_CHUNK);
        const { data, error } = await supabaseAdmin.rpc('lotto_users_with_sets', { p_user_ids: chunk });
        if (error) throw new Error(error.message);
        for (const row of (data ?? []) as { user_id: string }[]) usersWithSets.add(row.user_id);
      }
    } catch (err) {
      log.error('Set owner fetch failed:', err instanceof Error ? err.message : err);
      await releaseClaim();
      return jsonResponse({ error: true, reason: 'Database error' }, 500);
    }

    // Draw-results alert only. The win-specific wording was removed: a win is
    // too unlikely to be worth the code (Ivan, 2026-12-30). No "tap to reveal":
    // tapping a notification does not open a specific screen.
    const body = "Tonight's results are in";

    // Build notification messages (only for users who have sets)
    const messages: PushMessage[] = [];
    for (const [userId, pushTokens] of userTokens) {
      if (!usersWithSets.has(userId)) continue;

      for (const token of pushTokens) {
        messages.push({
          to: token,
          title: 'Lotto Results',
          body,
          data: { drawNumber },
          sound: 'default',
          channelId: 'draw-results',
        });
      }
    }

    // Send in batches to respect Expo Push API limits
    let sent = 0;
    let failed = 0;
    sentTotal = 0;
    failedTotal = 0;

    for (let i = 0; i < messages.length; i += BATCH_SIZE) {
      const batch = messages.slice(i, i + BATCH_SIZE);
      // A batch that never reached Expo is safe to resend - nobody received it.
      // Without this, one 5xx or a dropped connection lost those users' alert for
      // that draw for good, because the claim is finished either way (#136).
      const send = await withRetry<Response | null>(async () => {
        try {
          const response = await fetch(EXPO_PUSH_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: JSON.stringify(batch),
          });
          if (response.ok) return { retry: false, value: response };
          const errorBody = await response.text();
          if (isRetryableStatus(response.status)) {
            log.warn(`Expo push retryable: ${response.status} ${errorBody}`);
            return { retry: true };
          }
          log.error(`Expo push failed: ${response.status} ${errorBody}`);
          return { retry: false, value: null };
        } catch (err) {
          log.warn('Batch send error, retrying:', err);
          return { retry: true };
        }
      });

      const response = send.value;
      if (send.attempts > 1) {
        // A retried batch is only "sent" when an attempt actually succeeded; during
        // an Expo outage every attempt can fail, and the log must not say otherwise
        // while someone is reading it to find out what happened.
        const outcome = response && response.ok ? 'succeeded' : 'still failed';
        log.info(`batch ${outcome} after ${send.attempts} attempt(s)`);
      }
      try {
        if (response) {
          sent += batch.length;
          try {
            const payload = await response.json();
            const tickets: Array<{ status?: string; details?: { error?: string } }> =
              Array.isArray(payload?.data) ? payload.data : [];
            const invalidTokens: string[] = [];
            tickets.forEach((ticket, idx) => {
              if (ticket?.status === 'error' && ticket?.details?.error === 'DeviceNotRegistered') {
                const token = batch[idx]?.to;
                if (token) invalidTokens.push(token);
              }
            });
            if (invalidTokens.length > 0) {
              await supabaseAdmin.from('push_tokens').delete().in('token', invalidTokens);
              log.info(`Removed ${invalidTokens.length} stale push token(s)`);
            }
          } catch {
            // Non-JSON or empty body; ignore ticket cleanup
          }
        } else {
          // Every attempt failed (or the request itself was rejected): these
          // users do not get this draw's alert.
          failed += batch.length;
        }
      } catch (err) {
        log.error('Batch ticket handling error:', err);
      }
    }

    sentTotal = sent;
    failedTotal = failed;
    log.info(`total=${messages.length} sent=${sent} failed=${failed}`);

    // Nothing reached Expo and there was someone to reach: this draw would be
    // lost forever if the claim stayed, because every later run would skip it.
    // Release it and fail, so the caller's retry can try again (#89).
    if (sent === 0 && failed > 0) {
      log.error(`sent nothing to ${failed} token(s); releasing the claim`);
      await releaseClaim();
      return jsonResponse({ error: true, reason: 'No notification could be sent', failed }, 500);
    }

    const recorded = await finishClaim(sent, failed);

    return jsonResponse({ sent, failed, total: messages.length, recorded });
  } catch (error) {
    log.error('Unexpected error:', error);
    if (sentTotal > 0) {
      // Part of the draw is already on its way; releasing here would let the
      // retry send it a second time to the users who got it (#89).
      await finishClaim(sentTotal, failedTotal);
    } else {
      await releaseClaim();
    }
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
