# Make pin and delete optimistic mutations with rollback (2026-12-31)

Pin and delete go through `useMutation` with an optimistic store update, rollback and a visible error; the local-first sync engine keeps its own path (#101).
