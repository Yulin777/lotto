import { useTranslation } from '@/lib/i18n';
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

type ErrorLike =
  | string
  | { code?: string | null; message?: string | null; error_code?: string | null; error_description?: string | null; error?: string | null }
  | Record<string, string>
  | null
  | undefined;

/**
 * True when an anonymous user tried to link a Google identity that already
 * belongs to an existing user (Supabase: error_code=identity_already_exists,
 * "Identity is already linked to another user").
 */
export function isIdentityAlreadyLinkedError(input: ErrorLike): boolean {
  if (!input) return false;
  const text =
    typeof input === 'string'
      ? input
      : Object.values(input)
          .filter((v): v is string => typeof v === 'string')
          .join(' ');
  const lower = text.toLowerCase();
  return (
    lower.includes('identity_already_exists') ||
    lower.includes('already linked') ||
    lower.includes('already exists')
  );
}

const FALLBACK_FLAG = 'lotto.oauth.existingAccountFallback';
let nativeFallbackFlag = false;

/** Marks that we already retried once via plain signInWithOAuth (prevents loops). */
export function markExistingAccountFallback(): void {
  nativeFallbackFlag = true;
  if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(FALLBACK_FLAG, '1');
    } catch {
      // ignore storage failures
    }
  }
}

export function hasExistingAccountFallback(): boolean {
  if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined') {
    try {
      return sessionStorage.getItem(FALLBACK_FLAG) === '1';
    } catch {
      return nativeFallbackFlag;
    }
  }
  return nativeFallbackFlag;
}

export function clearExistingAccountFallback(): void {
  nativeFallbackFlag = false;
  if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem(FALLBACK_FLAG);
    } catch {
      // ignore
    }
  }
}

/**
 * Native: who is allowed to start the existing-account fallback browser.
 * The sign-in screen claims it while its own auth session is open; otherwise
 * the /auth/callback route handles it (e.g. cold start from the deep link).
 */
let signInFlowActive = false;
export function setSignInFlowActive(active: boolean): void {
  signInFlowActive = active;
}
export function isSignInFlowActive(): boolean {
  return signInFlowActive;
}

export function SignInScreen() {
  const { isAnonymous } = useAuth();
  const { colors } = useTheme();
  const { t } = useTranslation();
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
      // Web: full-page redirect back to /auth/callback on the same origin (handled by app/auth/callback.tsx).
      // Native: e.g. exp://<tunnel-host>/--/auth/callback in Expo Go, lotto://auth/callback in a build.
      const isWeb = Platform.OS === 'web';
      const redirectTo = isWeb
        ? window.location.origin + '/auth/callback'
        : Linking.createURL('auth/callback');
      const options = { redirectTo, skipBrowserRedirect: true };

      clearExistingAccountFallback();

      let { data, error: oauthError } = isAnonymous
        ? // Upgrade anonymous user — preserves same auth.uid()
          await supabase.auth.linkIdentity({ provider, options })
        : // Fresh sign-in (shouldn't happen in normal flow)
          await supabase.auth.signInWithOAuth({ provider, options });

      // Returning user on a new device: the Google identity already belongs to an
      // existing account, so sign into that account instead of linking.
      if (oauthError && isAnonymous && isIdentityAlreadyLinkedError(oauthError)) {
        markExistingAccountFallback();
        ({ data, error: oauthError } = await supabase.auth.signInWithOAuth({ provider, options }));
      }

      if (oauthError) {
        setError(oauthError.message);
        return;
      }
      if (!data?.url) {
        setError(t('auth.couldNotStart'));
        return;
      }

      if (!isWeb) setSignInFlowActive(true);

      if (isWeb) {
        // Full-page redirect to Google (no popup, which mobile browsers block).
        window.location.assign(data.url);
        return;
      }

      // Native: allow one automatic retry as a plain sign-in when the callback
      // reports that the identity is already linked to an existing user.
      let authUrl: string = data.url;
      for (let attempt = 0; attempt < 2; attempt++) {
        const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectTo);
        if (result.type !== 'success' || !result.url) {
          // User dismissed or cancelled — not an error
          return;
        }

        const params = parseAuthCallbackParams(result.url);
        if (params.error_description || params.error || params.error_code) {
          if (attempt === 0 && isAnonymous && isIdentityAlreadyLinkedError(params) && !hasExistingAccountFallback()) {
            markExistingAccountFallback();
            const retry = await supabase.auth.signInWithOAuth({ provider, options });
            if (retry.error) {
              setError(retry.error.message);
              return;
            }
            if (!retry.data?.url) {
              setError(t('auth.couldNotStart'));
              return;
            }
            authUrl = retry.data.url;
            continue;
          }
          setError(params.error_description || params.error || params.error_code);
          return;
        }

        if (params.code) {
          // PKCE flow
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
          if (exchangeError) setError(exchangeError.message);
          else clearExistingAccountFallback();
          return;
        }

        if (params.access_token && params.refresh_token) {
          // Implicit flow (supabase-js default)
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: params.access_token,
            refresh_token: params.refresh_token,
          });
          if (sessionError) setError(sessionError.message);
          else clearExistingAccountFallback();
          return;
        }

        // Fallback: refresh so authProvider picks up any linked identity
        await supabase.auth.refreshSession();
        // Modal dismisses via useEffect when auth state change fires (isAnonymous → false)
        return;
      }
    } catch {
      setError(t('auth.somethingWrong'));
    } finally {
      setSignInFlowActive(false);
      setIsLoading(false);
    }
  }, [isAnonymous, isLoading, t]);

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
