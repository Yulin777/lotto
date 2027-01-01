---
id: 2026-12-31-feature-repositories
type: decision
aliases: [feature repositories]
---
# Reads live in a repository module, hooks own the cache

The sets feature already split its Supabase writes into `setRepository.ts`, and the
draws and matches hooks were still building their own queries inline (#57). Every
query built inside a hook is a query a second caller has to copy: `mapDraw` had
already been copied once, and the draws queries were duplicated the same way.

The split is now the same for reads:

- `features/results/drawsRepository.ts` — `fetchRecentDraws()` and `fetchAllDraws()`,
  with the paging loop that beats the PostgREST row cap;
- `features/reveal/matchesRepository.ts` — `fetchLatestMatches()`, with the chunking
  that keeps the set-id list inside the URL limit;
- `features/results/jackpotRepository.ts` — `fetchNextJackpot()`;
- `features/analytics/matchHistoryRepository.ts` — `fetchRevealedMatches()`, which
  maps through `features/reveal/matchMappers.ts`.

**What this does not cover yet** (all still inside #57, so nothing here closes it):
`useSyncSets` still does its own sets read/insert/upsert/pin/delete, `useRangeAnalytics`
still builds the `analytics_cache` query and casts its `unknown` jsonb, and
`lib/entitlements.ts` still queries subscriptions and the usage RPCs directly. The
boundary is convention, not a guard: there is no lint rule stopping the next inline
query. Adding a ratcheted `no-restricted-imports` rule for `@/lib/supabase` outside
repositories is the open decision.

A repository may import another feature's mapper (`matchHistoryRepository` uses
`reveal/matchMappers`): reusing one mapper beats a sixth copy, but a shared home for
`mapMatch` is the better answer once a third feature needs it.

A repository function takes plain arguments, returns app types and throws on error.
The hook keeps what is its own: the query key, the stale time, the enabled flag and
the shape it hands the screen. Errors are thrown rather than returned as a result
type, unlike `setRepository.ts`, because a failed read has a caller that already
knows what to do with it (react-query retries and surfaces it), while a failed write
has local state to protect.

Two consequences worth knowing:

- the source-text guards that pinned these queries (`lib/drawFormatRules.spec.ts`,
  `scripts/ci/matchesLatestView.spec.ts`, `scripts/ci/drawResultsNotifications.spec.ts`)
  now point at the repository modules;
- `scripts/persistedShape.cjs` follows `queryFn: () => fetchX()` into the repository
  to find the selected columns, so the cached-shape fingerprint still records what
  is actually cached and no `persistBuster` bump was needed for this refactor.
