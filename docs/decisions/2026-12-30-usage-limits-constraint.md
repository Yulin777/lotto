# Add the usage_limits check as NOT VALID so old rows cannot block it (2026-12-30)

The `usage_limits` non-negative check is re-added as NOT VALID after clamping old negative rows, so a fresh environment or a restore can migrate (#110).
