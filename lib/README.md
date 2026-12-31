# lib

Pure logic and app services.

- `analyticsCompute.ts`: range filtering (time and count ranges) and all widget stats. Shared with edge functions.
- `drawSchedule.ts`: next draw time (Tue/Sat 22:45 Israel, or the announced `sales_close_at` when `useJackpot` has fetched one), results window, stale times.
- `lottoYashirParser.ts`: primary results source parser. `paisParser.ts`: Pais parser, dormant fallback.
- `jackpotFormat.ts`: compact/full jackpot text, `selectUpcomingJackpot` (hides stale jackpots).
- `entitlements.ts`: Pro gating. Dev override forces Pro; tests disable it with `?devPro=0` or `EXPO_PUBLIC_DISABLE_DEV_PRO=1`.
- `queryClient.ts`: persistence, `persistBuster`, and `shouldPersistQuery`, which keeps `subscription` and `usage` out of the persisted cache. Bump `persistBuster` when persisted query keys/shapes change; guard: `lib/persistedShape.spec.ts`.
- `matchEngine.ts`: match counting. `i18n.ts`, `theme.ts`.
- `fixtures/`: saved pages, `archiveDraws.json` (draws 1035–3999), `persistedShape.json`.
