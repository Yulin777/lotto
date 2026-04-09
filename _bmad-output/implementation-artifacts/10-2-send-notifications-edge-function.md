# Story 10.2: Send Notifications Edge Function

Status: done

## Story

As a system,
I want to notify users when draw results are available,
So that users return to reveal their sets.

## Acceptance Criteria

1. **AC1:** computeMatches Edge Function invokes sendNotifications on completion
2. **AC2:** Function queries users with unrevealed matches + active push tokens
3. **AC3:** Personalized notification: "Your set matched N — tap to reveal" (best match count)
4. **AC4:** Zero matches fallback: "Tonight's results are in — tap to reveal"
5. **AC5:** Notification deep-links to My Sets tab
6. **AC6:** Respects notification preferences (only users with active tokens)
7. **AC7:** Batches notifications within platform rate limits
8. **AC8:** Logs delivery count and failures

## Dev Notes

### File Structure

```
supabase/functions/
  sendNotifications/index.ts           — NEW
  computeMatches/index.ts              — MODIFY (invoke sendNotifications)
```
