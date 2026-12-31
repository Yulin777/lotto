import { test, expect } from '@playwright/test';
import { mockSupabase } from './fixtures/supabaseMock';

// #48: the exported page carries the Content-Security-Policy as the first tag
// in <head>. These tests check that a real browser enforces it and that the
// app still loads under it.

test('CSP meta is the first tag in head of the exported page', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toMatch(/<head[^>]*><meta http-equiv="Content-Security-Policy"/);
  expect(html).toContain("script-src 'self'");
});

for (const path of ['/', '/results', '/analytics', '/profile']) {
  test(`app loads under the CSP with no violations: ${path}`, async ({ page }) => {
    await mockSupabase(page);
    await page.addInitScript(() => {
      (window as unknown as { __csp: string[] }).__csp = [];
      document.addEventListener('securitypolicyviolation', (e) => {
        (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`);
      });
    });
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#root')).not.toBeEmpty();
    const violations = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
    expect(violations).toEqual([]);
  });
}

test('CSP blocks a script injected from another origin', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const blocked = await page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        document.addEventListener('securitypolicyviolation', (e) => resolve(e.violatedDirective), { once: true });
        const s = document.createElement('script');
        s.src = 'https://example.com/injected.js';
        document.head.appendChild(s);
        setTimeout(() => resolve(null), 3000);
      }),
  );
  expect(blocked).toMatch(/script-src/);
});

test('CSP blocks a network call to another Supabase project', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const blocked = await page.evaluate(
    () =>
      new Promise<string | null>((resolve) => {
        document.addEventListener('securitypolicyviolation', (e) => resolve(e.violatedDirective), { once: true });
        fetch('https://someone-else.supabase.co/rest/v1/').catch(() => {});
        setTimeout(() => resolve(null), 3000);
      }),
  );
  expect(blocked).toMatch(/connect-src/);
});
