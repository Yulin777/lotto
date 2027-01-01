# One error surface for writes, and the last hand-rolled write becomes a mutation (2027-01-01, #101)

The simple set writes (pin, delete) already ran as mutations with optimistic updates,
but each carried its own error handling, and two writes were still outside that shape:
`useRecordSmartPick` was an async function that awaited the RPC and logged a failure
with `console.warn`, and the notifications switch on Profile did its own try/catch.

- `lib/mutationError.ts` is now the one place a failed write becomes something. It
  reports to telemetry (the Sentry envelope from #40) with the mutation name as a tag,
  and it alerts the user only where they can act: a pin or delete failure, or a
  notifications toggle that could not be turned off. A failed Expert Pick record is
  bookkeeping, so it is reported and not shown.
- `useRecordSmartPick` is a real `useMutation` now: the RPC throws on failure, the
  failure goes to the shared surface, and the usage count is refetched in `onSettled`
  whatever the outcome. It still returns a `() => void`, so the generators that call it
  did not change.
- The notifications switch is a mutation with an optimistic move: the switch follows
  the user's intent immediately, a refused permission settles it back off, and a failed
  unregister restores the previous position and says the account's draw alerts may keep
  arriving.

Deliberately left alone: the tombstone sync engine (`useSyncSets`) is not CRUD and keeps
its own retry path, and `addSet` stays in the store because the local-first write and
its reassignment belong to the same step.
