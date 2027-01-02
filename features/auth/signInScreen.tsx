import { View, Text, Platform } from 'react-native';
import { useTranslation } from '@/lib/i18n';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';
import { useSignInScreen } from './useSignInScreen';

// Re-exported, not just imported: app/auth/callback.tsx takes these helpers from this path,
// and loading this module is also what runs WebBrowser.maybeCompleteAuthSession() for that
// route. Point the callback at ./signInFlow directly and the auth-session completion stops
// happening there, silently (#319 review).
export {
  parseAuthCallbackParams,
  isIdentityAlreadyLinkedError,
  markExistingAccountFallback,
  hasExistingAccountFallback,
  clearExistingAccountFallback,
  setSignInFlowActive,
  isSignInFlowActive,
} from './signInFlow';

export function SignInScreen() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { isLoading, error, handleSignIn } = useSignInScreen();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View style={{ flex: 1, paddingHorizontal: 24, justifyContent: 'center' }}>
        {/* Header */}
        <Text
          style={{
            fontSize: 26,
            fontWeight: '600',
            letterSpacing: -0.5,
            color: colors.text,
            textAlign: 'center',
            marginBottom: 8,
          }}
        >
          {t('auth.signIn')}
        </Text>
        <Text
          style={{
            fontSize: 15,
            lineHeight: 21,
            color: colors.textSecondary,
            textAlign: 'center',
            marginBottom: 32,
          }}
        >
          {t('auth.subtitle')}
        </Text>

        {/* Error */}
        {error && (
          <View
            style={{
              backgroundColor: colors.surfaceSecondary,
              borderWidth: 1,
              borderColor: colors.danger,
              borderRadius: 10,
              padding: 12,
              marginBottom: 16,
            }}
          >
            <Text style={{ color: colors.danger, fontSize: 14, textAlign: 'center' }}>
              {error}
            </Text>
          </View>
        )}

        {/* Google Sign In */}
        <ThemedPressable
          onPress={() => handleSignIn('google')}
          disabled={isLoading}
          accessibilityLabel={t('auth.googleA11y')}
          accessibilityRole="button"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 14,
            marginBottom: 12,
            borderRadius: 12,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            opacity: isLoading ? 0.5 : 1,
            minHeight: 52,
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
            {t('auth.google')}
          </Text>
        </ThemedPressable>

        {/* Apple Sign In (iOS only) */}
        {Platform.OS === 'ios' && (
          <ThemedPressable
            onPress={() => handleSignIn('apple')}
            disabled={isLoading}
            accessibilityLabel={t('auth.appleA11y')}
            accessibilityRole="button"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 14,
              marginBottom: 12,
              backgroundColor: colors.primary,
              borderRadius: 12,
              opacity: isLoading ? 0.5 : 1,
              minHeight: 52,
            }}
          >
            <Text style={{ color: colors.primaryText, fontSize: 15, fontWeight: '600' }}>
              {t('auth.apple')}
            </Text>
          </ThemedPressable>
        )}

        {/* Cancel */}
        <ThemedPressable
          onPress={() => router.canDismiss() && router.dismiss()}
          accessibilityLabel={t('auth.cancelA11y')}
          accessibilityRole="button"
          style={{ paddingVertical: 12, alignItems: 'center' }}
        >
          <Text style={{ fontSize: 15, color: colors.textMuted }}>
            {t('auth.notNow')}
          </Text>
        </ThemedPressable>
      </View>
    </SafeAreaView>
  );
}
