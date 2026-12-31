# Gate the Pro analytics ranges in the database (#36)

`analytics_cache` had a `for select using (true)` policy, so anyone holding the anon key could read the Pro-only ranges (`last_year`, `all_time`) straight from the API while the app hid them in the UI. The policy now allows the two free ranges to everyone and the Pro ranges only to a caller with an `active` or `trial` subscription that has not expired, the same rule `lib/entitlements.ts` uses. `force row level security` keeps the table owner from bypassing it.

The gate belongs in the policy rather than in a wrapper function so every reader is covered: the app, the precompute function and any direct REST caller. The behavioral test runs the migration on a real Postgres and asks it, as `anon`, as a free user, as a subscriber and as a lapsed subscriber, which ranges come back.
