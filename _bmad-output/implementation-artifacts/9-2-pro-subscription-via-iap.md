# Story 9.2: Pro Subscription via IAP

Status: done

## Story

As a user,
I want to subscribe to Pro to unlock unlimited features,
So that I can use all the power tools without limits.

## Acceptance Criteria

1. **AC1:** Upgrade modal shows Pro benefits, pricing, trial option
2. **AC2:** Purchase triggers platform IAP flow
3. **AC3:** Optimistic Pro access in Zustand on purchase
4. **AC4:** Server-side receipt validation via Edge Function
5. **AC5:** Handles subscription lifecycle (purchase, renewal, cancellation, restore)
6. **AC6:** Tests: modal renders, benefits display

## Dev Notes

IAP implementation uses expo-in-app-purchases or a placeholder/mock for now since the actual store setup requires Apple/Google developer accounts. The upgrade modal and subscription store are real; IAP integration is stubbed.

### File Structure

```
features/subscription/
  subscriptionStore.ts         — NEW
  useSubscription.ts           — NEW
app/modal/
  upgrade.tsx                  — MODIFY (replace placeholder)
supabase/functions/
  validateIap/index.ts         — NEW
```
