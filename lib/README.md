# lib

Pure logic and app services.

- `analyticsCompute.ts`: range filtering (time and count ranges) and all widget stats. Shared with edge functions.
- `drawSchedule.ts`: next draw time (Tue/Sat 22:45 Israel, or the announced `sales_close_at` when `useJackpot` has fetched one), results window, stale times.
- `lottoYashirParser.ts`: primary results source parser. `paisParser.ts`: Pais parser, dormant fallback.
- `jackpotFormat.ts`: compact/full jackpot text, `selectUpcomingJackpot` (hides stale jackpots).
- `entitlements.ts`: Pro gating. Dev override forces Pro; tests disable it with `?devPro=0` or `EXPO_PUBLIC_DISABLE_DEV_PRO=1`. The free Expert Pick week is the server's (`usage_week_start()`, Monday in Asia/Jerusalem) and is read through `smart_picks_used()`; the client sends no week and no user id (#84).
- `queryClient.ts`: persistence, `persistBuster`. Bump it when persisted query keys/shapes change; guard: `lib/persistedShape.spec.ts`.
- `entitlements.ts`: Pro gating. Dev override forces Pro; tests disable it with `?devPro=0` or `EXPO_PUBLIC_DISABLE_DEV_PRO=1`.
- `queryClient.ts`: persistence, `persistBuster`, and `shouldPersistQuery`, which keeps `subscription` and `usage` out of the persisted cache. Bump `persistBuster` when persisted query keys/shapes change; guard: `lib/persistedShape.spec.ts`.
- `matchEngine.ts`: match counting. `i18n.ts`, `theme.ts`.
- `fixtures/`: saved pages, `archiveDraws.json` (draws 1035–3999), `persistedShape.json`.
- `database.types.ts`: the hand-maintained subset of the Supabase schema `createClient<Database>` uses (tables the app touches, plus `increment_smart_picks`). Keep it in step with `supabase/migrations`; a missing column is a typecheck failure (2026-12-31, #57).
