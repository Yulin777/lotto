# Story 8.1: Background Set Sync

Status: done

## Story

As a user,
I want my sets automatically synced to the cloud,
So that my data is safe and accessible if I switch devices.

## Acceptance Criteria

1. **AC1:** AppState listener triggers sync when app returns to foreground
2. **AC2:** Reconciles Zustand state with Supabase (push local changes, fetch server updates)
3. **AC3:** Offline creates synced on next connectivity
4. **AC4:** Offline deletes synced on next connectivity
5. **AC5:** Pin status synced: last-write-wins
6. **AC6:** Sync is non-blocking (UI never waits)
7. **AC7:** Sync status indicator: "All sets synced" or "Offline — changes will sync"
8. **AC8:** Indicator does not compete with Draw Day banner
9. **AC9:** Tests: sync triggers on foreground, indicator shows correct status

## Tasks / Subtasks

- [ ] Task 1: Create useSyncSets hook with AppState listener (AC: #1, #6)
- [ ] Task 2: Implement sync logic — push and pull (AC: #2, #3, #4, #5)
- [ ] Task 3: Add pending operations tracking to setStore (AC: #3, #4)
- [ ] Task 4: Create sync status indicator component (AC: #7, #8)
- [ ] Task 5: Wire into My Sets screen (AC: all)
- [ ] Task 6: Write tests (AC: #9)
- [ ] Task 7: Verify — tsc + jest pass

## Dev Notes

### Sync Strategy

Simple last-write-wins approach:
1. On foreground: fetch all user sets from Supabase
2. Compare with local Zustand sets by ID
3. Push: any local sets not in server → insert
4. Push: any locally deleted sets → delete from server
5. Pull: any server sets not in local → add to Zustand
6. Pin: compare updated_at / use local as source of truth (last-write-wins)

### Pending Operations

Add to setStore:
- `pendingInserts: string[]` — set IDs created offline
- `pendingDeletes: string[]` — set IDs deleted offline
- Track when Supabase insert fails, add to pendingInserts

### File Structure

```
features/sets/
  useSyncSets.ts              — NEW
  setStore.ts                 — MODIFY (add pending ops tracking)
  components/
    syncIndicator.tsx         — NEW
app/(tabs)/
  my-sets.tsx                 — MODIFY (add sync indicator)
features/sets/
  setStore.spec.ts            — MODIFY (add sync tests)
```
