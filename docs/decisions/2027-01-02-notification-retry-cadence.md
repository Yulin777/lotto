# The notification retry wakes the disk 196 times a week, not 1,008 (2027-01-02, #319)

`lotto-notification-retry` (018) ran every ten minutes around the clock: 1,008 pg_cron
wake-ups a week, each one a query that almost always finds nothing. It exists for one
state — a `notification_runs` row whose run died mid-send — and that state is rare.

It now runs:

- every 30 minutes through a draw night: Tuesday and Saturday `19:00-23:59` UTC plus
  `00:00-01:59` the following day, mirroring `lotto-sync-draw-night` in 010;
- hourly the rest of the week, under the existing job name so pg_cron replaces the old
  schedule rather than running both.

196 wakes a week instead of 1,008.

**Why the out-of-window schedule stays.** The tempting version is draw-window only, on the
theory that a notification run can only exist around a draw. It can: `lotto-sync-hourly`
(010:27) runs every hour, inserts a late-published draw and calls `sendNotifications`, which
is what writes the run row. And the retry is the only thing that clears a stuck run, so a
run that started at 03:07 and died would not be retried until the next draw night, up to
three days later. That changes when people get their notification, which is app behaviour,
so the cadence drops but does not disappear.

**What did not change.** The predicate (a claim open past the fifteen-minute timeout, newest
draw first), the request body, the endpoint, and the apply-time guard that fails when the
Vault secret is missing. This migration changes when the job runs, not what it does.

**The cost.** Worst-case delay between a run going stale and being retried is 30 minutes
inside the window (it was 10) and 60 minutes outside it (it was 10). Both are bounded and
both are visible in `docs/backend.md`'s schedule table.
