import { useEffect, useState } from 'react';
import { View, Text, Platform, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import {
  parseAuthCallbackParams,
  isIdentityAlreadyLinkedError,
  markExistingAccountFallback,
  hasExistingAccountFallback,
  clearExistingAccountFallback,
  isSignInFlowActive,
} from '@/features/auth/signInScreen';
import { useTheme } from '@/lib/theme';
import { useTranslation } from '@/lib/i18n';
import { ThemedPressable } from '@/components/themedPressable';

const NATIVE_WAIT_MS = 4000;
const isSignedIn = (session: Session | null | undefined) => !!session && !session.user?.is_anonymous;

/**
 * Drops the OAuth query and hash from the address bar while staying on the same
 * path (#109). A web export served under a sub-path must not be rewritten to a
 * root-relative literal, or the user lands outside the app.
 */
function scrubAuthParamsFromUrl() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  // `pathname` is never empty in a browser (the minimum is "/"), so a fallback
  // literal here would only re-teach the root-relative path this avoids (#109).
  const path = window.location.pathname;
  // Pass the router's own history state through. Writing `null` drops it, and
  // expo-router's next sync then rebuilds the URL from its own location - which
  // puts the tokens straight back into the address bar (#109, #270).
  window.history.replaceState(window.history.state, '', path);
}

/**
 * Scrub, then scrub again once the router has had its turn. The router syncs
 * history on mount, so a single one-shot replace can be undone by a sync that
 * was already scheduled; the second pass runs after it.
 */
function useScrubOnMount() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    scrubAuthParamsFromUrl();
    const timer = setTimeout(scrubAuthParamsFromUrl, 0);
    return () => clearTimeout(timer);
  }, []);
}

/** Latest native deep link. getLinkingURL() is updated on Android warm resumes (onNewIntent). */
function latestNativeLinkingUrl(): string | null {
  try {
    return Linking.getLinkingURL?.() ?? null;
  } catch {
    return null;
  }
}

