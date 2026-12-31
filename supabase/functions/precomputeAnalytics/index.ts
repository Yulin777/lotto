import { supabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { bearerMatches } from '../_shared/timingSafeEqual.ts';
import { runPrecomputeAnalytics } from '../_shared/runPrecomputeAnalytics.ts';

Deno.serve(async (req) => {
  try {
    // Auth: service role, CRON_SECRET, or scheduler vault secret
    const authHeader = req.headers.get('Authorization');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const cronSecret = Deno.env.get('CRON_SECRET');
    const isServiceRole = await bearerMatches(authHeader, serviceRoleKey);
    const isCron = await bearerMatches(authHeader, cronSecret);
    let isVaultSecret = false;
    if (!isServiceRole && !isCron && authHeader) {
      const { data } = await supabaseAdmin.rpc('lotto_check_fetch_secret', {
        candidate: authHeader.replace(/^Bearer\s+/i, ''),
      });
      isVaultSecret = data === true;
    }

    if (!isServiceRole && !isCron && !isVaultSecret) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    const result = await runPrecomputeAnalytics(supabaseAdmin);
    return jsonResponse(result);
  } catch (error) {
    console.error('[precomputeAnalytics] Unexpected error:', error);
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
