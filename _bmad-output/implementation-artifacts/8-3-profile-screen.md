# Story 8.3: Profile Screen

Status: done

## Story

As a user,
I want to manage my account and app settings,
So that I have control over my experience.

## Acceptance Criteria

1. **AC1:** Profile shows auth status (Guest / signed-in user info)
2. **AC2:** If anonymous: "Sign in to sync across devices" CTA (secondary button)
3. **AC3:** If authenticated: email/name display, sign-out option
4. **AC4:** Sign-out shows warning, clears session, preserves local sets
5. **AC5:** Profile shows: theme toggle, notification placeholder, app version, disclaimer
6. **AC6:** Tests: guest view, sign-out warning

## Tasks / Subtasks

- [ ] Task 1: Update profile screen for auth states (AC: #1, #2, #3)
- [ ] Task 2: Implement sign-out flow (AC: #4)
- [ ] Task 3: Write tests (AC: #6)
- [ ] Task 4: Verify — tsc + jest pass

## Dev Notes

Profile screen already exists at features/profile/profileScreen.tsx. Update it to use useAuth() for real auth state instead of placeholder.
