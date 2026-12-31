---
id: 2026-12-31-set-row-validation
type: decision
aliases: [set row validation]
---
# Validate the JSON filter config, trust the constrained columns

A saved set reaches the app as a `sets` row. Every column but one is constrained by
the schema: `set_size` is one of 6/8/10/12, `source` one of three values, the numbers
and flags are typed columns. `filter_config` is `jsonb` with no constraint, so a row
written by an older build, another client, or a bad migration can carry
`{primeBias: "yes"}` and a cast hands it to the filter engine (#57, #151 review).

`toFilterConfig` in `features/sets/setRowMappers.ts` therefore reads the JSON field by
field: a missing field takes its default, an unknown field is ignored, and a field of
the wrong type makes the whole config unreadable, which the app already renders as
"no filters". The scalar columns keep going through the `Database` types, so a renamed
column is a compile error and a changed constraint is a migration review, not a
runtime guard.

Rejected: guarding every column at runtime (the types and constraints already do it,
and the extra checks were called theatre in the #151 review), and returning the raw
JSON when it does not parse (that is the cast the review objected to).

The unreadable config is never written back: sync only upserts sets that are missing
from the server, and the insert path only takes sets built in the app, so the stored
JSON stays as it was on the server until a later migration repairs it.
