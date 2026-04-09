# Story 5.2: Lock-In CTA & FAB Pulse

Status: done

## Story

As a user,
I want the Save button to feel urgent on draw days and the Build tab to beckon me,
So that I'm motivated to lock in my sets before the draw.

## Acceptance Criteria

1. **AC1:** On draw day, Save button text changes to "Lock In Before Draw"
2. **AC2:** Lock In button uses draw day gradient (red->gold) instead of primary fill
3. **AC3:** After results arrive, button reverts to "Save" with primary fill
4. **AC4:** On draw day, center FAB has subtle pulse glow (withRepeat, ~2s cycle)
5. **AC5:** If Reduce Motion: static glow ring instead of animated pulse
6. **AC6:** Pulse stops on non-draw day
7. **AC7:** Tests verify button text and gradient for draw day vs normal

## Tasks / Subtasks

- [ ] Task 1: Update SaveButton to accept draw day mode
- [ ] Task 2: Add FAB pulse animation to tab layout
- [ ] Task 3: Write tests
- [ ] Task 4: Verify -- tsc + jest

## Dev Notes

### File Locations

| File | Purpose |
|------|---------|
| `features/sets/components/saveButton.tsx` | Add isDrawDay prop (MODIFY) |
| `app/(tabs)/_layout.tsx` | Add FAB pulse animation (MODIFY) |
| `features/sets/buildScreen.tsx` | Pass isDrawDay to SaveButton (MODIFY) |

## Dev Agent Record

### Agent Model Used

Claude Opus 4.6
