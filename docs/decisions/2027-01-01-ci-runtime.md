# CI wall-clock: cancel superseded runs, use the runner's cores (#58)

Today's CI is two jobs, `checks` (about five minutes) and `playwright`
(about seven, including the web export), so a PR waits roughly seven
minutes for a verdict and every extra push to the same PR leaves the
previous run going. The repo is public now, so minutes are free and the
thing worth optimising is **wall clock**, not spend. That changes which
of the usual tricks are worth anything.

## Taken

**Cancel superseded pull-request runs.** A `concurrency` group keyed on
workflow and ref, with `cancel-in-progress` only for `pull_request`. A
second push to a branch means the first run is answering a question
nobody is asking any more.

What that does *not* mean: `cancel-in-progress: false` protects the run
that is already executing, not one that is still queued - a newer push
can still replace a pending run in the same group. For merges to `main`
that is the behaviour we want, since two merges landing minutes apart do
not need the earlier one's verdict re-litigated; if every merge ever
needs its own untouched run, the fix is to put `github.sha` in the push
group.

**`workers: 4` for Playwright on CI.** The Playwright Docker image on a
GitHub runner has four cores and the config asked for two, so half the
runner sat idle for most of the suite. Retries stay at 0, deliberately:
the point of raising parallelism is a faster honest answer, not a faster
green.

Four workers on four cores leaves no headroom, and the file to watch is
`e2e/visual.spec.ts`: it is a screenshot loop, so it is the first place
contention would show up as a diff that is really a timing artefact. If
it starts flaking, pin that file to serial rather than dropping the
global worker count - the other specs benefit from the parallelism and
the screenshots do not.

## Not taken, and why

**Sharding the Playwright job into a matrix.** It halves wall clock
again, but each shard repeats the `npm ci` and the `expo export` (about
90 seconds of the job), and a failure now arrives as "shard 2 of 2" with
half the report. Worth revisiting if the suite doubles in size.

**Skipping the SQL specs on Dependabot PRs.** They are the cheap part -
the whole `checks` job is about five minutes including `npm ci`, and the
specs are seconds of it. Skipping them would also reintroduce the silent
pass that #55 and #127 were fixed to remove: without a database they do
not fail, they skip.

**Caching Playwright browsers.** The job runs inside
`mcr.microsoft.com/playwright`, which already ships them; there is
nothing to cache.

**Caching the web export between jobs.** It is built once, in the job
that uses it. Caching across runs would serve a stale bundle to exactly
the test whose job is to catch a stale bundle.
