import { View, Text, ScrollView, Pressable, Alert, useColorScheme, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { User, Bell, LogOut } from 'lucide-react-native';
import Constants from 'expo-constants';
import { useAuth } from '@/features/auth';
import { supabase } from '@/lib/supabase';
import { C } from '@/constants/Colors';
import { ThemeToggle } from './themeToggle';
import { useUIStore } from '@/features/ui/uiStore';
import { registerForPushNotifications, unregisterPushNotifications } from '@/features/notifications';

const version = Constants.expoConfig?.version ?? '0.0.0';

const DISCLAIMER =
  'This app does not sell lottery tickets or facilitate gambling. It is a personal analytics and set management tool.';

export function ProfileScreen() {
  const { user, isLoading, isAnonymous } = useAuth();
  const isDark = useColorScheme() === 'dark';
  const router = useRouter();
  const notificationsEnabled = useUIStore((s) => s.notificationsEnabled);
  const setNotificationsEnabled = useUIStore((s) => s.setNotificationsEnabled);

  return (
    <SafeAreaView className="flex-1 bg-bg dark:bg-bg-dark" edges={['top']}>
      <ScrollView className="flex-1 p-screenPadding pb-12">
        {/* Header */}
        <Text className="text-heading text-text dark:text-text-dark mb-sectionGap">
          Profile
        </Text>

        {/* Auth Status Card */}
        <View className="rounded-md bg-surface dark:bg-surface-dark p-cardPadding">
          <View className="flex-row items-center gap-cardGap">
            <View className="w-10 h-10 rounded-full bg-primary-light dark:bg-primary-light-dark items-center justify-center">
              <User size={20} color={isDark ? C.primaryDark : C.primary} />
            </View>
            <View className="flex-1">
              {isLoading ? (
                <Text className="text-body text-textMuted dark:text-textMuted-dark">
                  Loading...
                </Text>
              ) : isAnonymous ? (
                <Text
                  className="text-body font-semibold text-text dark:text-text-dark"
                  accessibilityLabel="You are using the app as a guest"
                >
                  Guest account
                </Text>
              ) : user?.email ? (
                <Text className="text-body font-semibold text-text dark:text-text-dark">
                  {user.email}
                </Text>
              ) : (
                <Text className="text-body text-textMuted dark:text-textMuted-dark">
                  Offline mode
                </Text>
              )}
            </View>
          </View>

          {/* Sign in — Epic 8 */}
          {isAnonymous && !isLoading && (
            <Pressable
              className="mt-cardGap py-2 items-center rounded-sm border border-border dark:border-border-dark bg-surface dark:bg-surface-dark"
              accessibilityLabel="Sign in to sync across devices"
              accessibilityRole="button"
              onPress={() => router.push('/modal/signIn')}
              style={{ minHeight: 44 }}
            >
              <Text className="text-bodySmall text-textSecondary dark:text-textSecondary-dark">
                Sign in to sync across devices
              </Text>
            </Pressable>
          )}

          {/* Sign out */}
          {!isAnonymous && !isLoading && user && (
            <Pressable
              onPress={() => {
                Alert.alert(
                  'Sign Out',
                  'Signing out will disconnect your cloud data. Your local sets will be kept but won\'t sync until you sign in again.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Sign Out',
                      style: 'destructive',
                      onPress: async () => {
                        try {
                          await supabase.auth.signOut();
                          // AuthProvider will detect the state change and re-init anonymous
                        } catch {
                          Alert.alert('Error', 'Failed to sign out. Please try again.');
                        }
                      },
                    },
                  ],
                );
              }}
              accessibilityLabel="Sign out"
              accessibilityRole="button"
              className="mt-3 py-2 items-center flex-row justify-center gap-2"
              style={{ minHeight: 44 }}
            >
              <LogOut size={16} color="#DC2626" />
              <Text style={{ color: '#DC2626', fontSize: 14 }}>
                Sign Out
              </Text>
            </Pressable>
          )}
        </View>

        {/* Settings Card */}
        <View className="mt-sectionGap rounded-md bg-surface dark:bg-surface-dark p-cardPadding">
          <Text className="text-subheading text-text dark:text-text-dark mb-cardGap">
            Settings
          </Text>

          {/* Theme Row */}
          <View className="mb-cardGap">
            <Text className="text-bodySmall text-textSecondary dark:text-textSecondary-dark mb-2">
              Appearance
            </Text>
            <ThemeToggle />
          </View>

          {/* Notifications Toggle */}
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <Bell size={16} color={isDark ? C.textMuted : C.textSecondary} />
              <Text className="text-body text-text dark:text-text-dark">
                Notifications
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={async (value) => {
                if (value) {
                  const result = await registerForPushNotifications();
                  setNotificationsEnabled(result.granted);
                } else {
                  await unregisterPushNotifications();
                  setNotificationsEnabled(false);
                }
              }}
              accessibilityLabel="Toggle notifications"
            />
          </View>
        </View>

        {/* App Version */}
        <View className="mt-sectionGap items-center">
          <Text className="text-bodySmall text-textMuted dark:text-textMuted-dark">
            Version {version}
          </Text>
        </View>

        {/* Disclaimer */}
        <View className="mt-sectionGap rounded-md bg-surface dark:bg-surface-dark p-cardPadding">
          <Text
            className="text-bodySmall text-textMuted dark:text-textMuted-dark text-center"
            accessibilityLabel="Important disclaimer about this app"
          >
            {DISCLAIMER}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
