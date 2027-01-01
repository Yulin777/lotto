import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import {
  captchaEnabled,
  deliverCaptchaToken,
  pendingCaptchaRequestId,
  subscribeToCaptchaRequests,
  turnstileSiteKey,
} from '@/lib/captcha';

/**
 * Renders Cloudflare's Turnstile widget in a WebView for the one sign-in attempt
 * that needs a token, then reports the token back through `lib/captcha`.
 *
 * The widget is visible rather than hidden: the widget is in managed mode, so a
 * visitor Cloudflare considers risky gets a checkbox to tick, and a 1x1 hidden
 * view would leave them with a token that never arrives and an anonymous
 * sign-in that silently fails. For everyone else the frame stays blank for the
 * few hundred milliseconds the check takes.
 */
function widgetHtml(siteKey: string): string {
  return `<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
    <style>
      html, body { margin: 0; background: transparent; }
      #widget { display: flex; justify-content: center; }
    </style>
  </head>
  <body>
    <div id="widget"></div>
    <script>
      var done = false;
      function report(payload) {
        if (done) return;
        done = true;
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
      function render() {
        if (!window.turnstile) { setTimeout(render, 100); return; }
        window.turnstile.render('#widget', {
          sitekey: ${JSON.stringify(siteKey)},
          callback: function (token) { report({ type: 'token', token: token }); },
          'error-callback': function () { report({ type: 'error' }); },
          'timeout-callback': function () { report({ type: 'timeout' }); }
        });
      }
      render();
    </script>
  </body>
</html>`;
}

export function CaptchaGate() {
  const [requestId, setRequestId] = useState<number | null>(() => pendingCaptchaRequestId());

  useEffect(() => subscribeToCaptchaRequests(() => setRequestId(pendingCaptchaRequestId())), []);

  if (!captchaEnabled() || requestId === null) return null;

  return (
    <View style={styles.host} pointerEvents="box-none">
      <View style={styles.frame}>
        <WebView
          key={requestId}
          originWhitelist={['https://challenges.cloudflare.com']}
          source={{ html: widgetHtml(turnstileSiteKey()) }}
          javaScriptEnabled
          onMessage={(event) => {
            let payload: { type?: string; token?: string } = {};
            try {
              payload = JSON.parse(event.nativeEvent.data) as typeof payload;
            } catch {
              payload = {};
            }
            deliverCaptchaToken(requestId, payload.type === 'token' ? (payload.token ?? null) : null);
          }}
          onError={() => deliverCaptchaToken(requestId, null)}
          style={styles.webview}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 96,
    alignItems: 'center',
  },
  frame: {
    width: 320,
    height: 78,
    borderRadius: 12,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
