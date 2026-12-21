import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';

/** Register for push notifications and save token to Supabase */
export async function registerForPushNotifications(): Promise<{ granted: boolean; token?: string }> {
  // Web push requires VAPID keys and isn't needed for this app
  if (Platform.OS === 'web' || !Device.isDevice) {
    return { granted: false };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return { granted: false };
  }

  // Remote push tokens are unavailable in Expo Go on Android (SDK 53+)
  const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  if (Platform.OS === 'android' && isExpoGo) {
    return { granted: true };
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  let token: string;
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    token = tokenData.data;
  } catch (err) {
    console.warn('[notifications] Unable to fetch Expo push token:', err);
    return { granted: true };
  }
  const platform = Platform.OS as 'ios' | 'android';

  // Save to Supabase
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user?.id) {
    await supabase
      .from('push_tokens')
      .upsert(
        { user_id: session.user.id, token, platform },
        { onConflict: 'user_id,token' },
      );
  }

  return { granted: true, token };
}

/** Remove all push tokens for the current user */
export async function unregisterPushNotifications(): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user?.id) return;

  await supabase
    .from('push_tokens')
    .delete()
    .eq('user_id', session.user.id);
}

/** Check current notification permission status */
export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}
