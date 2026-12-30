# features/results

Results screen: next jackpot, latest draw, past draws, prize tiers.

- `useDraws.ts`: `draws` where `max_number = 37`, newest first, limit 50. Query key `['draws', 'history']`.
- `useJackpot.ts`: `next_draw` row (draw number, jackpot, double jackpot, sales close). Key `['jackpot', 'next_draw']`.
- Number rows are forced LTR so draw order and the strong number keep a fixed position in Hebrew.
- Limit: `total_prizes` is null for draws synced from Lotto Yashir (it does not publish it); the UI hides the line when 0.

- Error and retry (#41): when the draws fetch fails and nothing is cached, Results and Analytics show "Couldn't load the data" with a Try again button (`components/loadErrorRetry.tsx`) instead of "No draw results yet" or empty widgets. Cached data is still shown when a refresh fails.
- Full history (#65): `useFullDrawHistory.ts` reads every `max_number = 37` draw in pages of 1,000 for Expert Pick. Query key `['draws', 'full-history']`.
