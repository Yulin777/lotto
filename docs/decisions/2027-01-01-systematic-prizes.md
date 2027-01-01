# Systematic ticket payouts are computed, not tabulated (2027-01-01, #166)

A systematic (שיטתי) ticket of k numbers, 7 to 12, is every 6-number combination of
those numbers. What it pays in a draw is arithmetic over the per-tier prizes, not a
lookup table we would have to keep in step with Pais:

- with m of the k numbers drawn, the combinations matching exactly j of them number
  C(m, j) * C(k - m, 6 - j), for j from 3 to 6;
- each of those wins one tier's prize per winner;
- the strong number is one per ticket, so when it matches, every winning combination
  takes the `+strong` tier instead of the plain one. It is not added on top.

`lib/systematicPrizes.ts` implements exactly that, with `choose()` tested against the
combination counts the app already shows elsewhere (28 for 8 numbers, 210 for 10, 924
for 12). It is a pure function of the ticket size, the match count and a prize map, so
a change of source (Pais, another aggregator) never touches it.

The card on Results feeds it the last draw's payouts and, for a tier nobody won, that
tier's typical payout. Pais publishes 0 ₪ for an unwon tier, and passing 0 through
would make every row read as if the draw paid nothing; the typical value is the honest
stand-in and the card says so.