/**
 * Landing route after an OAuth redirect (web: /auth/callback#access_token=...,
 * native deep link: lotto://auth/callback#...).
 * Completes the Supabase session, then returns to the Profile tab.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  useScrubOnMount();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Every failure also drops code/tokens from the address bar and history (web).
  const setError = (message: string | null) => {
    if (message) scrubAuthParamsFromUrl();
    setErrorMessage(message);
  };
  const error = errorMessage;
  // Updates when a deep link arrives while the app is running (warm resume).
  const hookUrl = Linking.useURL();
  // Web reads window.location.href directly and never gets warm-resume deep links, but
  // useURL() still changes from null to the page URL right after mount. Depending on it
  // would re-run (and cancel) the effect mid-fallback, so ignore it on web.
  const nativeUrl = Platform.OS === 'web' ? null : hookUrl;

  useEffect(() => {
    let cancelled = false;
    const cleanups: Array<() => void> = [];

    const finish = () => {
      if (cancelled) return;
      clearExistingAccountFallback();
      // Drop tokens/code from the address bar and history; the router owns the
      // destination, so no path is written by hand here.
      scrubAuthParamsFromUrl();
      router.replace('/(tabs)/profile');
    };

    /** Resolves true once a non-anonymous session exists, or false after timeoutMs. */
    const waitForSignedIn = (timeoutMs: number, stopEarly?: () => boolean) =>
      new Promise<boolean>((resolve) => {
        let done = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let poll: ReturnType<typeof setInterval> | undefined;
        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
          if (isSignedIn(session)) settle(true);
        });
        const settle = (value: boolean) => {
          if (done) return;
          done = true;
          if (timer) clearTimeout(timer);
          if (poll) clearInterval(poll);
          data.subscription.unsubscribe();
          resolve(value);
        };
        cleanups.push(() => settle(false));
        timer = setTimeout(() => settle(false), timeoutMs);
        if (stopEarly) {
          poll = setInterval(() => {
            if (stopEarly()) {
              // Give a session write that just finished a moment to land.
              setTimeout(() => {
                supabase.auth.getSession().then(({ data: d }) => settle(isSignedIn(d.session)));
              }, 300);
            }
          }, 250);
        }
        supabase.auth.getSession().then(({ data: d }) => {
          if (isSignedIn(d.session)) settle(true);
        });
      });

    const currentSession = async () => (await supabase.auth.getSession()).data.session;

    // Supabase puts the error in error_description, error or error_code (#67). The
    // code is for detection; a person sees error_description, error or the
    // translated line - never the raw code (#67 review).
    const callbackError = (p: Record<string, string>) => p.error_description || p.error || p.error_code || null;
    const userMessage = (p: Record<string, string>) => p.error_description || p.error || t('auth.signInFailed');
    const settleIfSignedIn = async (): Promise<boolean> => {
      if (!isSignedIn(await currentSession())) return false;
      finish();
      return true;
    };

    /** Exchange code / set session from callback params. Returns an error message, if any. */
    const applyParams = async (params: Record<string, string>): Promise<string | null> => {
      if (params.code) {
        const { error: e } = await supabase.auth.exchangeCodeForSession(params.code);
        return e ? e.message : null;
      }
      if (params.access_token || params.refresh_token) {
        // Implicit-flow tokens in a callback are refused: only a PKCE code is accepted.
        return t('auth.signInFailed');
      }
      return null;
    };

    /** Returning user: the identity belongs to an existing account - sign into it (once). */
    const fallbackToExistingAccount = async (): Promise<void> => {
      // Web marks the guard when the redirect actually starts, so an interrupted
      // attempt does not make the next run think it already retried.
      if (Platform.OS !== 'web') markExistingAccountFallback();
      const redirectTo =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.origin + '/auth/callback'
          : Linking.createURL('auth/callback');
      const { data, error: e } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (cancelled) return;
      if (e || !data?.url) {
        setError(e?.message ?? t('auth.couldNotStart'));
        return;
      }
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        markExistingAccountFallback();
        window.location.assign(data.url);
        return;
      }
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (cancelled) return;
      if (result.type === 'success' && result.url) {
        const p = parseAuthCallbackParams(result.url);
        if (callbackError(p)) {
          // Same rule as above: never show the raw error code.
          setError(userMessage(p));
          return;
        }
        const err = await applyParams(p);
        if (await settleIfSignedIn()) return;
        if (err) {
          setError(err);
          return;
        }
      }
      if (await waitForSignedIn(NATIVE_WAIT_MS)) {
        finish();
        return;
      }
      if (!cancelled) setError(t('auth.signInFailed'));
    };

    (async () => {
      try {
        const isWeb = Platform.OS === 'web';
        let url: string;
        if (isWeb && typeof window !== 'undefined') {
          url = window.location.href;
        } else {
          url = hookUrl ?? latestNativeLinkingUrl() ?? (await Linking.getInitialURL()) ?? '';
        }
        const params = parseAuthCallbackParams(url);
        // Drop the tokens from the address bar as soon as they are read (#109).
        // Every branch below can return early - and one of them now does on the
        // bumped client - so a URL that is only scrubbed on the error path leaves
        // someone else's tokens sitting in the bar and in history.
        if (isWeb) scrubAuthParamsFromUrl();
        const paramError = callbackError(params);

        if (paramError && isIdentityAlreadyLinkedError(params)) {
          if (hasExistingAccountFallback()) {
            // Already retried once — don't loop.
            if (!cancelled) setError(userMessage(params));
            return;
          }
          if (!isWeb && isSignInFlowActive()) {
            // The sign-in screen owns the browser session and will retry itself.
            const ok = await waitForSignedIn(120000, () => !isSignInFlowActive());
            if (cancelled) return;
            if (ok || (await settleIfSignedIn())) return;
            if (!hasExistingAccountFallback()) {
              await fallbackToExistingAccount();
              return;
            }
            setError(userMessage(params));
            return;
          }
          await fallbackToExistingAccount();
          return;
        }

        if (paramError) {
          if (!cancelled) setError(userMessage(params));
          return;
        }

        // Another handler (the sign-in screen) may already be exchanging this code.
        const exchangeError = await applyParams(params);

        if (await settleIfSignedIn()) return;

        if (!isWeb) {
          // Warm resume: the URL may be unavailable here while the sign-in screen
          // is still exchanging the code / setting the session. Wait for it.
          if (await waitForSignedIn(NATIVE_WAIT_MS)) {
            finish();
            return;
          }
          if (cancelled) return;
        }
        if (!cancelled) setError(exchangeError ?? t('auth.signInFailed'));
      } catch {
        if (!cancelled) setError(t('auth.somethingWrong'));
      }
    })();

    return () => {
      cancelled = true;
      cleanups.forEach((c) => c());
    };
  }, [router, t, nativeUrl]);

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
