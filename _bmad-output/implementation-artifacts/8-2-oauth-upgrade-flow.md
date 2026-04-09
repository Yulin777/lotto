# Story 8.2: OAuth Upgrade Flow

Status: done

## Story

As a user,
I want to sign in with Google or Apple without losing my data,
So that my sets are tied to my identity across devices.

## Acceptance Criteria

1. **AC1:** Sign-in screen with Google + Apple buttons
2. **AC2:** Uses supabase.auth.linkIdentity() to preserve same auth.uid()
3. **AC3:** Profile screen updates to show user name/email
4. **AC4:** If linkIdentity fails: user stays anonymous, error shown, no data lost
5. **AC5:** Tests: sign-in button renders, error handling

## Tasks / Subtasks

- [ ] Task 1: Create sign-in screen component (AC: #1)
- [ ] Task 2: Implement linkIdentity flow (AC: #2, #4)
- [ ] Task 3: Create sign-in modal route (AC: #1)
- [ ] Task 4: Write tests (AC: #5)
- [ ] Task 5: Verify — tsc + jest pass

## Dev Notes

### File Structure

```
features/auth/
  signInScreen.tsx    — NEW
  signInScreen.spec.tsx — NEW
  index.ts            — MODIFY
app/modal/
  signIn.tsx          — NEW
```
