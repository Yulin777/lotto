# lib/fixtures

Saved real pages and data, used by the specs. Two of these are read by app code as
well, so they are not test-only:

- `archiveDraws.json`: the compact `[draw, date, numbers, strong, maxNumber]` archive,
  read by `lib/offlineDraws.ts` as the offline snapshot (#159). It is the same file the
  specs assert against, which is deliberate: the offline path must keep returning what
  the live query returns (6-of-37 draws only), and `lib/offlineDraws.spec.ts` fails if it
  stops doing that. Refresh it from the same source as the draws table when it ages.
- `paisDraw3999.html`: the real Pais per-draw page for draw 3999, the parser fixture for
  `lib/paisDrawPrizes.ts`.

The rest are test-only: pages saved from Pais and Lotto Yashir, plus
`persistedShape.json` for the cache-shape guard.
