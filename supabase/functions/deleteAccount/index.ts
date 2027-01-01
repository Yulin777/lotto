import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { checkSignInFreshness, freshnessAppliesTo } from '../_shared/freshSession.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Tables that hold rows owned by a user. All reference auth.users(id) ON DELETE CASCADE,
// and matches cascade from sets, so deleting the auth user removes them too.
// We delete them explicitly first so no user data survives even if the cascade changes.
const USER_TABLES = ['push_tokens', 'sets', 'usage_limits', 'subscriptions', 'events'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: true, reason: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      console.error('[deleteAccount] Missing Supabase env vars');
      return jsonResponse({ error: true, reason: 'Server configuration error' }, 500);
    }

    // Authenticate the caller from their own JWT.
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }
    const token = authHeader.slice('Bearer '.length).trim();

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user) {
      return jsonResponse({ error: true, reason: 'Unauthorized' }, 401);
    }

    // A session that has been open for days is not evidence that the person
    // holding it is the owner: deletion is irreversible, so ask for a recent
    // sign-in (#46). This is the sign-in timestamp, not the token's `iat`,
    // which every refresh renews.
    // An anonymous session has no sign-in to repeat, so the rule does not apply
    // to it; without that, those users could never delete their account (#46 review).
    if (freshnessAppliesTo(user)) {
      const freshness = checkSignInFreshness(user.last_sign_in_at, Math.floor(Date.now() / 1000));
      if (!freshness.fresh) {
        return jsonResponse({ error: true, reason: 'Fresh sign-in required' }, 401);
      }
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // The auth user goes first, and the data goes with it: every user table references
    // auth.users(id) ON DELETE CASCADE, so one delete removes the account or none of it.
    // Deleting the rows first was the partial-failure bug in #46: a table delete that
    // failed halfway left the data gone and the account alive, and the caller had no way
    // to finish or undo it.
    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(user.id);
    // A retry after a deletion whose response was lost arrives with the account already
    // gone. That is the outcome the caller asked for, so it answers success; anything
    // else is a real failure and nothing has been deleted (#46 review).
    if (deleteUserError && !isAlreadyDeleted(deleteUserError)) {
      console.error('[deleteAccount] Failed to delete auth user:', deleteUserError.message);
      return jsonResponse({ error: true, reason: 'Failed to delete account' }, 500);
    }

    // Sweep anyway. The cascade should have taken everything, and this catches a table
    // that was added without one. It runs after the account is gone, so a failure here
    // is leftover rows rather than a half-deleted account: log it, do not fail a deletion
    // that already happened.
    const leftovers: string[] = [];
    for (const table of USER_TABLES) {
      const { error } = await adminClient.from(table).delete().eq('user_id', user.id);
      if (error) {
        console.error(`[deleteAccount] Sweep of ${table} failed:`, error.message);
        leftovers.push(table);
      }
    }

    return jsonResponse(leftovers.length === 0 ? { deleted: true } : { deleted: true, leftovers });
  } catch (error) {
    console.error('[deleteAccount] Unexpected error:', error);
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

/** Whether the auth user was already gone when the delete ran. */
function isAlreadyDeleted(error: { status?: number; message?: string }): boolean {
  if (error.status === 404) return true;
  return /user\s+not\s+found|not\s+found/i.test(error.message ?? '');
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
