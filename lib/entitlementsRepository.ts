import { supabase } from './supabase';

/**
 * The entitlement queries, out of the hooks (#57): `entitlements.ts` owns the
 * session check, the dev override and what the answers mean; this module owns
 * what is asked of the database.
 *
 * The reads return null on error, exactly as the hooks treated a failed read
 * before the move: no subscription row the client can see means not Pro, and
 * an unreadable usage count means 0 used. The write throws, so the mutation
 * that owns it reports the failure (#101).
 */

export interface SubscriptionRow {
  status: string;
  expires_at: string | null;
}

export async function fetchSubscription(userId: string): Promise<SubscriptionRow | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('status, expires_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return data;
}

export async function fetchSmartPicksUsed(): Promise<number> {
  const { data, error } = await supabase.rpc('smart_picks_used');
  if (error || data == null) return 0;
  return Number(data);
}

export async function incrementSmartPicks(): Promise<void> {
  const { error } = await supabase.rpc('increment_smart_picks');
  if (error) throw new Error(error.message);
}
