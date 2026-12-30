# features/profile

Profile: account, appearance (theme) and language toggles.

- `languageToggle.tsx` and `themeToggle.tsx` force `direction: 'ltr'` on the row, so the sliding highlight anchored with `left` lands on the selected option in Hebrew too (verified 2026-12-30 with Playwright).
- Language and theme persist in `uiStore` (`ui-storage`).
- RTL is applied as CSS `direction` on the root view in `app/_layout.tsx`, not via I18nManager.
