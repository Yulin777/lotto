# AGENTS.md — Lotto (מספר חזק)

Expo / React Native (expo-router) companion app for Israeli Lotto. Personal repo: use GitHub account **Yulin777** only (never ivany-claroty).

## Layout

| Path | What lives there |
|---|---|
| `app/` | expo-router routes. `(tabs)/`: `index` = Home/Build, `my-sets`, `results`, `analytics`, `profile`. `modal/`: guruPick, bulkReview, upgrade, signIn. |
| `features/sets/` | Build screen, Quick Pick, Expert Pick (guru) filters, My Sets, set store/sync. |
| `features/drawDay/` | Top draw-day banner, `useDrawDayState`, Home prize card. |
| `features/results/` | Results screen, `useDraws`, `useJackpot`. |
| `features/reveal/` | Match reveal cards and match queries. |
| `features/analytics/` | Analytics screen, range chips, widgets, number popup. |
| `features/profile/` | Profile, language/theme toggles. `uiStore` (language, theme) lives in `lib/` since #67. |
| `features/auth/`, `features/notifications/` | Auth and notifications. Pro is derived from the server in `lib/entitlements.ts`; nothing about it is stored on the device. |
| `lib/` | Pure logic: analytics compute, draw schedule, parsers, i18n, theme, entitlements, query client, fixtures. |
| `components/` | Shared UI: providers (query persistence), tab bar, ProGate. |
| `locales/` | `en.ts`, `he.ts`. |
| `supabase/functions/` | Edge functions; `supabase/migrations/` SQL. |
| `e2e/` | Playwright visual, RTL and flow tests; `e2e/screenshots/` baselines. |
| `scripts/ci/` | CI checks (test-required, draw freshness, unresolved review threads). |
| `docs/decisions.md` | Frozen dated decision log (up to 2026-12-31). |
| `docs/decisions/` | One file per decision since 2026-12-31. |
| `changelog/` | Per-PR changelog fragments; `CHANGELOG.md` is built from them at release. |

Each `features/*`, `lib/` and `supabase/functions/` folder has a short `README.md`.

### Archival scaffolding (not app code)

