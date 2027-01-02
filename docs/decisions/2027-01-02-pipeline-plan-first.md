# The match plan is written before the invoke, and the resume can authenticate (2027-01-02, #231)

Draw 3999 (2026-12-29) was stored with no matches and no notification run, and
nothing picked it up afterwards. Ivan's decision stands: no manual recompute,
the draw is left as it is. This is about the next draw night, and it is three
holes of the same shape, all still present after the match-job queue (#54) and
the correction path (#50) landed:

- **The plan was created inside `computeMatches`.** `fetchDrawResults` fired an
  un-awaited invoke and returned; if that invoke was lost, no `match_jobs`
  rows existed, the five-minute resume had nothing to resume, and the next
  sync saw the draw already stored and never dispatched again. A correction
  already plans in the database (migration 030); a new draw now does the same
  in `fetchDrawResults`, before the invoke, so the invoke is only an
  accelerator. A plan that cannot be written is reported to Sentry and fails
  the run, so the pg_net snapshot sees it the same night.
- **The invoke's HTTP failure was invisible.** supabase-js resolves with
  `{ error }` on a non-2xx response instead of rejecting, so the `.catch(...)`
  that was supposed to report a stopped chain never saw a 401 or a 500. The
  dispatch now checks both shapes.
- **The resume could not authenticate.** Migration 029's resume cron posts to
  `computeMatches` with the Vault secret, and the function accepted only the
  service role key and `CRON_SECRET`, so every resume 401'd - the same bug as
  the `sendNotifications` retry (#224), in the one pipeline function #330 did
  not move to the shared check. It now uses `isAuthorizedFor` with the same
  caller list as `precomputeAnalytics`.

One smaller thing fell out: the Lotto Yashir insert path passed no `notify`
flag, so a catch-up that backfilled several draws announced every one of them
instead of only the newest (#108). Both insert paths now dispatch through the
one helper with the same policy, and the flag is written on the plan.

What this does not do: it does not recompute draw 3999, and it does not add a
self-heal for a stored draw with no plan. With the plan written first, that
state needs the enqueue itself to fail, which now fails the run loudly; a
recent-draws-without-matches check is still the separate piece the #231 thread
named. Deploying is part of the fix: `computeMatches` and `fetchDrawResults`
both need a redeploy, and until then the resume keeps 401ing.
