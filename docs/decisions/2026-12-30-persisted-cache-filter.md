# Keep account state out of the persisted cache (2026-12-30)

The persisted query cache excludes the `subscription` and `usage` scopes, so a cached Pro status or Expert Pick count can never be trusted offline; match rows stay persisted for offline My Sets (#63). Main's exclusion of the full draw history stays as well (#65).
