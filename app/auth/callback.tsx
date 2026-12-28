import { useEffect, useState } from 'react';
import { View, Text, Platform, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { supabase } from '@/lib/supabase';
import { parseAuthCallbackParams } from '@/features/auth/signInScreen';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { ThemedPressable } from '@/components/themedPressable';

/**
 * Landing route after a web OAuth full-page redirect (e.g. /auth/callback#access_token=...).
 * Completes the Supabase session, then returns to the Profile tab.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const finish = () => {
      if (cancelled) return;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        // Drop tokens/code from the address bar and history.
        window.history.replaceState(null, '', '/profile');
      }
      router.replace('/(tabs)/profile');
    };

    (async () => {
      try {
        const url =
          Platform.OS === 'web' && typeof window !== 'undefined'
            ? window.location.href
            : ((await Linking.getInitialURL()) ?? '');
        const params = parseAuthCallbackParams(url);

        if (params.error_description || params.error) {
          if (!cancelled) setError(params.error_description || params.error);
          return;
        }

        let exchangeError: string | null = null;
        if (params.code) {
          const { error: e } = await supabase.auth.exchangeCodeForSession(params.code);
          if (e) exchangeError = e.message;
        } else if (params.access_token && params.refresh_token) {
          const { error: e } = await supabase.auth.setSession({
            access_token: params.access_token,
            refresh_token: params.refresh_token,
          });
          if (e) exchangeError = e.message;
        }

        // Also covers the case where the session was already established
        // (e.g. the URL params were consumed, or the user reloaded the page).
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session && !session.user?.is_anonymous) {
          finish();
          return;
        }
        if (!cancelled) setError(exchangeError ?? t('auth.signInFailed'));
      } catch {
        if (!cancelled) setError(t('auth.somethingWrong'));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router, t]);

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
          <ThemedPressable
            onPress={() => router.replace('/')}
            accessibilityRole="button"
            accessibilityLabel={t('notFound.goHome')}
            style={{
              backgroundColor: colors.primary,
              paddingHorizontal: 24,
              paddingVertical: 12,
              borderRadius: 12,
            }}
          >
            <Text style={{ color: colors.primaryText, fontSize: 15, fontWeight: '600' }}>
              {t('notFound.goHome')}
            </Text>
          </ThemedPressable>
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
