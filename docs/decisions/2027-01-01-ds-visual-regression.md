# DS visual regression on Playwright web (#282)

The repeatable regression net after the one-time device passes
(#212/#213/#214): `e2e/visual.spec.ts` already shot the five tabs
in light/dark x EN/HE; this extends the same matrix to the
DS-migrated surfaces (upgrade proof, delete-confirm Sheet) and to
representative variants/states of each DS primitive
(representative, not exhaustive).

## Gallery route, localhost-gated

Primitives have no web catalog: Storybook here is React Native
on-device (DS-4), and a hosted gallery route would ship a debug
surface. Instead `app/ds-gallery.tsx` renders
`components/dsGallery.tsx` only in dev or on a localhost web
origin — exactly where the Playwright export is served, in CI
and in the local Docker run — and redirects home elsewhere, so
no workflow/env wiring is needed and no production surface
exposes it. The gate is a pure function with a Jest spec
(`components/dsGallery.spec.tsx`); the visual spec asserts the
gallery testID, so a broken gate fails instead of silently
shooting the home screen. Sections (`type|actions|rows|sheet`)
keep the representative variants inside the 390x844 viewport
rather than below a scroll fold. Sample product copy goes through i18n so
the HE shots carry Hebrew glyphs and RTL layout; primitive
names stay literal identifiers.

## Baselines

Baselines live in `e2e/screenshots/` and match only inside
`mcr.microsoft.com/playwright:v1.66.1-noble`, the image CI's
playwright job already runs. Regenerate with
`npm run test:visual:update` (Docker), never outside it, and
review PNG diffs like code. Threshold stays the existing
`maxDiffPixelRatio: 0.002` with animations disabled; reduced
motion stills the Skeleton pulse, Sheet fade and results drop,
the clock is fixed, Supabase is fixture-mocked, fonts are
awaited. A deliberate token change must fail a screenshot —
verified on the PR branch before merge, then reverted.

Part of #85. This does not replace the device pass for new
primitive types; it is the net that runs on every PR after it.
