import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { telemetry } from '@/lib/telemetry';

/** The steps that can fail here, as a union so a typo cannot become a new Sentry group. */
type NotificationStep = 'push-token' | 'permission' | 'save-token' | 'remove-token';

/**
 * A failure the person never sees: notification registration happens behind a toggle and
 * a permission prompt, so in production these used to reach nothing but the console (#320).
 * They are captured with the step that failed, which is what makes one readable.
 */
function reportFailure(step: NotificationStep, error: unknown): void {
  // A PostgrestError is not an Error: wrapping it gives the report a title and keeps the
  // grouping stable across the two shapes this path can produce.
  const reported = error instanceof Error ? error : new Error(String((error as { message?: string })?.message ?? error));
  // A PostgrestError also carries the database code; without it every rejected
  // save groups by message alone and an RLS rejection reads like a missing
  // function (#338 review).
  const code = (error as { code?: unknown })?.code;
  telemetry.captureError(reported, {
    tags: { feature: 'notifications', step, ...(typeof code === 'string' && code ? { code } : {}) },
  });
}

/** Key under which this device's own Expo push token is kept (#107). */
const DEVICE_TOKEN_KEY = 'lotto.pushToken';

/** This device's Expo push token, or null when it cannot be resolved (web, a
 *  simulator, or Expo Go on Android). */
async function currentDeviceToken(): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) return null;
  // Remote push tokens are unavailable in Expo Go on Android (SDK 53+)
  if (Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return null;
  }
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    return data ?? null;
  } catch (err) {
    reportFailure('push-token', err);
    return null;
  }
}

/** Remember the token this device registered, so sign-out can delete exactly
 *  this device's row instead of every device on the account (#107). */
async function rememberDeviceToken(token: string): Promise<void> {
  try {
    await AsyncStorage.setItem(DEVICE_TOKEN_KEY, token);
  } catch {
    // Only used to narrow the delete on sign-out; never fail registration.
  }
}

async function rememberedDeviceToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(DEVICE_TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Register for push notifications and save token to Supabase */
export async function registerForPushNotifications(): Promise<{ granted: boolean; token?: string }> {
  // Web push requires VAPID keys and isn't needed for this app
  if (Platform.OS === 'web' || !Device.isDevice) {
    return { granted: false };
  }

  let finalStatus: string;
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
  } catch (err) {
    reportFailure('permission', err);
    return { granted: false };
  }

  if (finalStatus !== 'granted') {
    return { granted: false };
  }

  // Remote push tokens are unavailable in Expo Go on Android (SDK 53+)
  const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  if (Platform.OS === 'android' && isExpoGo) {
    return { granted: true };
  }

  const token = await currentDeviceToken();
  if (!token) return { granted: true };
  await rememberDeviceToken(token);
  const platform = Platform.OS as 'ios' | 'android';

  // Save to Supabase (best-effort; never fail permission grant on transient network error).
  // Through the RPC, not a table upsert: a device token belongs to one account, and the
  // function moves it off the previous account (#49). A plain upsert fails on the unique
  // index instead, and the device silently stops getting pushes.
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user?.id) {
      // supabase-js resolves with { error } instead of throwing, so the catch below never sees
      // a missing function or a rejected insert: the one failure this path exists for would be
      // the one that says nothing (#49 review).
      const { error } = await supabase.rpc('lotto_register_push_token', { p_token: token, p_platform: platform });
      if (error) reportFailure('save-token', error);
    }
  } catch (err) {
    reportFailure('save-token', err);
  }

  return { granted: true, token };
}

/** Remove this device's push token for the signed-in user.
 *
 * Deletes this device's row only: signing out on one phone must not stop draw
 * alerts on the account's other devices. The row is scoped to the current
 * session's user, so this has to run before `signOut()`.
 *
 * Returns false when the delete failed (offline, or rejected), so the caller can
 * warn that this account's draw alerts may keep arriving. */
export async function unregisterPushNotifications(): Promise<boolean> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const remembered = await rememberedDeviceToken();
    // No session means the row cannot be named at all, so nothing was deleted.
    // Reporting success here is what leaves the old account's alerts arriving on
    // a signed-out device (#107).
    if (!session?.user?.id) return remembered === null;

    // Installs that registered before the token was remembered fall back to the
    // token this device would register now; without one there is no row to name.
    const token = remembered ?? (await currentDeviceToken());
    if (!token) return false;

    // `select()` returns the deleted rows: a delete that matched nothing is not
    // an error, so the row count is the only way to know it is gone.
    const { data, error } = await supabase
      .from('push_tokens')
      .delete()
      .eq('user_id', session.user.id)
      .eq('token', token)
      .select('id');
    if (error) {
      reportFailure('remove-token', error);
      return false;
    }
    if (!data || data.length === 0) {
      console.warn('[notifications] No push token row matched this device; it may already be gone.');
      return false;
    }
    // This device no longer has an account here, so it should not keep naming it.
    await AsyncStorage.removeItem(DEVICE_TOKEN_KEY).catch(() => {});
    return true;
  } catch (err) {
    reportFailure('remove-token', err);
    return false;
  }
}

/** Check current notification permission status */
export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status;
  } catch {
    return 'undetermined';
  }
}
