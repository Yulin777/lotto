import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase } from '@/lib/supabase';
import { useTranslation } from '@/lib/i18n';
import { useAuth } from './authProvider';
import {
  clearExistingAccountFallback,
  hasExistingAccountFallback,
  isIdentityAlreadyLinkedError,
  markExistingAccountFallback,
  parseAuthCallbackParams,
  setSignInFlowActive,
} from './signInFlow';

// Same module-level call the screen made before the split: it lets a native auth session
// that returned through a deep link be completed. It runs when the screen imports this hook.
WebBrowser.maybeCompleteAuthSession();

/**
 * What the Sign In screen does, kept out of its layout (#319).
 *
 * Moved out of signInScreen.tsx: the busy and error state, the effect that dismisses the
 * modal once the account is upgraded, and the provider sign-in flow itself. Nothing changed
 * in any of them. The screen keeps its theme, its router and its strings, calls this, and
 * renders.
 */
export function useSignInScreen() {
  const { isAnonymous } = useAuth();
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

        if (params.access_token || params.refresh_token) {
          // Implicit-flow tokens in a callback are refused: only a PKCE code is accepted.
          setError(t('auth.signInFailed'));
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

  return { isLoading, error, handleSignIn };
}
