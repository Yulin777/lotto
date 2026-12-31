import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Tables that hold rows owned by a user. All reference auth.users(id) ON DELETE CASCADE,
// and matches cascade from sets, so deleting the auth user removes them too.
// They are deleted explicitly afterwards as a backstop in case a table ever stops
// cascading, which is why a failure there is logged rather than returned as an error.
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

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Delete the auth user first (#46). Every user table cascades from auth.users, so
    // this is the step that either fully happens or does not happen at all: a failure
    // here leaves the account intact instead of half-wiped with the user still able to
    // sign in. The explicit row deletes below are then only a backstop for a future
    // schema where a table stops cascading, and they must not turn a completed deletion
    // into an error.
    const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(user.id);
    if (deleteUserError) {
      console.error('[deleteAccount] Failed to delete auth user:', deleteUserError.message);
      return jsonResponse({ error: true, reason: 'Failed to delete account' }, 500);
    }

    let leftoverTables: string[] = [];
    for (const table of USER_TABLES) {
      const { error } = await adminClient.from(table).delete().eq('user_id', user.id);
      if (error) {
        console.error(`[deleteAccount] Leftover rows in ${table}:`, error.message);
        leftoverTables.push(table);
      }
    }

    if (leftoverTables.length > 0) {
      // The account is gone; this is a data-retention problem to look at, not a failure
      // to report to the user, who can no longer sign in anyway.
      console.error('[deleteAccount] Account deleted with leftover rows in:', leftoverTables.join(', '));
      return jsonResponse({ deleted: true, leftoverTables });
    }

    return jsonResponse({ deleted: true });
  } catch (error) {
    console.error('[deleteAccount] Unexpected error:', error);
    return jsonResponse({ error: true, reason: 'Unexpected error' }, 500);
  }
});

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
