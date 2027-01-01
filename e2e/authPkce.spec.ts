import { test, expect } from '@playwright/test';
import { authStorageKey, mockSupabase } from './fixtures/supabaseMock';

// PKCE: sign-in callbacks only accept a one-time ?code=. Tokens in the URL
// (implicit flow) must never create a session, and must be scrubbed from the URL.
test('web: callback with implicit-flow tokens is refused and scrubbed', async ({ page }) => {
  await mockSupabase(page);
  const tokenCalls: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/auth/v1/')) tokenCalls.push(req.method() + ' ' + new URL(req.url()).pathname);
  });
  await page.goto('/auth/callback#access_token=attacker-at&refresh_token=attacker-rt&expires_in=3600&token_type=bearer');
  await expect(page.getByText('Sign-in failed. Please try again.').first()).toBeVisible();
  // Give the router a beat before asserting the URL: it syncs history on mount,
  // so a scrub that a later sync undoes would pass this test and still leave the
  // tokens in the bar (#270).
  await page.waitForTimeout(500);
  expect(new URL(page.url()).hash).toBe('');
  const stored = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.includes('auth-token')).map((k) => localStorage.getItem(k) ?? ''),
  );
  expect(stored.join('')).not.toContain('attacker');
  expect(tokenCalls.filter((c) => c.includes('/auth/v1/user') || c.includes('/auth/v1/token'))).toEqual([]);
});

test('web: a PKCE code return is parsed and leaves a clean URL', async ({ page }) => {
  await mockSupabase(page);
  const tokenCalls: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/auth/v1/')) tokenCalls.push(new URL(req.url()).pathname);
  });
  // Seed the PKCE verifier the code was "issued" against, so the exchange reaches
  // the network instead of failing client-side for a missing verifier.
  await page.addInitScript(
    ([key]) => localStorage.setItem(key, 'test-code-verifier'),
    [`${authStorageKey()}-code-verifier`],
  );

  await page.goto('/auth/callback?code=one-time-code');

  // The request is the proof: with a verifier seeded, only a callback that
  // actually parsed its ?code= reaches /auth/v1/token. A screen that scrubbed
  // before reading its params never gets here, and the generic "Sign-in failed"
  // it shows is exactly what the implicit-flow test asserts (#270). Asserting the
  // request rather than the rendered message also keeps this out of the card's
  // timing.
  await expect
    .poll(() => tokenCalls.filter((p) => p.includes('/auth/v1/token')).length, { timeout: 15_000 })
    .toBeGreaterThan(0);

  // The router's history sync can land well after the callback's own scrub, so
  // check the URL once things have settled rather than at the first paint.
  await page.waitForTimeout(1_500);
  expect(new URL(page.url()).search).toBe('');
  expect(new URL(page.url()).hash).toBe('');
});

test('web: Google sign-in starts a PKCE flow (code_challenge in the authorize URL)', async ({ page }) => {
  await mockSupabase(page);
  let authorizeUrl = '';
  await page.route(/auth\/v1\/authorize/, async (route) => {
    authorizeUrl = route.request().url();
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>google</body></html>' });
  });
  await page.goto('/modal/signIn');
  await page.getByLabel('Sign in with Google').click();
  await expect.poll(() => authorizeUrl).not.toBe('');
  const params = new URL(authorizeUrl).searchParams;
  expect(params.get('code_challenge')).toBeTruthy();
  expect(params.get('code_challenge_method')).toBe('s256');
});
