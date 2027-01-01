import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { useSetStore } from '@/features/sets/setStore';
import { useMutationError } from './mutationError';
import type { TimeRange } from '@/features/analytics/types';

const FREE_SET_LIMIT = 10;
const FREE_SMART_PICKS_PER_WEEK = 3;
const FREE_TIME_RANGES: TimeRange[] = ['last_6_months', 'last_30_days'];
const ALL_TIME_RANGES: TimeRange[] = ['all_time', 'last_year', 'last_6_months', 'last_30_days'];

export interface Entitlements {
  isPro: boolean;
  canSaveSet: boolean;
  canSmartPick: boolean;
  smartPicksRemaining: number;
  smartPicksUsed: number;
  setCount: number;
  setLimit: number;
  allowedTimeRanges: TimeRange[];
  gateReason: string | null;
}

/** Pure computation of entitlements from resolved data. Exported for testing. */
export function computeEntitlements(
  isPro: boolean,
  smartPicksUsed: number,
  setCount: number,
): Entitlements {
  if (isPro) {
    return {
      isPro: true,
      canSaveSet: true,
      canSmartPick: true,
      smartPicksRemaining: Infinity,
      smartPicksUsed,
      setCount,
      setLimit: Infinity,
      allowedTimeRanges: ALL_TIME_RANGES,
      gateReason: null,
    };
  }

  const canSaveSet = setCount < FREE_SET_LIMIT;
  const canSmartPick = smartPicksUsed < FREE_SMART_PICKS_PER_WEEK;
  const smartPicksRemaining = Math.max(0, FREE_SMART_PICKS_PER_WEEK - smartPicksUsed);

  let gateReason: string | null = null;
  if (!canSaveSet) {
    gateReason = `${setCount}/${FREE_SET_LIMIT} sets saved — Upgrade for unlimited`;
  } else if (!canSmartPick) {
    gateReason = `${smartPicksUsed}/${FREE_SMART_PICKS_PER_WEEK} Expert Picks used this week`;
  }

  return {
    isPro,
    canSaveSet,
    canSmartPick,
    smartPicksRemaining,
    smartPicksUsed,
    setCount,
    setLimit: FREE_SET_LIMIT,
    allowedTimeRanges: FREE_TIME_RANGES,
    gateReason,
  };
}

function useSubscriptionStatus() {
  return useQuery<{ isPro: boolean }>({
    queryKey: ['subscription', 'status'],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) return { isPro: false };

      const { data, error } = await supabase
        .from('subscriptions')
        .select('status, expires_at')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (error || !data) return { isPro: false };

      if (data.status === 'active' || data.status === 'trial') {
        if (data.expires_at && new Date(data.expires_at) < new Date()) {
          return { isPro: false };
        }
        return { isPro: true };
      }
      return { isPro: false };
    },
    staleTime: 1000 * 60 * 5,
  });
}

function useSmartPickUsage() {
  return useQuery<{ used: number }>({
    // No week in the key: the server owns the week (#84), so a cached value and
    // the enforced cap can never be about different weeks.
    queryKey: ['usage', 'smartPicks'],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user?.id) return { used: 0 };

      const { data, error } = await supabase.rpc('smart_picks_used');
      if (error || data == null) return { used: 0 };
      return { used: Number(data) };
    },
    staleTime: 1000 * 60,
  });
}

/** Record one Expert Pick for the signed-in user in the server's current week.
 * Throws when the write fails, so the mutation that owns it reports the failure (#101). */
export async function recordSmartPickUsage(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user?.id) return;

  const { error } = await supabase.rpc('increment_smart_picks');
  if (error) throw new Error(error.message);
}

/**
 * Record an Expert Pick as a mutation (#101): the count is refetched once the write
 * settles, whatever the outcome, and a failure is reported through the shared surface
 * instead of a `console.warn` nobody reads.
 *
 * The returned function keeps the shape the generators already take, so a pick is
 * fire-and-forget from their point of view.
 */
export function useRecordSmartPick(): () => void {
  const queryClient = useQueryClient();
  const reportError = useMutationError();
  const mutation = useMutation({
    mutationFn: recordSmartPickUsage,
    onError: (error) => reportError('recordSmartPick', error),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['usage', 'smartPicks'] });
    },
  });
  const { mutate } = mutation;
  return useCallback(() => mutate(), [mutate]);
}

/**
 * The DEV Pro override stays on, but tests can switch it off to exercise Pro gating:
 * set EXPO_PUBLIC_DISABLE_DEV_PRO=1 at build time, or on web open ?devPro=0
 * (remembered in localStorage; ?devPro=1 turns it back on).
 */
export function isDevProOverrideDisabled(): boolean {
  if (process.env.EXPO_PUBLIC_DISABLE_DEV_PRO === '1') return true;
  if (typeof window !== 'undefined' && window.location) {
    try {
      const param = new URLSearchParams(window.location.search).get('devPro');
      if (param === '0') window.localStorage?.setItem('lotto-dev-pro-disabled', '1');
      if (param === '1') window.localStorage?.removeItem('lotto-dev-pro-disabled');
      return window.localStorage?.getItem('lotto-dev-pro-disabled') === '1';
    } catch {
      return false;
    }
  }
  return false;
}

/** Hook that resolves entitlements for the current user. */
export function useEntitlements(): Entitlements {
  const { data: subData } = useSubscriptionStatus();
  const { data: usageData } = useSmartPickUsage();
  const setCount = useSetStore((s) => s.sets.length);

  // Pro comes from the server's subscription row, never from anything persisted
  // on the device: a local flag could be edited to grant it (#38).
  //
  // The dev override is for development builds only. It used to be on in every
  // build, which meant a release build granted Pro to everyone and never read
  // the server row at all; a device could also set it. `__DEV__` is false in a
  // release bundle, so a shipped app always answers from the subscription.
  const devProOverride = __DEV__ && !isDevProOverrideDisabled();
  const isPro = devProOverride || (subData?.isPro ?? false);

  return computeEntitlements(
    isPro,
    usageData?.used ?? 0,
    setCount,
  );
}

export { FREE_SET_LIMIT, FREE_SMART_PICKS_PER_WEEK, FREE_TIME_RANGES, ALL_TIME_RANGES };
