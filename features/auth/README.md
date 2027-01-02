# features/auth

Anonymous sign-in on start, optional Google sign-in (`signInScreen.tsx`, `app/auth/callback.tsx`). The OAuth steps both flows share (redirect, provider start, PKCE exchange / implicit-token refusal) live in `oauthFlow.ts` (#67). Local sets sync to the account on sign-in.
