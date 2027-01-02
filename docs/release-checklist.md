# Release checklist (#244)

Ordered so the steps that can invalidate later ones come first: schema before
functions, functions before the relay, backend before the build that talks to
it. Work top to bottom; do not skip ahead and come back.

**Who:** Ivan owns every step unless marked otherwise. Muse can prepare and
verify the repo-side steps (1, 4, 5) and report evidence; dashboard, store
console and device steps are Ivan's.

**Blocks a release outright:** a failing CI gate on the release commit, an
unapplied migration the build depends on, a function deployed with the wrong
`verify_jwt` setting, or a failed device smoke (#182). Anything else is a
judgement call to record in the release issue, not a silent skip.

## 1. Repo state

- [ ] Release commit is on `main`, CI green (checks + Playwright), no open
      `pipeline-alert` issue.
- [ ] `changelog/unreleased/` contains a fragment for everything users will
      notice; nothing user-facing is hiding behind `[no-changelog]`.

## 2. Backend (before any build)

- [ ] Migrations applied in numeric order (`supabase db push`); objects and
      cron jobs verified per `docs/runbook.md` "Applying migrations".
- [ ] Edge Functions the release touches redeployed, each keeping its
      `verify_jwt` setting from `supabase/config.toml`.
- [ ] Relay box running the current `scripts/relayPaisResults.py` (it is the
      only caller that can reach Pais; a stale relay strands draw ingestion).
- [ ] Draw-night pipeline healthy after the deploy: latest draw present,
      matches computed, notifications sent (`pipeline_health`, runbook).

## 3. Version and notes

- [ ] Version bumped in `app.json` (`version`, Android `versionCode`, iOS
      build number) — stores reject a reused build number.
- [ ] `npm run release-notes` run: `CHANGELOG.md` section added, fragments
      deleted, Play Console notes (EN + HE, ≤500 chars each) captured.
      Commit with `[release]`.
- [ ] Store metadata current: screenshots match the shipped UI,
      `docs/store-listing.md` text still accurate, privacy/data-safety
      answers unchanged or updated.

## 4. Build and device smoke

- [ ] EAS production builds for both platforms from the release commit.
- [ ] Device smoke (#182) on a real device, both platforms: sign-in,
      build/save a set, results, reveal, notifications toggle, upgrade
      screen. Record pass/fail per platform in the release issue.
- [ ] Web export, if shipping web: `npx expo export --platform web`, CSP
      injected (`scripts/injectWebCsp.mjs`), version stamp shows the release
      commit.

## 5. Submit and watch

- [ ] Submitted to testers/store with the release notes from step 3.
- [ ] First draw night after release watched: freshness + pipeline-health
      checks green, no new telemetry spike.
- [ ] This checklist corrected where the run proved it wrong or missing
      (#244 done-when: used once end to end, then fixed).
