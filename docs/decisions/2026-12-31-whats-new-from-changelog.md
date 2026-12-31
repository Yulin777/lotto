# What's new is built from CHANGELOG.md (#158)

The release notes users read in Profile are generated from `CHANGELOG.md` at build time (`scripts/changelogData.cjs` -> `lib/generated/changelogData.ts`), not written by hand in the app. A spec fails when the committed module and the changelog disagree, so the screen cannot go stale.

`npm run release-notes` now writes each fragment's Hebrew line into `CHANGELOG.md` under its English line (`  - he: ...`), which is where the app reads Hebrew from. Releases cut before this change stay English and fall back at display time.
