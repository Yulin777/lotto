# Story 10.1: Notification Registration & Permissions

Status: done

## Story

As a user,
I want to control whether I receive notifications,
So that I'm informed about results without being bothered.

## Acceptance Criteria

1. **AC1:** After saving first set, non-blocking prompt: "Get notified when results are in?" with Enable / Later
2. **AC2:** Enable → request permission via expo-notifications → on granted, save push token to Supabase push_tokens
3. **AC3:** Migration 007 creates push_tokens table (id UUID PK, user_id FK, token text, platform text, created_at). Unique (user_id, token). RLS: users manage own rows.
4. **AC4:** Later → dismissed. Re-prompt on next draw day (once more only, then never again).
5. **AC5:** OS permission denied → no further prompts. Profile toggle shows "Enable in Settings" link.
6. **AC6:** Permission state tracked in Zustand UI store
7. **AC7:** Profile settings shows notification toggle reflecting OS permission state
8. **AC8:** Toggling off in Profile deletes push token from Supabase
9. **AC9:** Tests: prompt shown on first save, token registration mock

## Dev Notes

### File Structure

```
supabase/migrations/
  007_create_push_tokens.sql           — NEW
features/notifications/
  useNotificationPrompt.ts             — NEW
  notificationService.ts               — NEW
  notificationPrompt.tsx               — NEW
features/ui/uiStore.ts                 — MODIFY (add notification permission state)
features/profile/profileScreen.tsx     — MODIFY (add notification toggle)
```
