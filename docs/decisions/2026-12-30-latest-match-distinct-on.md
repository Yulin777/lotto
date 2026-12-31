# Read the latest match per set from a DISTINCT ON view (2026-12-30)

The latest match per set comes from the `matches_latest` view (DISTINCT ON, security invoker) instead of a 2x over-fetch with client-side dedup, and set ids are chunked (#91).
