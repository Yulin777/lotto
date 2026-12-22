import { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase } from '@/lib/supabase';
import { useAuth } from './authProvider';
import { useTheme } from '@/lib/theme';
import { ThemedPressable } from '@/components/themedPressable';

WebBrowser.maybeCompleteAuthSession();

/** Collect params from both the query string and the hash fragment of a URL. */
export function parseAuthCallbackParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const collect = (part: string) => {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const rawKey = eq === -1 ? pair : pair.slice(0, eq);
      const rawValue = eq === -1 ? '' : pair.slice(eq + 1);
      const decode = (s: string) => {
        try {
          return decodeURIComponent(s.replace(/\+/g, ' '));
        } catch {
          return s;
        }
      };
      params[decode(rawKey)] = decode(rawValue);
    }
  };

  const hashIndex = url.indexOf('#');
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf('?');
  if (queryIndex !== -1) collect(beforeHash.slice(queryIndex + 1));
  if (hash) collect(hash);
  return params;
}

export function SignInScreen() {
  const { isAnonymous } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wasAnonymous = useRef(isAnonymous);

  // Dismiss modal when auth upgrade completes (isAnonymous flips to false)
  useEffect(() => {
    if (wasAnonymous.current && !isAnonymous) {
      if (router.canDismiss()) {
        router.dismiss();
      }
    }
    wasAnonymous.current = isAnonymous;
  }, [isAnonymous, router]);

  const handleSignIn = useCallback(async (provider: 'google' | 'apple') => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      // e.g. exp://<tunnel-host>/--/auth/callback in Expo Go, lotto://auth/callback in a build
      const redirectTo = Linking.createURL('auth/callback');
      const options = { redirectTo, skipBrowserRedirect: true };

      const { data, error: oauthError } = isAnonymous
        ? // Upgrade anonymous user — preserves same auth.uid()
          await supabase.auth.linkIdentity({ provider, options })
        : // Fresh sign-in (shouldn't happen in normal flow)
          await supabase.auth.signInWithOAuth({ provider, options });

      if (oauthError) {
        setError(oauthError.message);
        return;
      }
      if (!data?.url) {
        setError('Could not start sign-in. Please try again.');
        return;
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success' || !result.url) {
        // User dismissed or cancelled — not an error
        return;
      }

      const params = parseAuthCallbackParams(result.url);
      if (params.error_description || params.error) {
        setError(params.error_description || params.error);
        return;
      }

      if (params.code) {
        // PKCE flow
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
        if (exchangeError) setError(exchangeError.message);
        return;
      }

      if (params.access_token && params.refresh_token) {
        // Implicit flow (supabase-js default)
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });
        if (sessionError) setError(sessionError.message);
        return;
      }

      // Fallback: refresh so authProvider picks up any linked identity
      await supabase.auth.refreshSession();
      // Modal dismisses via useEffect when auth state change fires (isAnonymous → false)
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [isAnonymous, isLoading]);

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
          Sign In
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
          Sign in to sync your sets across devices. Your existing data will be preserved.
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
          accessibilityLabel="Sign in with Google"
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
            Continue with Google
          </Text>
        </ThemedPressable>

        {/* Apple Sign In (iOS only) */}
        {Platform.OS === 'ios' && (
          <ThemedPressable
            onPress={() => handleSignIn('apple')}
            disabled={isLoading}
            accessibilityLabel="Sign in with Apple"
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
              Continue with Apple
            </Text>
          </ThemedPressable>
        )}

        {/* Cancel */}
        <ThemedPressable
          onPress={() => router.canDismiss() && router.dismiss()}
          accessibilityLabel="Cancel sign in"
          accessibilityRole="button"
          style={{ paddingVertical: 12, alignItems: 'center' }}
        >
          <Text style={{ fontSize: 15, color: colors.textMuted }}>
            Not now
          </Text>
        </ThemedPressable>
      </View>
    </SafeAreaView>
  );
}
