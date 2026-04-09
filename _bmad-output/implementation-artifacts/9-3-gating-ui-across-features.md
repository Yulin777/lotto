# Story 9.3: Gating UI Across Features

Status: done

## Story

As a user,
I want clear visual indicators of what's Pro and easy upgrade paths,
So that I understand the value of Pro without feeling blocked.

## Acceptance Criteria

1. **AC1:** Set limit: Save disabled at 10, inline text + upgrade CTA
2. **AC2:** Smart Pick limit: Guru Pick gate fully active via useEntitlements
3. **AC3:** Bulk save limit: swipe blocked when canSaveSet is false
4. **AC4:** Analytics depth: Pro time ranges gated via useEntitlements
5. **AC5:** All gates inline and contextual, never dead ends
6. **AC6:** Tests: gate renders when limit hit

## Dev Notes

Wire useEntitlements into existing components. Update ProGate to use real entitlements.
