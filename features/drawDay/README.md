# features/drawDay

Top banner and Home prize card.

- Draws: Tuesday and Saturday, sales close 22:45 Asia/Jerusalem (`DRAW_DAYS [2, 6]`).
- `computeDrawDayState(now, hasSets, latestDrawDate)`: countdown on draw days before 22:45; "Draw happening now..." after close until results arrive; "Results are in" until 08:00 next morning; hidden (`inactive`) on other days.
- Decision 2026-12-30: banner and prize card show only on draw days.
- Decision 2026-12-30: prize card never shows a closed draw whose results are still missing after its results window (`isLatestDrawMissingAfterWindow`); stale jackpots (draw number <= latest stored) are hidden by `selectUpcomingJackpot`.
- Prize amounts are full (₪5,000,000). Ticket notches have no border (2026-12-29).