`_bmad/`, `.claude/skills/` and `_bmad-output/` are the vendored BMAD agent framework and its planning output (PRD, epics, stories) from the project's start. They are kept as an archive only: nothing in `app/`, `features/`, `lib/` or `supabase/` imports them, and ESLint ignores them. Don't read them for current behavior; use this file, the folder READMEs, `docs/decisions.md`, `docs/decisions/` and the board instead. Skip them in searches (`--glob '!_bmad*' --glob '!.claude'`). (#62, 2026-12-30)

## Commands

- `npm test` — Jest unit/component tests. `npm run typecheck` — tsc.
- `npm run storybook` — Storybook for React Native on device (DS-4, #212): sets `STORYBOOK_ENABLED=true` so Metro swaps the app entry for `.rnstorybook/`; without the flag production bundles contain no Storybook code. Stories are required in each primitive's definition of done (`npm run check:ds-stories`).
- `npm run lint` — RTL rule (bans physical left/right styles unless an explained disable comment). Fast pre-commit gate.
- `npm run lint:full` — the whole `eslint.config.js` ruleset. CI runs it through `npm run lint:ratchet`, which fails when the count in `scripts/ci/lintBaseline.json` grows; lower that baseline with `node scripts/ci/checkLintRatchet.cjs --update` whenever the check reports fixes.
- `npm run check:filesize` — the 300-line limit on app TS/TSX files: a new file over it fails, and a file in `scripts/ci/fileSizeBaseline.json` may not grow. The pre-commit hook runs the warning-only variant.
- `npm run lint:ds-usage` — DS-usage ratchet (DS-9): migrated screens (`app/modal/upgrade.tsx`, delete-confirm) use DS Text only, no raw RN Text, no inline-style baseline entry. App code imports lucide only via `icons.*` from `@/design-system` (banned elsewhere — `e2e/`/`scripts/` included — by `npm run lint` + `lint:ds-boundary`).
- `npm run typecheck:ds` — standalone `tsc` on `design-system/` with its own tsconfig (extraction insurance, DS-9); runs in CI via its Jest spec.
- `npm run lint:styles` — inline-style budget: an inline `style={{ ... }}` may hold at most 4 properties, and only for dynamic values. Ratcheted against `scripts/ci/inlineStyleBaseline.json`; the pre-commit hook runs the warning-only variant.
- `npm run lint` — RTL rule (bans physical left/right styles unless an explained disable comment).
- `npm run check:audit` — `npm audit --omit=dev` against `scripts/ci/auditAllowlist.json`; a new advisory fails, a fixed one is printed for removal.
- `npm run check:edge` — `deno check` every Supabase edge function.
- `npx expo export --platform web --output-dir dist` — web export (needs `EXPO_PUBLIC_SUPABASE_*` from `.env`).
- `npm run test:visual` — Playwright (visual, RTL, E2E) in the Playwright Docker image. The visual matrix (`e2e/visual.spec.ts`, #282) shots the five tabs, the DS-migrated upgrade + delete-confirm screens and the primitive gallery (`/ds-gallery?section=type|actions|rows|sheet`, dev/localhost only) in light/dark x EN/HE.
- `npm run test:visual:update` — regenerate screenshot baselines in Docker. Never update baselines outside Docker.
- `npm run check:freshness` — checks the latest stored draw (needs Supabase env).
- Edge deploy: `supabase functions deploy <name>` (imports use `.ts` extensions).

## Rules

- **PR review over 100 lines (Ivan, 2026-12-30):** any change over 100 lines (added + deleted, excluding lockfiles, generated files and screenshot baselines) goes on a branch as a pull request. Ivan reviews and approves it before merge to `main`. Do not merge it yourself. Smaller changes may go straight to `main`.

1. Every commit with a feature, feature change, bug fix, layout change, or any logic, data or UI change must include a test that locks it in. CI fails otherwise unless the commit message has `[no-test] <reason>`.
2. Update the nearby `README.md` in the same commit as the change. Record decisions in a new `docs/decisions/<date>-<slug>.md`; `docs/decisions.md` is frozen.
3. Never commit `.env`.
4. Keep the `isPro` dev override in `lib/entitlements.ts` (`true && !isDevProOverrideDisabled()`). Tests turn it off with `?devPro=0` or `EXPO_PUBLIC_DISABLE_DEV_PRO=1`.
5. Bump `persistBuster` in `lib/queryClient.ts` when a persisted query key or shape changes, and refresh `lib/fixtures/persistedShape.json` (`node scripts/persistedShape.cjs --print`).
6. RTL: use flex `gap` and logical spacing, not `marginLeft/Right`, `paddingLeft/Right`, `left`, `right`. On web, `marginStart/End` compile to physical sides.
7. Regular-number stats use draws with `max_number = 37` (draw 1464 onward). Strong-number logic uses only draws `>= 2254`.
8. Push to `main` only when CI is green; watch runs with `gh run watch`.
9. Changelog: a PR that changes something users notice adds `changelog/unreleased/<pr-or-slug>.md` (see `changelog/README.md`); otherwise put `[no-changelog]` in a commit or the PR title. CI enforces this on PRs.
10. Never edit `CHANGELOG.md` or `docs/decisions.md` directly; CI fails unless the commit or PR title has `[release]`. At release time run `npm run release-notes` and commit with `[release]`.
11. **300-line limit (Ivan):** an app TS/TSX file over 300 lines is a ratchet violation, not a style preference. Split it, or lower its entry in `scripts/ci/fileSizeBaseline.json` as it shrinks.

Product plan and open work: [GitHub Projects board](https://github.com/users/Yulin777/projects/1) (see the pinned "Plan overview" issue).

**Usage rule:** Before starting, estimate this task's Grok usage as Small, Medium or Large. If weekly usage is at 85% or higher, get Ivan's approval before proceeding. Every issue ends with this note; the board has a Size field (Small / Medium / Large).
