# Per-draw prize tables from two Pais sources (2027-01-01, #166)

The Results prize table was a hardcoded estimate. It is now read from stored per-tier
prize rows (`draw_prizes`), with two sources feeding one parser shape.

**Sources and the seam.** The Pais per-draw page
(`https://www.pais.co.il/lotto/currentlotto.aspx?lotteryId=N`) publishes the whole
table as schema.org JSON-LD: one `PropertyValue` per tier named `"לוטו: 6 ניחושים"`
with the value `"2 זוכים | 125,000 ₪"`, plus `דאבל לוטו` and `אקסטרא` tiers and
`סך כל הפרסים שחולקו`. It is server-rendered and answers a plain GET, but Pais
blocks Supabase's network, so the box relay fetches it. The unofficial Azure API
(`paisapi.azurewebsites.net/lotto/{draw}`) carries the same numbers and is frozen at
draw 3744, so it covers history and the relay covers 3745 onward and every new draw.
The two meet at 3744.

**The seam was checked before any bulk import.** 224 tier rows across 14 draws from
3000 to 3744 were compared between the API and the Pais pages: winners, per-winner
prizes and draw totals agreed on every row, so the sources are interchangeable for
the overlap. Two things the check settled: the API's `sumPrize` is the prize per
winner, not the tier total, and the per-draw page's JSON-LD contains `/* */`
comments, so it needs them stripped before `JSON.parse` (the archive page does not).

**Write once.** A finished draw's prize table never changes, so a stored draw is
never updated or refetched, and the ingest only inserts what is missing.
`{ need: true }` therefore answers with the newest draws that have no rows yet, and
only ever looks three draws back: that is a self-heal window, not a backfill. The
history comes from the two explicit one-off modes in `scripts/relayPaisResults.py`.

**"Typical" is a median, not a mean.** `lotto_prize_stats()` returns the median
`prize_per_winner` per tier over the last 52 draws that have prizes. A tier nobody
won is left out rather than counted as 0 ₪: Pais publishes zero for an unwon tier,
and including those would drag every typical value to the floor. The window counts
draws, not dates, so a missed draw does not shrink the sample, and
`draws_with_winners` travels with the number so the UI can say how much history
stands behind it.

**A holed table is refused, not stored.** Because a stored draw is never revisited, a
parse that lost a tier would leave a permanently incomplete table. A game that
appears in the page must therefore carry every tier it has, and a draw that is
missing one fails instead of being stored: a renamed tier on Pais then fails loudly
rather than quietly disappearing from the table. A game that does not appear at all
is fine, since EXTRA only exists from draw 3891.
