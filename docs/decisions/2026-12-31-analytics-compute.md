# Split analyticsCompute by aggregate family (2026-12-31)

`lib/analyticsCompute.ts` split by aggregate family into `analyticsTypes/Ranges/Frequency/Sums/Pairs/Numbers.ts`, with the old module re-exporting them so callers are unchanged (#112).
