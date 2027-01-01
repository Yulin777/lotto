import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ElementRef } from 'react';
import {
  captchaEnabled,
  deliverCaptchaToken,
  pendingCaptchaRequestId,
  subscribeToCaptchaRequests,
  turnstileSiteKey,
} from '@/lib/captcha';

/**
 * The web build renders the same widget into a DOM node (#49). `react-native-webview`
 * has no web implementation, so this is the platform counterpart to
 * `captchaGate.native.tsx`.
 */
const SCRIPT_ID = 'cf-turnstile-script';
const READY_POLL_MS = 100;

interface TurnstileApi {
  render: (node: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

function turnstileApi(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile;
}

export function CaptchaGate() {
  const [requestId, setRequestId] = useState<number | null>(() => pendingCaptchaRequestId());
  const hostRef = useRef<ElementRef<typeof View> | null>(null);

  useEffect(() => subscribeToCaptchaRequests(() => setRequestId(pendingCaptchaRequestId())), []);

  useEffect(() => {
    if (!captchaEnabled() || requestId === null) return;

    const node = hostRef.current as unknown as HTMLElement | null;
    if (!node) return;

    let cancelled = false;
    let poll: ReturnType<typeof setTimeout> | undefined;
    let widgetId: string | undefined;

    const report = (token: string | null) => {
      if (!cancelled) deliverCaptchaToken(requestId, token);
    };

    // The script may still be loading, or already be in the DOM from an earlier
    // request without having finished. Either way, wait for the API instead of
    // giving up: a blocked load is caught by the request's own timeout.
    const renderWhenReady = () => {
      if (cancelled) return;
      const turnstile = turnstileApi();
      if (!turnstile) {
        poll = setTimeout(renderWhenReady, READY_POLL_MS);
        return;
      }
      widgetId = turnstile.render(node, {
        sitekey: turnstileSiteKey(),
        callback: (token: string) => report(token),
        'error-callback': () => report(null),
        'timeout-callback': () => report(null),
      });
    };

    if (document.getElementById(SCRIPT_ID)) {
      renderWhenReady();
    } else {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = renderWhenReady;
      script.onerror = () => report(null);
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      if (poll) clearTimeout(poll);
      // Each request gets its own widget: a rendered one is single-use, and
      // leaving it in the DOM makes the next render collide with it.
      const turnstile = turnstileApi();
      if (turnstile && widgetId) {
        try {
          turnstile.remove(widgetId);
        } catch {
          // Already gone; nothing to clean up.
        }
      }
    };
  }, [requestId]);

  if (!captchaEnabled() || requestId === null) return null;

  // Same frame as the native gate: managed mode can show a checkbox, and a
  // zero-height host would hide it.
  return <View ref={hostRef} testID="captcha-gate" style={styles.frame} />;
}

const styles = StyleSheet.create({
  frame: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 96,
    alignItems: 'center',
    height: 78,
  },
});
