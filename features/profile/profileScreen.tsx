import { View, Text, Image, ScrollView, Pressable, Switch, ActivityIndicator, Platform, Linking } from 'react-native';
import { showAlert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { User, Bell, LogOut, Trash2, ChevronRight } from 'lucide-react-native';
import Constants from 'expo-constants';
import { useAuth } from '@/features/auth';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { ThemeToggle } from './themeToggle';
import { LanguageToggle } from './languageToggle';
import { useTranslation } from '@/lib/i18n';
import { useUIStore } from '@/features/ui/uiStore';
import { useSetStore } from '@/features/sets/setStore';
import { useFilterStore } from '@/features/sets/filterStore';
import { useBulkStore } from '@/features/sets/bulkStore';
import { queryClient, asyncStoragePersister } from '@/lib/queryClient';
import { registerForPushNotifications, unregisterPushNotifications } from '@/features/notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemedPressable } from '@/components/themedPressable';
import { refusalReason } from './functionRefusal';
import { useState } from 'react';
import { getGoogleProfile } from './googleProfile';

/** Wipe all locally stored user data (saved sets, filters, Pro flag, query cache). */
async function clearLocalUserData() {
  useSetStore.setState({ sets: [], pendingDeletes: [] });
  // The device's push token names an account that is no longer here; leaving it
  // behind lets a stale token outlive the account and be preferred later (#107).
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

const version = Constants.expoConfig?.version ?? '0.0.0';

/** Published bilingual privacy policy and terms site (public since 2026-12-22). */
export const PRIVACY_POLICY_URL = 'https://lotto-legal.apps.grok.bot/privacy';


function ProfileAvatar({ uri, color }: { uri: string | null; color: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const showPhoto = uri !== null && !failed;

  return (
    <>
      {(!showPhoto || !loaded) && <User size={19} color={color} strokeWidth={1.8} />}
      {showPhoto &&
        // React Native Web uses background images and does not apply a referrer policy.
        (Platform.OS === 'web' ? (
          <img
            src={uri}
            alt=""
            referrerPolicy="no-referrer"
            data-testid="profile-avatar"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            style={{
              position: 'absolute',
              top: 0,
              // rtl-allow -- avatar image fills its circle from the top-left corner, width 100%
              left: 0,
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              objectFit: 'cover',
              opacity: loaded ? 1 : 0,
            }}
          />
        ) : (
          <Image
            testID="profile-avatar"
            accessible={false}
            source={{ uri }}
            resizeMode="cover"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            style={{
              position: 'absolute',
              top: 0,
              start: 0,
              width: '100%',
              height: '100%',
              borderRadius: 21,
              opacity: loaded ? 1 : 0,
            }}
          />
        ))}
    </>
  );
}

export function ProfileScreen() {
  const { user, isLoading, isAnonymous } = useAuth();
  const { colors, resolvedScheme } = useTheme();
  const { t, language, isRTL } = useTranslation();
  const router = useRouter();
  const notificationsEnabled = useUIStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useUIStore((s) => s.setNotificationsEnabled);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const profile = getGoogleProfile(!isLoading && !isAnonymous ? user : null);
  // Web infers text direction from its content; native follows the root layout direction.
  const identityTextAlign =
    Platform.OS === 'web' ? (isRTL ? ('right' as const) : ('left' as const)) : undefined;

  const performDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      // The function deletes push_tokens too, but clearing this device's row first
      // stops its draw alerts even if the function fails partway (#107). If the
      // delete did not land, say so rather than leaving the toggle looking on.
      const tokenRemoved = await unregisterPushNotifications();
      const { data, error } = await supabase.functions.invoke<{ deleted?: boolean; reason?: string }>(
        'deleteAccount',
        { method: 'POST' },
      );
      if (error) {
        // A session open too long is refused (#46); say what to do about it.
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
        // The account is gone; the row may not be. The function deletes the
        // user's tokens, so this is a warning, not a failure.
        console.warn('[profile] This device push token may have outlived the deleted account.');
      }
      showAlert(t('profile.deleteAccountDoneTitle'), t('profile.deleteAccountDoneBody'));
    } catch {
      showAlert(t('common.error'), t('profile.deleteAccountFailed'));
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const confirmDeleteAccount = () => {
    // Step 1: explain what will be deleted.
    showAlert(t('profile.deleteAccount'), t('profile.deleteAccountBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.deleteAccountContinue'),
        style: 'destructive',
        // Step 2: final confirmation.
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={[]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Text
          style={{
            fontSize: 28,
            fontWeight: '600',
            letterSpacing: -0.6,
            color: colors.text,
            marginBottom: 24,
          }}
        >
          {t('profile.title')}
        </Text>

        {/* Account Card */}
        <View
          style={{
            borderRadius: 16,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 16,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: colors.surfaceSecondary,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                overflow: 'hidden',
              }}
            >
              <ProfileAvatar
                key={`${user?.id ?? ''}:${profile.avatarUrl ?? ''}`}
                uri={profile.avatarUrl}
                color={colors.text}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              {isLoading ? (
                <Text style={{ fontSize: 15, color: colors.textMuted }}>{t('profile.loading')}</Text>
              ) : isAnonymous ? (
                <>
                  <Text
                    style={{ fontSize: 15, fontWeight: '600', color: colors.text }}
                    accessibilityLabel={t('profile.guestA11y')}
                  >
                    {t('profile.guest')}
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 1 }}>
                    {t('profile.localOnly')}
                  </Text>
                </>
              ) : profile.name || user?.email ? (
                <>
                  <Text
                    numberOfLines={2}
                    style={{
                      fontSize: profile.name ? 17 : 15,
                      fontWeight: '600',
                      color: colors.text,
                      textAlign: identityTextAlign,
                    }}
                  >
                    {profile.name ?? user?.email}
                  </Text>
                  {profile.name && user?.email && profile.name !== user.email && (
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        color: colors.textMuted,
                        marginTop: 1,
                        textAlign: identityTextAlign,
                      }}
                    >
                      {user.email}
                    </Text>
                  )}
                  <Text
                    style={{
                      fontSize: 13,
                      color: colors.textSecondary,
                      marginTop: 1,
                      textAlign: identityTextAlign,
                    }}
                  >
                    {t('profile.cloudSync')}
                  </Text>
                </>
              ) : (
                <Text style={{ fontSize: 15, color: colors.textMuted }}>{t('profile.offline')}</Text>
              )}
            </View>
          </View>

          {isAnonymous && !isLoading && (
            <ThemedPressable
              accessibilityLabel={t('profile.signInSync')}
              accessibilityRole="button"
              onPress={() => router.push('/modal/signIn')}
              style={{
                marginTop: 14,
                paddingVertical: 11,
                paddingHorizontal: 14,
                borderRadius: 10,
                backgroundColor: colors.primary,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.primaryText }}>
                {t('profile.signInSync')}
              </Text>
              <ChevronRight
                size={15}
                color={colors.primaryText}
                style={isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
              />
            </ThemedPressable>
          )}

          {!isAnonymous && !isLoading && user && (
            <ThemedPressable
              onPress={() => {
                showAlert(
                  t('profile.signOut'),
                  t('profile.signOutBody'),
                  [
                    { text: t('common.cancel'), style: 'cancel' },
                    {
                      text: t('profile.signOut'),
                      style: 'destructive',
                      onPress: async () => {
                        // This device's push token is scoped to the current session, so
                        // remove it before signOut() clears that session (#107).
                        const tokenRemoved = await unregisterPushNotifications();
                        const { error } = await supabase.auth.signOut();
                        let offline = false;
                        if (error) {
                          // The server could not be reached (or refused). Drop this
                          // device's session instead of trapping the user in the
                          // account, but only wipe the device if that worked: if the
                          // local sign-out failed too, the session is still live and
                          // its data must stay (#107).
                          const local = await supabase.auth.signOut({ scope: 'local' });
                          offline = !local.error;
                          if (!offline) {
                            showAlert(t('common.error'), t('profile.signOutFailed'));
                            return;
                          }
                        }
                        // Don't leave this account's sets, filters, Pro flag or cached
                        // queries on the device for the next (anonymous or other) session.
                        await clearLocalUserData();
                        if (offline || !tokenRemoved) {
                          showAlert(t('common.error'), t('profile.signOutOffline'));
                        }
                      },
                    },
                  ],
                );
              }}
              accessibilityLabel={t('profile.signOutA11y')}
              accessibilityRole="button"
              style={{
                marginTop: 14,
                paddingVertical: 10,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.border,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <LogOut size={15} color={colors.danger} />
              <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '500' }}>
                {t('profile.signOut')}
              </Text>
            </ThemedPressable>
          )}
          {user && !isLoading && (
            <ThemedPressable
              onPress={confirmDeleteAccount}
              disabled={isDeletingAccount}
              accessibilityLabel={t('profile.deleteAccountA11y')}
              accessibilityRole="button"
              accessibilityState={{ disabled: isDeletingAccount, busy: isDeletingAccount }}
              style={{
                marginTop: 10,
                paddingVertical: 10,
                borderRadius: 10,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                opacity: isDeletingAccount ? 0.6 : 1,
              }}
            >
              {isDeletingAccount ? (
                <ActivityIndicator size="small" color={colors.danger} />
              ) : (
                <Trash2 size={15} color={colors.danger} />
              )}
              <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '500' }}>
                {isDeletingAccount ? t('profile.deletingAccount') : t('profile.deleteAccount')}
              </Text>
            </ThemedPressable>
          )}
        </View>

        {/* Appearance Section */}
        <Text
          style={{
            fontSize: 12,
            fontWeight: '600',
            letterSpacing: 0.6,
            textTransform: 'uppercase',
            color: colors.textMuted,
            marginTop: 28,
            marginBottom: 8,
            // rtl-allow -- RTL-aware: picks the physical side that is the text start
            ...(isRTL ? { marginRight: 4 } : { marginLeft: 4 }),
          }}
        >
          {t('profile.appearance')}
        </Text>
        <View
          style={{
            borderRadius: 16,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 16,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: '500', color: colors.text }}>
              {t('profile.theme')}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              {t(('theme.' + resolvedScheme) as 'theme.light' | 'theme.dark')}
            </Text>
          </View>
          <ThemeToggle />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 18,
              marginBottom: 12,
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: '500', color: colors.text }}>
              {t('profile.language')}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              {language === 'he' ? 'עברית' : 'English'}
            </Text>
          </View>
          <LanguageToggle />
        </View>

        {/* Preferences Section (push notifications are native-only) */}
        {Platform.OS !== 'web' && (
            <>
          <Text
            style={{
              fontSize: 12,
              fontWeight: '600',
              letterSpacing: 0.6,
              textTransform: 'uppercase',
              color: colors.textMuted,
              marginTop: 24,
              marginBottom: 8,
              // rtl-allow -- RTL-aware: picks the physical side that is the text start
              ...(isRTL ? { marginRight: 4 } : { marginLeft: 4 }),
            }}
          >
            {t('profile.preferences')}
          </Text>
          <View
            style={{
              borderRadius: 16,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: 16,
              paddingVertical: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                minHeight: 40,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Bell size={17} color={colors.textSecondary} strokeWidth={1.8} />
                <Text style={{ fontSize: 15, fontWeight: '500', color: colors.text }}>
                  {t('profile.notifications')}
                </Text>
              </View>
              <Switch
                value={notificationsEnabled}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.surface}
                onValueChange={async (value) => {
                  try {
                    if (value) {
                      const result = await registerForPushNotifications();
                      setNotificationsEnabled(result.granted);
                    } else {
                      await unregisterPushNotifications();
                      setNotificationsEnabled(false);
                    }
                  } catch {
                    showAlert(t('common.error'), t('profile.notificationsError'));
                  }
                }}
                accessibilityLabel={t('profile.toggleNotifications')}
              />
            </View>
          </View>
            </>
        )}

        {/* Legal disclaimer (#39): neutral; deliberately no "past draws don't affect odds" sentence. */}
        <View
          testID="profile-disclaimer"
          style={{
            marginTop: 24,
            borderRadius: 14,
            backgroundColor: colors.surfaceSecondary,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 14,
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Text
            style={{
              fontSize: 12,
              lineHeight: 18,
              color: colors.textMuted,
              textAlign: 'center',
            }}
            accessibilityLabel={t('profile.disclaimerA11y')}
          >
            {t('profile.disclaimer')}
          </Text>
          <Pressable
            onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}
            accessibilityRole="link"
            accessibilityLabel={t('profile.privacyPolicy')}
            hitSlop={8}
          >
            <Text style={{ fontSize: 12, lineHeight: 18, color: colors.textSecondary, textDecorationLine: 'underline' }}>
              {t('profile.privacyPolicy')}
            </Text>
          </Pressable>
        </View>

        {/* App Version */}
        <View style={{ marginTop: 20, alignItems: 'center' }}>
          <Text
            style={{
              fontSize: 12,
              color: colors.textMuted,
              fontVariant: ['tabular-nums'],
            }}
          >
            {t('profile.version', { version })}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
