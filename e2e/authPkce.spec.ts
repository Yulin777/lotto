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

/**
 * The return leg of a PKCE flow (#289). The two specs above prove the app starts a
 * PKCE flow and refuses implicit tokens; this one proves the code that comes back
 * is actually exchanged, which is the half that three earlier attempts could not
 * make discriminate: they asserted rendered copy and timed out, or asserted a token
 * request that never fired because the verifier was seeded under a key this build's
 * client does not read.
 */
const VERIFIER = 'test-verifier-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOP';

/** A signed-in payload: isSignedIn() is !!session && !session.user.is_anonymous. */
const pkceSession = () => ({
  access_token: 'pkce-access-token',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'pkce-refresh-token',
  user: {
    id: '00000000-0000-4000-8000-000000000042',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'pkce@example.com',
    is_anonymous: false,
  },
});

test('web: a real PKCE return exchanges the code and leaves no callback entry behind (#289)', async ({ page }) => {
  await mockSupabase(page);
  // The shared mock refuses every /auth/* route on purpose, so this spec narrows
  // just the token endpoint. Routes registered later win in Playwright.
  const tokenCalls: { url: string; body: string }[] = [];
  await page.route(/\/auth\/v1\/token/, async (route) => {
    tokenCalls.push({ url: route.request().url(), body: route.request().postData() ?? '' });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(pkceSession()),
    });
  });

  // Seed the verifier under the key this build's client actually reads. The ref in
  // that key comes from EXPO_PUBLIC_SUPABASE_URL, which differs between a local run
  // and CI, which is why authStorageKey() derives it instead of hardcoding it.
  //
  // The value is JSON: auth-js reads every storage entry through getItemAsync, which
  // JSON.parses it and treats a parse failure as absent. A raw verifier string is
  // therefore unreadable even though the key looks right, and the exchange fails with
  // "PKCE code verifier not found in storage" before it ever reaches the network.
  const verifierKey = `${authStorageKey()}-code-verifier`;
  await page.addInitScript(([key, verifier]) => {
    localStorage.setItem(key as string, JSON.stringify(verifier));
  }, [verifierKey, VERIFIER] as const);

  // One entry first, so history.length is comparable: the callback navigation must
  // not add an entry of its own (replace-to-push would).
  await page.goto('/');
  const historyBefore = await page.evaluate(() => history.length);

  await page.goto('/auth/callback?code=test-auth-code');

  // Count PKCE exchanges only (#303): a refresh grant in the same window is
  // other auth traffic, and coupling this assertion to it would fail the spec
  // for a reason unrelated to the exchange. grant_type is in the query string;
  // auth_code and code_verifier are the JSON body.
  const pkceCalls = () =>
    tokenCalls.filter((c) => new URL(c.url).searchParams.get('grant_type') === 'pkce');
  await expect.poll(() => pkceCalls().length).toBe(1);
  // The seeded verifier has to be in the request: an exchange with an empty
  // verifier would mean the seed was never read.
  const body = JSON.parse(pkceCalls()[0].body) as { auth_code?: string; code_verifier?: string };
  expect(body.auth_code).toBe('test-auth-code');
  expect(body.code_verifier).toBe(VERIFIER);

  // The clean URL is asserted after the signed-in signal, not before: this proves
  // the exchange and the scrub coexist rather than one pre-empting the other.
  await expect(page).toHaveURL(/\/profile/);
  const after = new URL(page.url());
  expect(after.search).toBe('');
  expect(after.hash).toBe('');

  // And the callback entry is gone from the back stack, not just cleaned in place:
  // the post-sign-in navigation replaced it rather than stacking another entry.
  expect(await page.evaluate(() => history.length)).toBe(historyBefore + 1);
  await page.goBack();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
  expect(page.url()).not.toContain('/auth/callback');
  expect(page.url()).not.toContain('code=');
});

test('web: without a seeded verifier the return is refused and no PKCE exchange is attempted (#289)', async ({ page }) => {
  await mockSupabase(page);
  const tokenPosts: string[] = [];
  await page.route(/\/auth\/v1\/token/, async (route) => {
    tokenPosts.push(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(pkceSession()),
    });
  });

  await page.goto('/auth/callback?code=test-auth-code');

  // The negative control is precise: no PKCE exchange. Other auth traffic (session
  // reads, a refresh grant) may still happen and is not what this is about, so the
  // filter keys on the grant_type parameter, not on the token endpoint (#303).
  // No fixed wait: the failure card is the app's own signal that the exchange
  // attempt is over, so once it is visible a PKCE POST would already have fired.
  await expect(page.getByText('Sign-in failed. Please try again.').first()).toBeVisible();
  await expect
    .poll(() =>
      tokenPosts.filter((u) => new URL(u).searchParams.get('grant_type') === 'pkce'),
    )
    .toEqual([]);
});
