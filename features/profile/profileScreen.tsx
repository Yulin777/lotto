import { View, Text, ScrollView, Pressable, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { User, Bell, LogOut, ChevronRight } from 'lucide-react-native';
import Constants from 'expo-constants';
import { useAuth } from '@/features/auth';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { ThemeToggle } from './themeToggle';
import { LanguageToggle } from './languageToggle';
import { useTranslation } from '@/lib/i18n';
import { useUIStore } from '@/features/ui/uiStore';
import { registerForPushNotifications, unregisterPushNotifications } from '@/features/notifications';
import { ThemedPressable } from '@/components/themedPressable';

const version = Constants.expoConfig?.version ?? '0.0.0';


export function ProfileScreen() {
  const { user, isLoading, isAnonymous } = useAuth();
  const { colors, resolvedScheme } = useTheme();
  const { t, language, isRTL } = useTranslation();
  const router = useRouter();
  const notificationsEnabled = useUIStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useUIStore((s) => s.setNotificationsEnabled);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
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
              }}
            >
              <User size={19} color={colors.text} strokeWidth={1.8} />
            </View>
            <View style={{ flex: 1 }}>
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
              ) : user?.email ? (
                <>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                    {user.email}
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 1 }}>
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
                Alert.alert(
                  t('profile.signOut'),
                  t('profile.signOutBody'),
                  [
                    { text: t('common.cancel'), style: 'cancel' },
                    {
                      text: t('profile.signOut'),
                      style: 'destructive',
                      onPress: async () => {
                        try {
                          await supabase.auth.signOut();
                        } catch {
                          Alert.alert(t('common.error'), t('profile.signOutFailed'));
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
            marginLeft: 4,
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

        {/* Preferences Section */}
        <Text
          style={{
            fontSize: 12,
            fontWeight: '600',
            letterSpacing: 0.6,
            textTransform: 'uppercase',
            color: colors.textMuted,
            marginTop: 24,
            marginBottom: 8,
            marginLeft: 4,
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
                  Alert.alert(t('common.error'), t('profile.notificationsError'));
                }
              }}
              accessibilityLabel={t('profile.toggleNotifications')}
            />
          </View>
        </View>

        {/* Disclaimer */}
        <View
          style={{
            marginTop: 24,
            borderRadius: 14,
            backgroundColor: colors.surfaceSecondary,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 14,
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
