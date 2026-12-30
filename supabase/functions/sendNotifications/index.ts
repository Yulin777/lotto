import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';

const BATCH_SIZE = 100; // Expo Push API max 100 messages per request
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound: 'default';
  channelId: string;
}

Deno.serve(async (req) => {
  let claimedDrawNumber: number | null = null;
  try {
    // Auth: service role only
    const authHeader = req.headers.get('Authorization');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!serviceRoleKey || authHeader !== `Bearer ${serviceRoleKey}`) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    const { drawNumber } = await req.json();
    if (!drawNumber || typeof drawNumber !== 'number') {
      return jsonResponse({ error: true, reason: 'Missing or invalid drawNumber' }, 400);
    }

    // Claim this draw before doing anything else: the primary key on
    // draw_number is the lock, so a replayed chain cannot notify twice (#89).
    const { error: claimError } = await supabaseAdmin
      .from('notification_runs')
      .insert({ draw_number: drawNumber });

    if (claimError) {
      if (claimError.code === '23505') {
        console.log(`[sendNotifications] draw=${drawNumber} already notified, skipping`);
        return jsonResponse({ skipped: true, reason: 'already notified', drawNumber });
      }
      console.error('[sendNotifications] Claim failed:', claimError.message);
      return jsonResponse({ error: true, reason: 'Database error' }, 500);
    }
    claimedDrawNumber = drawNumber;

    // Get all users with active push tokens
    const { data: tokens, error: tokenError } = await supabaseAdmin
      .from('push_tokens')
      .select('user_id, token, platform');

    if (tokenError) {
      console.error('[sendNotifications] Token fetch failed:', tokenError.message);
      return jsonResponse({ error: true, reason: 'Database error' }, 500);
    }

    if (!tokens || tokens.length === 0) {
      console.log('[sendNotifications] No push tokens found');
      return jsonResponse({ sent: 0, skipped: 0 });
    }

    // Group tokens by user_id
    const userTokens = new Map<string, string[]>();
    for (const t of tokens) {
      const existing = userTokens.get(t.user_id) ?? [];
      existing.push(t.token);
      userTokens.set(t.user_id, existing);
    }

    // Fetch matches for this draw joined with sets to get user_id
    const { data: matchData, error: matchError } = await supabaseAdmin
      .from('matches')
      .select('best_match_count, strong_matched, sets!inner(user_id)')
      .eq('draw_number', drawNumber);

    if (matchError) {
      console.error('[sendNotifications] Match fetch failed:', matchError.message);
      return jsonResponse({ error: true, reason: 'Database error' }, 500);
    }

    // Compute best match per user
    const bestMatch = new Map<string, number>();
    for (const m of matchData ?? []) {
      const userId = (m.sets as unknown as { user_id: string }).user_id;
      const count = m.best_match_count as number;
      const current = bestMatch.get(userId) ?? 0;
      if (count > current) {
        bestMatch.set(userId, count);
      }
    }

    // Get users who actually have sets
    const { data: setOwners } = await supabaseAdmin
      .from('sets')
      .select('user_id')
      .in('user_id', Array.from(userTokens.keys()));

    const usersWithSets = new Set((setOwners ?? []).map((r: { user_id: string }) => r.user_id));

    // Build notification messages (only for users who have sets)
    const messages: PushMessage[] = [];
    for (const [userId, pushTokens] of userTokens) {
      if (!usersWithSets.has(userId)) continue;

      const matchCount = bestMatch.get(userId) ?? 0;
      const body = matchCount > 0
        ? `Your set matched ${matchCount} — tap to reveal`
        : "Tonight's results are in — tap to reveal";

      for (const token of pushTokens) {
        messages.push({
          to: token,
          title: 'Lotto Results',
          body,
          data: { screen: 'my-sets', drawNumber },
          sound: 'default',
          channelId: 'draw-results',
        });
      }
    }

    // Send in batches to respect Expo Push API limits
    let sent = 0;
    let failed = 0;

    for (let i = 0; i < messages.length; i += BATCH_SIZE) {
      const batch = messages.slice(i, i + BATCH_SIZE);
      try {
        const response = await fetch(EXPO_PUSH_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(batch),
        });

        if (response.ok) {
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
              console.log(`[sendNotifications] Removed ${invalidTokens.length} stale push token(s)`);
            }
          } catch {
            // Non-JSON or empty body; ignore ticket cleanup
          }
        } else {
          const errorBody = await response.text();
          console.error(`[sendNotifications] Expo push failed: ${response.status} ${errorBody}`);
          failed += batch.length;
        }
      } catch (err) {
        console.error('[sendNotifications] Batch send error:', err);
        failed += batch.length;
      }
    }

    console.log(
      `[sendNotifications] draw=${drawNumber} total=${messages.length} sent=${sent} failed=${failed}`
    );

    const { error: finishError } = await supabaseAdmin
      .from('notification_runs')
      .update({ finished_at: new Date().toISOString(), sent, failed })
      .eq('draw_number', drawNumber);
    if (finishError) {
      console.error('[sendNotifications] Recording the run failed:', finishError.message);
    }

    return jsonResponse({ sent, failed, total: messages.length });
  } catch (error) {
    console.error('[sendNotifications] Unexpected error:', error);
    // Release the claim so a genuine retry can still notify; only a run that
    // reached the end keeps it.
    if (claimedDrawNumber !== null) {
      const { error: releaseError } = await supabaseAdmin
        .from('notification_runs')
        .delete()
        .eq('draw_number', claimedDrawNumber);
      if (releaseError) {
        console.error('[sendNotifications] Releasing the claim failed:', releaseError.message);
      }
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
