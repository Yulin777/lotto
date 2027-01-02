import { View, Text, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/design-system';
import { useAuthCallback } from '@/features/auth/useAuthCallback';

/**
 * Landing route after an OAuth redirect (web: /auth/callback#access_token=...,
 * native deep link: lotto://auth/callback#...).
 * Completes the Supabase session, then returns to the Profile tab.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { error } = useAuthCallback();

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: colors.bg,
      }}
    >
      {error ? (
        <>
          <Text
            style={{
              fontSize: 18,
              fontWeight: '600',
              color: colors.text,
              textAlign: 'center',
              marginBottom: 8,
            }}
          >
            {t('auth.signInFailed')}
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: colors.danger,
              textAlign: 'center',
              marginBottom: 20,
            }}
          >
            {error}
          </Text>
          {/* The DS button, not a local copy of one: the fill, radius, padding and
              label tone have one owner (#322, finding 6). */}
          <Button
            variant="primary"
            onPress={() => router.replace('/')}
            accessibilityLabel={t('notFound.goHome')}
          >
            {t('notFound.goHome')}
          </Button>
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.accent} />
          <Text style={{ marginTop: 12, fontSize: 15, color: colors.textSecondary }}>
            {t('auth.completingSignIn')}
          </Text>
        </>
      )}
    </View>
  );
}
