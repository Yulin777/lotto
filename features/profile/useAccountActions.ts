import { useState } from 'react';
import { showAlert } from '@/lib/alert';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useSetStore } from '@/features/sets/setStore';
import { useFilterStore } from '@/features/sets/filterStore';
import { useBulkStore } from '@/features/sets/bulkStore';
import { useSubscriptionStore } from '@/features/subscription/subscriptionStore';
import { queryClient, asyncStoragePersister } from '@/lib/queryClient';
import { unregisterPushNotifications } from '@/features/notifications';

/**
 * Wipe all locally stored user data (saved sets, filters, Pro flag, query cache).
 * Used on sign-out and after an account deletion, so the next session on this
 * device never inherits the previous account's data.
 */
export async function clearLocalUserData(): Promise<void> {
  useSetStore.setState({ sets: [], pendingDeletes: [] });
  useFilterStore.getState().resetFilters();
  useBulkStore.getState().clear();
  useSubscriptionStore.getState().setPro(false);
  queryClient.clear();
  try {
    await asyncStoragePersister.removeClient();
  } catch {
    // Persisted cache removal is best-effort.
  }
}

/**
 * The destructive account actions behind the Profile screen: sign-out and the
 * two-step delete-account flow. Kept out of the screen so the flow can be tested
 * without rendering it (#96).
 */
export function useAccountActions() {
  const { t } = useTranslation();
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const performDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      const { data, error } = await supabase.functions.invoke<{ deleted?: boolean }>('deleteAccount', {
        method: 'POST',
      });
      if (error || !data?.deleted) {
        throw error ?? new Error('Account deletion failed');
      }
      await clearLocalUserData();
      try {
        await supabase.auth.signOut();
      } catch {
        // The server account is already gone; a stale local session will fail on next use.
      }
      showAlert(t('profile.deleteAccountDoneTitle'), t('profile.deleteAccountDoneBody'));
    } catch {
      showAlert(t('common.error'), t('profile.deleteAccountFailed'));
    } finally {
      setIsDeletingAccount(false);
    }
  };

  /** Step 1 explains what is deleted, step 2 is the final confirmation. */
  const confirmDeleteAccount = () => {
    showAlert(t('profile.deleteAccount'), t('profile.deleteAccountBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.deleteAccountContinue'),
        style: 'destructive',
        onPress: () =>
          showAlert(t('profile.deleteAccountConfirmTitle'), t('profile.deleteAccountConfirmBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('profile.deleteAccountConfirm'),
              style: 'destructive',
              onPress: () => {
                void performDeleteAccount();
              },
            },
          ]),
      },
    ]);
  };

  const signOut = async () => {
    try {
      // Remove this device's push token while the session still exists, so the
      // account that leaves stops getting draw alerts on this device.
      await unregisterPushNotifications();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch {
      showAlert(t('common.error'), t('profile.signOutFailed'));
      return;
    }
    // Don't leave this account's sets, filters, Pro flag or cached queries on the
    // device for the next (anonymous or other) session.
    await clearLocalUserData();
  };

  const confirmSignOut = () => {
    showAlert(t('profile.signOut'), t('profile.signOutBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.signOut'),
        style: 'destructive',
        onPress: () => {
          void signOut();
        },
      },
    ]);
  };

  return { isDeletingAccount, confirmDeleteAccount, confirmSignOut };
}
