# features/notifications

Notification permission prompt and service. Server push is sent by `supabase/functions/sendNotifications`.
- `unregisterPushNotifications()` (#107, 2026-12-30) deletes this device's `push_tokens` row only, and returns `false` when that delete failed so callers can warn. The device's Expo token is remembered under `lotto.pushToken` when it registers, which is what narrows the delete; an install that registered before that falls back to the token it would register now. It must run before `signOut()`, while the session it deletes by still exists.
