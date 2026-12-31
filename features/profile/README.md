# features/profile

Profile: account, appearance (theme) and language toggles.

- `languageToggle.tsx` and `themeToggle.tsx` force `direction: 'ltr'` on the row, so the sliding highlight anchored with `left` lands on the selected option in Hebrew too (verified 2026-12-30 with Playwright).
- Language and theme persist in `uiStore` (`ui-storage`).
- RTL is applied as CSS `direction` on the root view in `app/_layout.tsx`, not via I18nManager.
- `aboutSection.tsx` holds the bottom of the screen: the **What's new** row (#158, opens `app/modal/whatsNew.tsx`) and the legal disclaimer. Extracted from `profileScreen.tsx`, which is at its file-size baseline.
- Legal disclaimer (#39, 2026-12-30): neutral text at the bottom of Profile (not affiliated with Mifal HaPais, no ticket sales, entertainment only, 18+), EN + HE in `locales/*.ts` (`profile.disclaimer`). It deliberately has no sentence about past draws and odds (removed by Ivan on 2026-12-29). Below it, a "Privacy Policy" link opens `PRIVACY_POLICY_URL` (`https://lotto-legal.apps.grok.bot/privacy`). Box spacing uses flex `gap`.
- Sign-out (#107, 2026-12-30): removes this device's `push_tokens` row before `supabase.auth.signOut()`, because the delete is scoped to the current session. Local data is cleared afterwards either way; when the server cannot be reached the screen falls back to `signOut({ scope: 'local' })` and warns that the account's draw alerts may keep arriving. Account deletion unregisters the token before calling the `deleteAccount` function.
- Account actions (`useAccountActions.ts`, 2026-12-31): sign-out and the two-step delete-account flow, with `clearLocalUserData` wiping sets, filters and the query cache (Pro is server-derived, nothing stored on device). The screen renders; the flow is tested as a hook (#96).
