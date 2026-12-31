# Check the draw-night pipeline by outcome and record it (2026-12-31)

Draw-night health is checked by outcome (matches, notifications, analytics), not only by draw freshness; results are recorded in `pipeline_health` and the checks run in GitHub Actions; the migration apply checklist lives in `docs/runbook.md` (#99, #128).

The REST check counts matches through `lotto_matches_count()` (definer, count only) because `matches` is row-level secured per user, reads notification runs by `finished_at` (the table has no `status` column), and `lotto_check_pipeline()` is revoked from client roles.
