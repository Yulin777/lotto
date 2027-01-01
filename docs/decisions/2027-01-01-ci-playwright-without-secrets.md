# Playwright CI builds the web bundle without repository secrets (#58)

The Playwright job exported the web bundle with
`EXPO_PUBLIC_SUPABASE_URL: ${{ secrets.SUPABASE_URL }}`. Dependabot
pull requests never receive repository secrets, so that value was empty
there and `expo export` stopped with "EXPO_PUBLIC_SUPABASE_URL must be
set to build and test the web app". Every dependency bump therefore
arrived with a red Playwright job and no rendering coverage, which is
exactly the coverage a bump like `lucide-react-native` 0.577 to 1.96
needs: a renamed or missing glyph renders nothing while the type-check
still passes.

## Decision

The job sets both variables once, at job level, with a placeholder
fallback:

- `EXPO_PUBLIC_SUPABASE_URL`: `secrets.SUPABASE_URL || 'https://ci-placeholder.supabase.co'`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: `secrets.SUPABASE_ANON_KEY || 'ci-placeholder-anon-key'`

A real secret still wins on `main`, so nothing changes there.

## Why a placeholder is sound here

Every Supabase request in the browser is routed to a fixture
(`e2e/fixtures/supabaseMock.ts`), and no token is ever checked by a
server. The bundle only needs the variables to exist. Two constraints
keep the value honest:

- it must parse as a URL, because the fixture derives the session
  storage key `sb-<ref>-auth-token` from the first host label, and the
  bundle and the tests both read the same variable so they cannot
  disagree;
- `scripts/injectWebCsp.mjs` writes the origin into `connect-src`, and
  the CSP specs assert against the injected policy, so the placeholder
  has to be a real origin rather than a bare string.

The anon key is a public client value by design - it ships inside every
app and web bundle and is only ever a rate-limited identity, with row
level security doing the real work - so seeing it in a build artifact or
a test trace is expected, not an incident. The service role key is the
opposite and must never appear here.

Verified locally by exporting with the placeholder values and running
`scripts/injectWebCsp.mjs`: the policy came out as
`connect-src 'self' https://ci-placeholder.supabase.co`, which is what
the CSP specs expect from whatever URL the build used.

## Rejected alternatives

- Skip the job when the secret is absent: dependency bumps would lose
  the only test that renders the app, which is the check that catches
  a broken icon or layout change.
- Letting the fallback stand on `main` too: a push build that quietly
  used the placeholder project would stay green while proving nothing
  about the real deployment, so the job fails when a push run resolves to
  the placeholder.
- `pull_request_target` to reach the secrets: it runs the base branch's
  workflow with secrets in scope, which is the setup that leaks secrets
  to fork code. Not for a job that only needs a placeholder.
