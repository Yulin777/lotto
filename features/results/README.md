# features/results

Results screen: next jackpot, latest draw, past draws, prize tiers.

- `useDraws.ts`: `draws` where `max_number = 37`, newest first, limit 50. Query key `['draws', 'history']`.
- `useJackpot.ts`: `next_draw` row (draw number, jackpot, double jackpot, sales close). Key `['jackpot', 'next_draw']`.
- `useDrawPrizes.ts`: the prize table for one draw (#166). `draw_prizes` rows for that draw plus `lotto_prize_stats()` medians, joined by `prizeTiers.ts`. Key `['draw-prizes', drawNumber]`. A tier nobody won shows a dash, not 0 ₪, and a tier with no history shows a dash for its typical value.
- Number rows are forced LTR so draw order and the strong number keep a fixed position in Hebrew.
- `SystematicTicketsCard` (#166): what a systematic ticket of 7-12 numbers pays for each number of matches, from `lib/systematicPrizes.ts` and the same stored prizes (last draw, or the typical payout where a tier had no winner).
- The prize table's 6 + Strong line is the upcoming jackpot, not a past payout; the columns below it are the last draw's actual payout and the median over recent draws.
- Limit: `total_prizes` is null for draws synced from Lotto Yashir (it does not publish it); the UI hides the line when 0.

- Error and retry (#41): when the draws fetch fails and nothing is cached, Results and Analytics show "Couldn't load the data" with a Try again button (`components/loadErrorRetry.tsx`) instead of "No draw results yet" or empty widgets. Cached data is still shown when a refresh fails.
- Full history (#65): `useFullDrawHistory.ts` reads every `max_number = 37` draw in pages of 1,000 for Expert Pick. Query key `['draws', 'full-history']`.
