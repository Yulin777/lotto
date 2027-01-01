import { Platform } from 'react-native';
import { captchaEnabled } from './captcha';

/**
 * Content Security Policy for the web build (#48).
 *
 * The web build keeps the Supabase session (including the refresh token) in
 * localStorage, which an injected script could read. The web export uses
 * expo-router's "single" output, which ignores app/+html.tsx, so after
 * `expo export` scripts/injectWebCsp.mjs writes this policy into dist/index.html
 * as the first tag in <head>. That way it covers the whole document, unlike a
 * meta tag added later by the bundle. applyWebCsp() stays as a fallback for a
 * page that was exported without the tag.
 *
 * A response header from the host would be stronger still (it can also carry
 * frame-ancestors and reporting), so #48 stays open for that.
 * The host already sends `frame-ancestors 'self'` as a response header.
 *
 * - scripts only from this site;
 * - network calls only to this site and this app's Supabase project;
 * - images only from this site, data/blob URLs and Google profile photos;
 * - no plugins, no <base> override, no form posts.
 * Styles allow 'unsafe-inline' because the page has an inline reset style, the
 * app injects its theme CSS and react-native-web writes inline styles.
 */

/** This app's Supabase origin, or the Supabase wildcard if it is not configured. */
export function supabaseOrigin(url: string | undefined = process.env.EXPO_PUBLIC_SUPABASE_URL): string {
  try {
    return url ? new URL(url).origin : 'https://*.supabase.co';
  } catch {
    return 'https://*.supabase.co';
  }
}

/**
 * The Turnstile widget's origins, or an empty string when captcha is off (#49).
 * It needs three things the policy otherwise forbids: its script, its iframe, and
 * the call that redeems the challenge. Added only when a site key is configured,
 * so a build without captcha keeps the tighter policy.
 */
export function captchaCspOrigins(enabled: boolean = captchaEnabled()): string {
  return enabled ? ' https://challenges.cloudflare.com' : '';
}

export function buildWebCsp(origin: string = supabaseOrigin(), captcha: string = captchaCspOrigins()): string {
  const frameSrc = captcha ? 'frame-src https://challenges.cloudflare.com; ' : '';
  return (
    "default-src 'self'; script-src 'self'" + captcha + "; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob: https://*.googleusercontent.com; font-src 'self' data:; " +
    frameSrc +
    `connect-src 'self' ${origin}${captcha}; object-src 'none'; base-uri 'none'; form-action 'none'`
  );
}

export const WEB_CSP = buildWebCsp();

export function applyWebCsp(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  // The dev server (Metro) uses eval and websockets that this policy blocks.
  if (typeof __DEV__ !== 'undefined' && __DEV__) return;
  const existing = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
  if (existing) {
    if (existing.getAttribute('content') !== WEB_CSP && typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('[webCsp] existing CSP meta differs from WEB_CSP');
    }
    return;
  }
  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = WEB_CSP;
  document.head.prepend(meta);
}

applyWebCsp();
