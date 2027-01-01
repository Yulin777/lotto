import { test, expect, type Page } from '@playwright/test';
import { mockSupabase, setPreferences } from './fixtures/supabaseMock';

// Visual-regression matrix: every surface below is shot in
// light/dark x EN/HE (RTL). Baselines live in e2e/screenshots/ and
// only match inside the Playwright Docker image CI uses
// (mcr.microsoft.com/playwright:v1.66.1-noble) — regenerate with
// `npm run test:visual:update`, never outside Docker, and review
// the PNG diff like code. A deliberate token change must fail
// these screenshots; that is the regression net (#282).
//
// Stability measures, shared by every shot (not a determinism
// guarantee — shoot() still settles on network-idle plus a fixed
// wait): Supabase is fixture-mocked, the clock is fixed to a draw
// day, reduced motion stills the results drop, Skeleton pulse
// and Sheet fade, and fonts are awaited before the shutter.

type Language = 'en' | 'he';
type ColorScheme = 'light' | 'dark';

async function prepare(page: Page, language: Language, colorScheme: ColorScheme) {
  await mockSupabase(page);
  await setPreferences(page, { language, colorScheme });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Saturday 2 Jan 2027, 12:00 Israel time: a draw day, prize card and countdown visible.
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
}

async function shoot(page: Page, name: string) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: false });
}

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
        await prepare(page, language, colorScheme);
        await page.goto(s.path);
        await shoot(page, `${s.name}-${language}-${colorScheme}`);
      });
    }
  }
}

// DS migrated screens + primitive gallery (#282). Upgrade is the
// DS-5 proof screen, delete-confirm the DS-7/DS-9 Sheet screen;
// the gallery sections cover representative variants/states of
// each primitive in-viewport — representative, not exhaustive
// (components/dsGallery.tsx, localhost/dev only).
const gallerySections = ['type', 'actions', 'rows'] as const;

for (const language of ['en', 'he'] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`visual upgrade ${language} ${colorScheme}`, async ({ page }) => {
      await prepare(page, language, colorScheme);
      await page.goto('/modal/upgrade');
      await expect(page.getByTestId('upgrade-title')).toBeVisible();
      await shoot(page, `upgrade-${language}-${colorScheme}`);
    });

    for (const section of gallerySections) {
      test(`visual ds-gallery-${section} ${language} ${colorScheme}`, async ({ page }) => {
        await prepare(page, language, colorScheme);
        await page.goto(`/ds-gallery?section=${section}`);
        await expect(page.getByTestId('ds-gallery')).toBeVisible();
        await shoot(page, `ds-gallery-${section}-${language}-${colorScheme}`);
      });
    }

    test(`visual ds-gallery-sheet ${language} ${colorScheme}`, async ({ page }) => {
      await prepare(page, language, colorScheme);
      await page.goto('/ds-gallery?section=sheet');
      await page.getByTestId('gallery-open-sheet').click();
      await expect(page.getByTestId('gallery-sheet')).toBeVisible();
      await shoot(page, `ds-gallery-sheet-${language}-${colorScheme}`);
    });

    test(`visual delete-confirm ${language} ${colorScheme}`, async ({ page }) => {
      await prepare(page, language, colorScheme);
      // One seeded set, so My Sets renders a card whose long-press
      // menu is the only path to the delete-confirm sheet.
      await page.addInitScript(() => {
        localStorage.setItem(
          'sets-storage',
          JSON.stringify({
            state: {
              sets: [
                {
                  id: '22222222-2222-4222-8222-222222222222',
                  userId: '',
                  numbers: [2, 5, 13, 19, 24, 31],
                  strongNumber: 5,
                  setSize: 6,
                  isDoubleLotto: false,
                  isPinned: false,
                  source: 'manual',
                  filterConfig: null,
                  createdAt: '2026-12-28T10:00:00Z',
                },
              ],
              pendingDeletes: [],
            },
            version: 0,
          }),
        );
      });
      await page.goto('/my-sets');
      const cardLabel = language === 'he' ? 'סט שמור: 2 5 13 19 24 31' : 'Saved set: 2 5 13 19 24 31';
      const card = page.getByLabel(cardLabel);
      await expect(card).toBeVisible();
      const box = await card.boundingBox();
      if (!box) throw new Error('seeded set card has no bounding box');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      // SetCard opens its menu on a 400ms long press.
      await page.waitForTimeout(700);
      await page.mouse.up();
      await page.getByRole('button', { name: language === 'he' ? 'מחיקה' : 'Delete', exact: true }).click();
      await expect(page.getByTestId('delete-sheet-title')).toBeVisible();
      await shoot(page, `delete-confirm-${language}-${colorScheme}`);
    });
  }
}
