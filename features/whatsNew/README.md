# What's new (#158)

Profile has a **What's new** row that opens `app/modal/whatsNew.tsx`, which shows the newest release notes from `CHANGELOG.md`.

- `scripts/changelogData.cjs` parses `CHANGELOG.md` into `lib/generated/changelogData.ts` (a typed module, so the app needs no runtime file reads and the notes cannot drift from the changelog). `npm run release-notes` regenerates it after it writes a new section; `node scripts/changelogData.cjs` regenerates it on demand.
- `scripts/changelogData.spec.ts` fails when the committed module no longer matches `CHANGELOG.md`, so editing the changelog without regenerating is caught in CI.
- `whatsNew.ts` picks the newest release and the lines for the current language. Hebrew falls back to English, because releases cut before #158 have no Hebrew lines.
- Category headings come from `whatsNew.category.*` in `locales/*.ts`.

Hebrew in `CHANGELOG.md`: `scripts/release-notes.cjs` writes each fragment's `he:` line under the English line it translates, as `  - he: ...`. That is what the parser reads.
