import { test, expect, type Page } from '@playwright/test';
import { mockSupabase, setPreferences } from './fixtures/supabaseMock';

// Labels exist across the app, but nothing verified they stay: a new screen, a renamed
// translation key or a dropped prop regressed silently, and the failure is invisible to
// everyone not using a screen reader (#92). This walks the main flows and fails on any
// visible control a screen reader would announce as nothing.

const ROUTES = ['/', '/results', '/my-sets', '/analytics', '/profile'] as const;

async function open(page: Page, path: string) {
  await mockSupabase(page);
  await setPreferences(page, { language: 'en', colorScheme: 'light' });
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

/** Visible controls with no accessible name: no aria-label, no aria-labelledby, no text. */
async function namelessControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selector = [
      'button',
      '[role=button]',
      '[role=switch]',
      '[role=radio]',
      '[role=tab]',
      '[role=checkbox]',
      'a[href]',
      'input',
    ].join(',');
    const named = (el: Element) => {
      const label = (el.getAttribute('aria-label') ?? '').trim();
      const labelledBy = el.getAttribute('aria-labelledby');
      const text = (el.textContent ?? '').trim();
      const title = (el.getAttribute('title') ?? '').trim();
      const placeholder = (el.getAttribute('placeholder') ?? '').trim();
      return Boolean(label || labelledBy || text || title || placeholder);
    };
    return Array.from(document.querySelectorAll(selector))
      .filter((el) => {
        const style = window.getComputedStyle(el);
        if (style.visibility === 'hidden' || style.display === 'none') return false;
        if (el.getAttribute('aria-hidden') === 'true') return false;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        return !named(el);
      })
      .map((el) => `${el.tagName.toLowerCase()} ${el.outerHTML.slice(0, 140)}`);
  });
}

test.describe('every visible control has an accessible name (#92)', () => {
  for (const path of ROUTES) {
    test(`${path} in English`, async ({ page }) => {
      await open(page, path);
      expect(await namelessControls(page)).toEqual([]);
    });
  }

  test('/profile in Hebrew', async ({ page }) => {
    await open(page, '/profile');
    await setPreferences(page, { language: 'he', colorScheme: 'light' });
    await page.reload();
    await page.waitForLoadState('networkidle');
    expect(await namelessControls(page)).toEqual([]);
  });
});
