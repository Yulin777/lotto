# One percentile table shared by the reveal cards and computeMatches (2026-12-30)

One percentile table in `lib/percentile.ts` feeds both the reveal text and the stored `matches.percentile`, so the column stays and the two can no longer drift (#87).
