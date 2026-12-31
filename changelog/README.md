# Changelog fragments

Each PR that changes something users notice adds its own file here, so open PRs never conflict on `CHANGELOG.md`.

- Path: `changelog/unreleased/<pr-number-or-short-slug>.md` (for example `74-retry-screen.md`).
- Format:

```md
---
category: fixed
en: If results fail to load, you now see a Try again button instead of an empty screen.
he: אם טעינת התוצאות נכשלת, מופיע כפתור "נסו שוב" במקום מסך ריק.
---
```

- `category`: `new`, `improved`, `fixed` or `security`.
- `en` / `he`: one or two plain-language lines for users, no code terms. At least one of them is required.
- Nothing for users to notice (refactor, CI, docs)? Add `[no-changelog]` to a commit message or the PR title instead.
- Do not edit `CHANGELOG.md` directly. At release time run `npm run release-notes`: it adds the fragments as a new dated section at the top of `CHANGELOG.md`, deletes them, and prints Play Console release notes in English and Hebrew (max 500 characters per language). Commit that with `[release]` in the message.

CI (`scripts/ci/checkChangelog.cjs`, pull requests only) enforces this.
