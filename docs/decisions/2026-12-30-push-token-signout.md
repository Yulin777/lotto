# Sign-out removes this device's push token (2026-12-30)

Sign-out removes this device's push token before the session ends, and drops the local session when the server is unreachable instead of blocking sign-out (#107). Main already removed the token; this keeps that and adds the offline fallback, so a user without a network is not trapped in the account.
