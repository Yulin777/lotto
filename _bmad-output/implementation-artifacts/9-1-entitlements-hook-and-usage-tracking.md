# Story 9.1: Entitlements Hook & Usage Tracking

Status: done

## Story

As a system,
I want to track feature usage and determine access levels,
So that free and Pro tiers are enforced correctly.

## Acceptance Criteria

1. **AC1:** useEntitlements returns { canSaveSet, canSmartPick, smartPicksRemaining, analyticsDepth, gateReason }
2. **AC2:** Contextual gateReason strings
3. **AC3:** Migration 006 creates usage_limits and subscriptions tables
4. **AC4:** Smart Pick usage tracked server-side
5. **AC5:** Set count checked against Zustand store length (10 free max)
6. **AC6:** analyticsDepth: free = last_6_months | last_30_days, Pro = all ranges
7. **AC7:** Tests verify limits, gateReason strings, analyticsDepth

## Dev Notes

### File Structure

```
supabase/migrations/
  006_create_usage_and_subscriptions.sql  — NEW
lib/
  entitlements.ts              — NEW
  entitlements.spec.ts         — NEW
```
