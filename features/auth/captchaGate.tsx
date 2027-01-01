import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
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

export function CaptchaGate() {
  const [requestId, setRequestId] = useState<number | null>(() => pendingCaptchaRequestId());
  const hostRef = useRef<ElementRef<typeof View> | null>(null);

  useEffect(() => subscribeToCaptchaRequests(() => setRequestId(pendingCaptchaRequestId())), []);

  useEffect(() => {
    if (!captchaEnabled() || requestId === null) return;

    const node = hostRef.current as unknown as HTMLElement | null;
    if (!node) return;

    let cancelled = false;
    const report = (token: string | null) => {
      if (!cancelled) deliverCaptchaToken(requestId, token);
    };

    const renderWidget = () => {
      const turnstile = (window as unknown as { turnstile?: TurnstileApi }).turnstile;
      if (!turnstile) {
        report(null);
        return;
      }
      turnstile.render(node, {
        sitekey: turnstileSiteKey(),
        callback: (token: string) => report(token),
        'error-callback': () => report(null),
        'timeout-callback': () => report(null),
      });
    };

    if (document.getElementById(SCRIPT_ID)) {
      renderWidget();
    } else {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = renderWidget;
      script.onerror = () => report(null);
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [requestId]);

  if (!captchaEnabled() || requestId === null) return null;

  return <View ref={hostRef} testID="captcha-gate" />;
}

interface TurnstileApi {
  render: (node: HTMLElement, options: Record<string, unknown>) => void;
}
