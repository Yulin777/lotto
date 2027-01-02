import { supabase } from '@/lib/supabase';

/**
 * The push-token queries, out of the service (#57): the service owns
 * permissions, the remembered device token and failure reporting; this
 * module owns what is asked of the database.
 *
 * Both return the database error instead of throwing: supabase-js resolves
 * with { error } on a rejected write, and the service reports it with the
 * step that failed (#49, #320). Throwing here would lose the PostgrestError
 * code the report groups by.
 */

/**
 * Register this device's token through the RPC, not a table upsert: a device
 * token belongs to one account, and the function moves it off the previous
 * account (#49). A plain upsert fails on the unique index instead, and the
 * device silently stops getting pushes.
 */
export async function registerPushToken(
  token: string,
  platform: 'ios' | 'android',
): Promise<{ error: { message: string; code?: string } | null }> {
  const { error } = await supabase.rpc('lotto_register_push_token', {
    p_token: token,
    p_platform: platform,
  });
  return { error };
}

/**
 * Delete this device's row for the user. Returns how many rows were deleted:
 * a delete that matched nothing is not an error, so the count is the only
 * way to know the row is gone (#107).
 */
export async function deletePushToken(
  userId: string,
  token: string,
): Promise<{ deleted: number; error: { message: string; code?: string } | null }> {
  const { data, error } = await supabase
    .from('push_tokens')
    .delete()
    .eq('user_id', userId)
    .eq('token', token)
    .select('id');
  return { deleted: data?.length ?? 0, error };
}
