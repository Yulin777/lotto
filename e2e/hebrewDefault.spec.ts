import { test, expect } from '@playwright/test';
import { mockSupabase } from './fixtures/supabaseMock';

// The app starts in Hebrew (#72), and playwright.config.ts pins every other spec to
// English so its assertions keep working. That pin would hide a regression in the
// default, so this spec runs with empty storage: a genuinely fresh install.
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('a fresh install starts in Hebrew, right to left', () => {
  test('shows the Hebrew heading and lays the app out RTL', async ({ page }) => {
    await mockSupabase(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const hebrewTitle = page.getByText('בנה סט').first();
    await expect(hebrewTitle).toBeVisible();
    await expect(page.getByText('Build', { exact: true }).first()).toHaveCount(0);

    // The direction comes from the themed shell in app/_layout.tsx, so checking the
    // computed style on a rendered heading proves the layout, not just the strings.
    const direction = await hebrewTitle.evaluate((el) => getComputedStyle(el).direction);
    expect(direction).toBe('rtl');
  });

  test('keeps a saved choice: English storage wins over the default', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'ui-storage',
        JSON.stringify({ state: { language: 'en', colorScheme: 'light' }, version: 0 }),
      );
    });
    await mockSupabase(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    await expect(page.getByText('Build', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('בנה סט').first()).toHaveCount(0);
  });
});
