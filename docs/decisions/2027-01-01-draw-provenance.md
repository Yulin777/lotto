# Draw provenance, disagreement records and a correction path (2027-01-01, #50)

Every insert into `draws` used `ignoreDuplicates: true`, so the first row written for a draw
number won forever. Nothing recorded which feed produced it, when it was read, or what the
raw payload said. A bad first insert - a truncated relay parse, the wrong game, a page that
was half-loaded - stayed wrong, matches were computed against it, and users were notified
about numbers that were never drawn. The sync only ever inserts, so no later run could
repair it either.

Three pieces, in migration 030:

- **Provenance on the row.** `draws.source`, `draws.fetched_at` and `draws.raw_hash`
  (sha256 of the payload the values came from). A wrong row can be traced to the page that
  produced it, and a seeded archive row is distinguishable from a live feed's.
- **`draw_sources`.** One row per (draw, source), holding what that source last reported and
  when it was last seen. This is what makes a second opinion possible at all: the Pais relay
  and the Lotto Yashir page now both report the same draws, and before this neither of them
  could see the other.
- **`draw_corrections`.** An audit trail, written only by `lotto_apply_draw_correction`,
  which replaces the stored values, deletes the matches computed from the old numbers and
  deletes the match-job plan so the draw is recomputed from scratch. Matches and the plan
  have to go: keeping rows that say a set won numbers that were never drawn is worse than
  recomputing them.

The rule the code follows (`_shared/drawProvenance.ts`):

- a draw with nothing stored is written, with its provenance;
- a second source that agrees is recorded and changes nothing;
- **a single source contradicting a stored draw is a report, not a verdict.** The stored row
  has already been computed against and announced; one feed disagreeing can be a half-loaded
  page or a parser bug. It is logged and sent to Sentry, and nothing is overwritten;
- agreement between two independent sources on different values is what corrects a draw.

Two feeds, not two sightings: `draw_sources` is keyed by (draw, source), so the same feed
reporting the same thing twice can never trigger a correction on its own.

What this does not do yet: there is no operator UI or command for a manual correction, and
the alert is a Sentry error plus a log line rather than a ticket. If a correction is ever
needed without two sources agreeing, the honest path is still a human running
`lotto_apply_draw_correction` by hand, which now exists and leaves an audit row.
