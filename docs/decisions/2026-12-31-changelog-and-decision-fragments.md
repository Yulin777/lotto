# Changelog and decision fragments (2026-12-31)

To stop open PRs from conflicting on shared docs, each PR adds its own changelog fragment in `changelog/unreleased/` and its own decision file in `docs/decisions/`. `docs/decisions.md` is frozen. At release time `npm run release-notes` joins the fragments into `CHANGELOG.md`. CI enforces this on pull requests.
