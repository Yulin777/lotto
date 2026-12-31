# features/results

Results screen: next jackpot, latest draw, past draws, prize tiers.

- `useDraws.ts`: `draws` where `max_number = 37`, newest first, limit 50. Query key `['draws', 'history']`.
- `useJackpot.ts`: `next_draw` row (draw number, jackpot, double jackpot, sales close). Key `['jackpot', 'next_draw']`.
- Number rows are forced LTR so draw order and the strong number keep a fixed position in Hebrew.
- Limit: `total_prizes` is null for draws synced from Lotto Yashir (it does not publish it); the UI hides the line when 0.
- `useDrawHistory(limit)`: the latest N draws under its own query key, for callers that need more than the screen's 50 (Expert Pick uses 500) (2026-12-31, #65).
