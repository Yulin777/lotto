import { useRef, useState } from 'react';
import { showAlert } from '@/lib/alert';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useSetStore } from '@/features/sets/setStore';
import { useFilterStore } from '@/features/sets/filterStore';
import { useBulkStore } from '@/features/sets/bulkStore';
import { queryClient, asyncStoragePersister } from '@/lib/queryClient';
import { telemetry } from '@/lib/telemetry';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerForPushNotifications, unregisterPushNotifications } from '@/features/notifications';
import { router } from 'expo-router';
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
        // A session open too long is refused (#46). Say what to do about it, and
        // make it doable: sign out and go to the sign-in screen, which records a
        // new sign-in the server will accept (#46 review).
        if ((await refusalReason(error)) === 'Fresh sign-in required') {
          // The token was removed above to stop alerts even if the function failed
          // partway. The account is still here, so put it back (#46 review).
          if (tokenRemoved) {
            const restored = await registerForPushNotifications().catch(() => undefined);
            // Best effort, and now visibly so: permission can have been revoked, or
            // the save can fail inside the service. Say it rather than implying the
            // token is back (#46 review).
            if (!restored?.granted) {
              // No capture here (#363 review): registerForPushNotifications already
              // captures its real failures, and granted:false also means the person
              // denied permission, which is a choice, not a failure.
              console.warn('[profile] The push token could not be restored; alerts stay off until the toggle is used.');
            }
          }
          showAlert(t('profile.deleteAccountFreshSignInTitle'), t('profile.deleteAccountFreshSignInBody'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('profile.deleteAccountFreshSignInAction'),
              onPress: () => {
                void signInAgain();
              },
            },
          ]);
          return;
        }
        throw error;
      }
      if (!data?.deleted) throw new Error('Account deletion failed');
      await clearLocalUserData();
      // Local scope on purpose: the server account was just deleted, so a
      // server-side sign-out can only be rejected, and since 2.119 that leaves
      // the local session in place - no SIGNED_OUT, no re-anonymisation, and the
      // device stays signed in as a deleted account until the token expires.
      // Local scope never calls the server and always clears.
      await supabase.auth.signOut({ scope: 'local' });
      if (!tokenRemoved) {
        console.warn('[profile] This device push token may have outlived the deleted account.');
        telemetry.captureError(
          new Error('Push token may have outlived the deleted account'),
          { tags: { mutation: 'removePushTokenOnDelete' } },
        );
      }
      showAlert(t('profile.deleteAccountDoneTitle'), t('profile.deleteAccountDoneBody'));
    } catch (error) {
      // The one destructive flow in the app: when it fails, the person gets a generic
      // alert, so the error has to reach telemetry or nobody can ever learn why (#315).
      // The alert text stays as it is: it is the user's, not the log's. The tag is
      // `mutation`, the same key lib/mutationError.ts uses, so Sentry groups the two
      // paths together instead of splitting one idea across two tag names (#315 review).
      telemetry.captureError(error, { tags: { mutation: 'deleteAccount' } });
      showAlert(t('common.error'), t('profile.deleteAccountFailed'));
    } finally {
      deleteInFlight.current = false;
      setIsDeletingAccount(false);
    }
  };

  /**
   * The re-authentication the refusal asks for: drop the current session and send
   * the user to the sign-in screen, so the next attempt carries a fresh sign-in.
   */
  const signInAgain = async () => {
    // The same teardown as signOut (#46 review). The token row names the account
    // that was about to be deleted, and this device must not carry that account's
    // sets and filters into whoever signs in next - on a shared device that would
    // be a different person. Nothing is lost for the same user: the sets live on
    // the server and come back with the next sync.
    await unregisterPushNotifications().catch(() => undefined);

    const { error } = await supabase.auth.signOut();
    if (error) {
      // Offline, or the server could not be reached. Drop the local session anyway,
      // which is what the normal sign-out does, so the sign-in screen does not find
      // a signed-in user and take the other branch (#46 review).
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }

    await clearLocalUserData();
    router.replace('/modal/signIn');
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
