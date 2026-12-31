# lib

Pure logic and app services.

- `analyticsCompute.ts`: range filtering (time and count ranges) and all widget stats. Shared with edge functions.
- `drawSchedule.ts`: next draw time (Tue/Sat 22:45 Israel), stale times.
- `lottoYashirParser.ts`: primary results source parser. `paisParser.ts`: Pais parser, dormant fallback.
- `jackpotFormat.ts`: compact/full jackpot text, `selectUpcomingJackpot` (hides stale jackpots).
- `entitlements.ts`: Pro gating. Dev override forces Pro; tests disable it with `?devPro=0` or `EXPO_PUBLIC_DISABLE_DEV_PRO=1`.
- `queryClient.ts`: persistence, `persistBuster`. Bump it when persisted query keys/shapes change; guard: `lib/persistedShape.spec.ts`.
- `matchEngine.ts`: match counting. `i18n.ts`, `theme.ts`.
- `fixtures/`: saved pages, `archiveDraws.json` (draws 1035–3999), `persistedShape.json`.
- `database.types.ts`: the hand-maintained subset of the Supabase schema `createClient<Database>` uses (tables the app touches, plus `increment_smart_picks`). Keep it in step with `supabase/migrations`; a missing column is a typecheck failure (2026-12-31, #57).
