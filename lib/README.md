# lib

Pure logic and app services.

- `analyticsCompute.ts`: range filtering (time and count ranges) and all widget stats. Shared with edge functions.
- `drawSchedule.ts`: next draw time (Tue/Sat 22:45 Israel, or the announced `sales_close_at` when `useJackpot` has fetched one), results window, stale times.
- `lottoYashirParser.ts`: primary results source parser. `paisParser.ts`: Pais parser, dormant fallback, now an entry point that re-exports `paisResults.ts`, `paisArchive.ts` and `paisJackpot.ts` with `paisTypes.ts` for `ParseError` (2026-12-31, #112).
- `paisDrawPrizes.ts`: per-tier prize table of a draw (#166). Two entry points, one shape: `parsePaisDrawPage` reads the Pais per-draw page's JSON-LD (the relay posts the HTML, because Pais blocks Supabase) and `paisApiDrawPrizes.ts`'s `mapPaisApiDraw` maps the unofficial Azure API, frozen at draw 3744. The API's `sumPrize` is the prize per winner. A draw whose table is missing a tier of a game it does carry is refused, because stored draws are write-once. Both feed `draw_prizes`; see `docs/decisions/2027-01-01-draw-prizes.md`.
- `systematicPrizes.ts`: what a systematic ticket pays for a given number of matches (#166). C(m,j)*C(k-m,6-j) winning combinations per tier, times that tier's prize, and the `+strong` tier instead of the plain one when the strong number matched.
- `jackpotFormat.ts`: compact/full jackpot text, `selectUpcomingJackpot` (hides stale jackpots).
- `mutationError.ts`: the one error surface for failed writes (#101). Reports to telemetry with the mutation name as a tag, and alerts only where the user can act; a failed Expert Pick record is reported, not shown.
- `entitlements.ts`: Pro gating; its subscription/usage queries live in `entitlementsRepository.ts` (#57). Dev override forces Pro; tests disable it with `?devPro=0` or `EXPO_PUBLIC_DISABLE_DEV_PRO=1`. The free Expert Pick week is the server's (`usage_week_start()`, Monday in Asia/Jerusalem) and is read through `smart_picks_used()`; the client sends no week and no user id (#84).
- `queryClient.ts`: persistence, `persistBuster`, and `shouldPersistQuery`, which keeps `subscription` and `usage` out of the persisted cache. Bump `persistBuster` when persisted query keys/shapes change; guard: `lib/persistedShape.spec.ts`.
- `matchEngine.ts`: match counting. `i18n.ts`, `theme.ts`.
- `uiStore.ts`: language, color scheme, one-time prompts (moved from `features/ui` in #67 so lib's only feature import is the pinned entitlements exception (#67 gate); persisted as `ui-storage`).
- `gameConstants.ts`: the game's numbers (pool 1-37, strong 1-7) in one place (#67); `analyticsTypes.ts` re-exports them for the edge functions.
- `fixtures/`: saved pages, `archiveDraws.json` (draws 1035–3999), `persistedShape.json`.
- `database.types.ts`: the hand-maintained subset of the Supabase schema `createClient<Database>` uses (tables the app touches, plus the `increment_smart_picks` and `smart_picks_used` RPCs). Keep it in step with `supabase/migrations`; a missing column is a typecheck failure (2026-12-31, #57).
