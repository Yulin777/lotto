import { test, expect, type Page } from '@playwright/test';
import { mockSupabase, setPreferences } from './fixtures/supabaseMock';

// #225: the app rendered Hebrew while the document still said lang="en" and had no
// dir, so screen readers and browser translation treated the page as English LTR.
async function open(page: Page, language: 'en' | 'he') {
  await mockSupabase(page);
  await setPreferences(page, { language, colorScheme: 'light' });
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
}

test.describe('the document follows the active language', () => {
  test('Hebrew is lang="he" dir="rtl"', async ({ page }) => {
    await open(page, 'he');
    await expect(page.locator('html')).toHaveAttribute('lang', 'he');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('English is lang="en" dir="ltr"', async ({ page }) => {
    await open(page, 'en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('switching the language in the profile sheet updates both attributes', async ({ page }) => {
    await open(page, 'en');
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');
    // The trigger is a test id, not a label: once the sheet is open the label is
    // ambiguous. The options are radios inside the sheet, which is how #194 built
    // the picker and how rtl.spec.ts drives it.
    await page.getByTestId('language-select').click();
    await page.getByTestId('language-option-he').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'he');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });
});
