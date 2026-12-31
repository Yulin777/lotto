# Profile account actions live in a hook (2026-12-31)

Profile's destructive account actions moved to `useAccountActions` (sign-out, delete account, local wipe) so they are testable without rendering the screen (#96). Sign-out keeps main's push-token removal, now inside the hook (#107).
