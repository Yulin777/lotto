import { Platform } from 'react-native';

/**
 * Content Security Policy for the web build (#48).
 *
 * The web build keeps the Supabase session (including the refresh token) in
 * localStorage, which an injected script could read. The web export uses
 * expo-router's "single" output, which ignores app/+html.tsx, so the policy is
 * added to <head> when the bundle starts instead of being written into the HTML.
 * It applies to everything loaded or injected after that point.
 *
 * - scripts only from this site;
 * - network calls only to this site and Supabase;
 * - no plugins, no <base> override, no form posts elsewhere.
 * Styles allow 'unsafe-inline' because the app injects its theme CSS and
 * react-native-web writes inline styles. The host already sends
 * `frame-ancestors 'self'` as a response header.
 */
export const WEB_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'";

export function applyWebCsp(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.querySelector('meta[http-equiv="Content-Security-Policy"]')) return;
  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = WEB_CSP;
  document.head.prepend(meta);
}

applyWebCsp();
