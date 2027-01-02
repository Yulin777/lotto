import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { supabase } from '@/lib/supabase';

/**
 * The OAuth steps the sign-in screen and the callback route both take (#67).
 *
 * They were duplicated between useSignInScreen and useAuthCallback: building
 * the redirect, starting the provider flow, and applying the callback params
 * (PKCE exchange, implicit tokens refused). What differs stays with the
 * callers: linkIdentity for the anonymous upgrade, the existing-account
 * fallback guard, error wording, and navigation.
 */

/** Web: full-page redirect back to /auth/callback on the same origin.
 * Native: e.g. exp://<tunnel-host>/--/auth/callback in Expo Go,
 * lotto://auth/callback in a build. */
export function oauthRedirectTo(): string {
  return Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.origin + '/auth/callback'
    : Linking.createURL('auth/callback');
}

/** Start a plain provider sign-in; the caller opens or assigns the URL. */
export function startOAuthSignIn(provider: 'google' | 'apple', redirectTo: string) {
  return supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo, skipBrowserRedirect: true },
  });
}

export type ApplyAuthCallbackResult =
  | { kind: 'exchanged'; error: string | null }
  | { kind: 'refused'; error: string }
  | { kind: 'none'; error: null };

/**
 * Apply callback params: exchange a PKCE code, refuse implicit-flow tokens
 * (only a PKCE code is accepted), or do nothing when neither is present.
 * `refusedMessage` is the caller's translated line for the refused case.
 */
export async function applyAuthCallbackParams(
  params: Record<string, string>,
  refusedMessage: string,
): Promise<ApplyAuthCallbackResult> {
  if (params.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(params.code);
    return { kind: 'exchanged', error: error ? error.message : null };
  }
  if (params.access_token || params.refresh_token) {
    return { kind: 'refused', error: refusedMessage };
  }
  return { kind: 'none', error: null };
}
