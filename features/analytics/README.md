# features/analytics

Analytics screen: range chips, frequency heatmap, overdue, odd/even, sum distribution, common pairs, number popup.

- Data: `useRangeAnalytics` reads precomputed `analytics_cache` rows through `analyticsCacheRepository.ts` (#57) for the selected range; falls back to computing from the local draws (latest 50) if the cache is empty.
- Chip order (2026-12-30): 30d, 6m, year, Last 50/100/500/1000 draws, All time last. Last 50 is free; year, 100/500/1000 and All time are Pro.
- Stats use draws with `max_number = 37` (2,536 draws as of draw 3999).
- Trend in the number popup compares appearance rate in the recent half vs earlier half of the range, deadband 1.5 percentage points.
- Heatmap colours come from the theme tokens `heatHot` / `heatCold` (`lib/theme.ts`); the old `constants/Colors.ts` is gone (#104, 2026-12-30).
- Heatmap has no "1–37" label; overdue tooltip has no gambler's-fallacy sentence (2026-12-29).
- Sum distribution: 20-wide buckets, labels aligned to the swatch side (2026-12-30).
- `lib/analyticsCompute.ts` keeps `computeAllRangeStats` and re-exports the split modules: `analyticsTypes.ts` (types and shared constants), `analyticsRanges.ts` (cutoffs and range filtering), `analyticsFrequency.ts` (frequency, percentiles, overdue, odd/even), `analyticsSums.ts`, `analyticsPairs.ts`, `analyticsNumbers.ts` (2026-12-31, #112).
- The heatmap's tappable cell owns the accessible name; `HeatmapCell` takes `labelledByParent` so the number is announced once, not twice (2026-12-31, #92).
- The footer shows when the precomputed stats were last computed (`computed_at`, Israel date); a stale cache is visible instead of looking like fresh numbers (2026-12-31).
