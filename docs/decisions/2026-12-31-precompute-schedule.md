# Schedule precomputeAnalytics daily (2026-12-31)

precomputeAnalytics runs daily on pg_cron (03:17 UTC) as well as after a new draw; fetchDrawResults retries it once and reports a failure as a failed run instead of a 200; the Analytics footer shows the cache's `computed_at` date (#100).
