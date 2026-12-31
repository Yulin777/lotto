import { test, expect } from '@playwright/test';
import { mockSupabase, setPreferences } from './fixtures/supabaseMock';

// Home is the Build tab (the app's start screen).
const screens = [
  { name: 'home-build', path: '/' },
  { name: 'analytics', path: '/analytics' },
  { name: 'results', path: '/results' },
  { name: 'my-sets', path: '/my-sets' },
  { name: 'profile', path: '/profile' },
] as const;

for (const language of ['en', 'he'] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    for (const s of screens) {
      test(`visual ${s.name} ${language} ${colorScheme}`, async ({ page }) => {
        await mockSupabase(page);
        await setPreferences(page, { language, colorScheme });
        // Results drops the latest balls one by one on first view. With reduced
        // motion the card shows the finished draw at once, so the screenshot no
        // longer depends on when during the animation it is taken.
        await page.emulateMedia({ reducedMotion: 'reduce' });
        // Saturday 2 Jan 2027, 12:00 Israel time: a draw day, prize card and countdown visible.
        await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
        await page.goto(s.path);
        await page.waitForLoadState('networkidle');
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(800);
        await expect(page).toHaveScreenshot(`${s.name}-${language}-${colorScheme}.png`, { fullPage: false });
      });
    }
  }
}
