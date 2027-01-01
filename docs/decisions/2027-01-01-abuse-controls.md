# Abuse controls for anonymous accounts: limits in the schema, not only in the client (#49)

Anonymous sign-in gives a guest the `authenticated` role with no further check, and each guest
gets the full free tier: 10 sets and 3 smart picks a week, renewable by making a new account.
Two of the ticket's answers are not code and are Ivan's to set up: CAPTCHA on anonymous
sign-in (a site key plus a Supabase Auth setting) and the Auth rate limits and spend alerts
(dashboard). What is code is here, in migration 031.

- **Size limits, in the database.** `events.payload` (8 KB), `sets.filter_config` (4 KB) and
  `push_tokens.token` (512 chars). They were unbounded, written straight from the client, and
  nothing prunes them. All three are added `NOT VALID` and stay that way: existing rows must not
  fail a production migration, and every new row is still checked. Migration 021 is a different
  shape (it adds NOT VALID and then VALIDATEs after a backfill); there is no backfill here, so
  unvalidated is the intent.
- **One device token, one account.** `push_tokens` was unique only per `(user_id, token)`, so
  one device could be registered under any number of accounts and keep receiving the previous
  one's pushes. Duplicates are deleted (newest wins, because that is the device's current
  account), a unique index on `token` enforces it, and registration moves through
  `lotto_register_push_token`, which deletes the other account's row and upserts the caller's.
  A plain upsert would fail on the index instead, and the device would silently stop getting
  pushes.
- **A daily ceiling on event writes**, 5,000 rows per account, enforced by **two** triggers.
  A `BEFORE ROW` trigger stamps `created_at` with `now()`, because the column is client-writable
  and a backdated row would sit outside the window forever. An `AFTER STATEMENT` trigger with a
  transition table counts the window once for the accounts the statement touched: a per-row
  trigger cannot see rows the same statement already inserted, so one JSON array through
  PostgREST - one statement - walked straight past a per-row count. Counting per statement also
  turns n range scans into one.

What this does not cover: server-side rate limits on the edge functions, and anything that
needs a CAPTCHA token. Both are in the issue as the remaining work.
