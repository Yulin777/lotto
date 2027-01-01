# Anonymous sign-in captcha: Turnstile in a WebView, behind a config flag (#49)

Supabase's CAPTCHA protection rejects an anonymous sign-in that arrives
without a token once it is switched on. The app signs in anonymously on
first launch, after a failed session restore, and after a deliberate
sign-out, so all three paths need a token.

## The shape

`lib/captcha.ts` is the seam: `requestCaptchaToken()` returns a promise
the auth provider awaits, and the widget answers it through
`deliverCaptchaToken()`. `features/auth/captchaGate.tsx` (web) and
`captchaGate.native.tsx` (iOS/Android) are the two platform
implementations, mounted once inside `Providers`.

**Inert until `EXPO_PUBLIC_TURNSTILE_SITE_KEY` is set.** With no site
key, `requestCaptchaToken()` resolves to null immediately, no gate
renders, and `signInAnonymously()` is called exactly as before. That is
what lets the app ship ahead of the dashboard toggle: the build that
carries this change is safe to release while CAPTCHA protection is still
off, and the toggle flips afterwards, never the other way round.

## Decisions worth recording

**A WebView, not a native SDK.** Turnstile's mobile SDKs are two native
modules plus a config plugin for one boolean. `react-native-webview` is
Expo-supported and SDK-pinned (14.0.1 in `expo/bundledNativeModules.json`
for SDK 58), so `npx expo install` keeps it on the version the SDK owns.
The web build has no `react-native-webview`, hence the second
implementation: it injects the same script and renders into a DOM node.

**A token per attempt, never cached.** Turnstile tokens are single-use
and expire in about five minutes. Caching one would work in testing and
fail in the field, so every sign-in attempt asks again.

**Visible, not hidden.** A hidden 1x1 widget is the tempting version and
it is wrong for managed mode: Cloudflare shows a checkbox to visitors it
considers risky, and a visitor who cannot see the checkbox gets no token,
so their anonymous sign-in fails with nothing on screen to explain it.
The gate therefore renders a small frame near the bottom of the screen.
For everyone else it is blank for the few hundred milliseconds the check
takes.

**Time out, then sign in anyway.** If the widget never answers (offline,
blocked script, a broken sitekey), the request resolves to null after
twenty seconds and the app proceeds without a token. Supabase then
decides: with protection off the sign-in succeeds, with protection on it
fails and the app keeps working offline, which is the behaviour the
provider already had. A captcha outage never becomes a hang.

## Not done, and why

**A connectivity check before asking for a token.** With the site key set, an
offline launch waits the full twenty seconds before falling back. A
`NetInfo` check would skip that wait, but it adds a dependency and a second
source of truth about reachability that can be wrong in the other direction
(online per the OS, blocked in practice). The wait only happens when captcha is
configured *and* the device is offline, and the app still signs in and works
offline afterwards. Worth revisiting if the delay turns out to be common.

**The web build's CSP.** The policy now carries the Turnstile origins, but only
when a site key is configured, so a build without captcha keeps the tighter
policy it had (#48). Both the app and `scripts/injectWebCsp.mjs` read the same
value; the script substitutes it, or the exported HTML would ship a literal
placeholder.
