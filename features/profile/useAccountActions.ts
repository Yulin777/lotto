import { useRef, useState } from 'react';
import { showAlert } from '@/lib/alert';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useSetStore } from '@/features/sets/setStore';
import { useFilterStore } from '@/features/sets/filterStore';
import { useBulkStore } from '@/features/sets/bulkStore';
import { queryClient, asyncStoragePersister } from '@/lib/queryClient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { unregisterPushNotifications } from '@/features/notifications';
import { refusalReason } from './functionRefusal';

/**
 * Wipe all locally stored user data (saved sets, filters, query cache). Pro is server-derived (#122); nothing about it is stored on the device.
 * Used on sign-out and after an account deletion, so the next session on this
 * device never inherits the previous account's data.
 */
export async function clearLocalUserData(): Promise<void> {
  useSetStore.setState({ sets: [], pendingDeletes: [] });
  // The device's push token names an account that is no longer here (#107).
  try {
    await AsyncStorage.removeItem('lotto.pushToken');
  } catch {
    // Best effort: the token row is already gone server-side.
  }
  useFilterStore.getState().resetFilters();
  useBulkStore.getState().clear();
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
  const deleteInFlight = useRef(false);

  const performDeleteAccount = async () => {
    // Re-entry guard: a double-press must not invoke deleteAccount twice.
    if (deleteInFlight.current) return;
    deleteInFlight.current = true;
    setIsDeletingAccount(true);
    try {
      // Clearing this device's token row first stops its draw alerts even if
      // the function fails partway (#107).
      const tokenRemoved = await unregisterPushNotifications();
      const { data, error } = await supabase.functions.invoke<{ deleted?: boolean }>('deleteAccount', {
        method: 'POST',
      });
      if (error) {
        // A session open too long is refused (#46); say what to do about it
        // instead of a generic failure.
        if ((await refusalReason(error)) === 'Fresh sign-in required') {
          showAlert(t('profile.deleteAccountFreshSignInTitle'), t('profile.deleteAccountFreshSignInBody'));
          return;
        }
        throw error;
      }
      if (!data?.deleted) throw new Error('Account deletion failed');
      await clearLocalUserData();
      try {
        await supabase.auth.signOut();
      } catch {
        // The server account is already gone; a stale local session will fail on next use.
      }
      if (!tokenRemoved) {
        console.warn('[profile] This device push token may have outlived the deleted account.');
      }
      showAlert(t('profile.deleteAccountDoneTitle'), t('profile.deleteAccountDoneBody'));
    } catch {
      showAlert(t('common.error'), t('profile.deleteAccountFailed'));
    } finally {
      deleteInFlight.current = false;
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
    // This device's push token is scoped to the current session, so remove
    // it before signOut() clears that session (#107).
    const tokenRemoved = await unregisterPushNotifications();
    const { error } = await supabase.auth.signOut();
    let offline = false;
    if (error) {
      // Server unreachable/refused: drop this device's session instead of
      // trapping the user, but only wipe if that worked (#107).
      const local = await supabase.auth.signOut({ scope: 'local' });
      offline = !local.error;
      if (!offline) {
        showAlert(t('common.error'), t('profile.signOutFailed'));
        return;
      }
    }
    await clearLocalUserData();
    if (offline || !tokenRemoved) {
      showAlert(t('common.error'), t('profile.signOutOffline'));
    }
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
