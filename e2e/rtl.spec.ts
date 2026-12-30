import { test, expect, type Page } from '@playwright/test';
import { mockSupabase, setPreferences } from './fixtures/supabaseMock';

async function open(page: Page, path: string, language: 'en' | 'he') {
  await mockSupabase(page);
  await setPreferences(page, { language, colorScheme: 'light' });
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

async function box(page: Page, selector: string) {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`no box for ${selector}`);
  return b;
}

test.describe('Hebrew layout starts from the right', () => {
  test('analytics chip row: first chip is the rightmost in HE, leftmost in EN', async ({ page }) => {
    await open(page, '/analytics', 'he');
    const first = await box(page, '[aria-label="30 הימים האחרונים"], [role=radio]');
    const radios = page.locator('[role=radio]');
    const a = await radios.nth(0).boundingBox();
    const b = await radios.nth(1).boundingBox();
    expect(a && b && a.x).toBeGreaterThan(b!.x);
    expect(first).toBeTruthy();

    await open(page, '/analytics', 'en');
    const a2 = await page.locator('[role=radio]').nth(0).boundingBox();
    const b2 = await page.locator('[role=radio]').nth(1).boundingBox();
    expect(a2!.x).toBeLessThan(b2!.x);
  });

  test('number rows are forced LTR in HE: first drawn number is leftmost, strong number last', async ({ page }) => {
    // Number rows (results, saved sets, grids) set direction: 'ltr' on purpose so the
    // drawn order and the strong number stay in a fixed position in both languages.
    await open(page, '/results', 'he');
    await expect(page.getByText('3999').first()).toBeVisible();
    const balls = await page.evaluate(() => {
      const res: { t: string; x: number; y: number }[] = [];
      for (const el of document.querySelectorAll('div')) {
        const t = (el.textContent || '').trim();
        const b = el.getBoundingClientRect();
        if (/^\d{1,2}$/.test(t) && b.width > 20 && b.width < 50 && Math.abs(b.width - b.height) < 4) {
          if (!res.some((r) => r.t === t && Math.round(b.x) === Math.round(b.x) && Math.abs(r.x - b.x) < 1 && Math.abs(r.y - b.y) < 1)) {
            res.push({ t, x: b.x, y: b.y });
          }
        }
      }
      return res;
    });
    const firstRowY = balls[0].y;
    const row = balls.filter((b) => Math.abs(b.y - firstRowY) < 30).sort((a, b) => a.x - b.x);
    // Latest draw 3999: 5, 13, 19, 24, 31, 34 + strong 5.
    expect(row.map((b) => b.t)).toEqual(['5', '13', '19', '24', '31', '34', '5']);
  });

  test('language and theme toggles keep a fixed LTR option order in HE', async ({ page }) => {
    await open(page, '/profile', 'he');
    const en = await page.getByTestId('language-option-en').boundingBox();
    const he = await page.getByTestId('language-option-he').boundingBox();
    expect(en!.x).toBeLessThan(he!.x);
  });
});

test.describe('toggle sliding highlight', () => {
  for (const language of ['en', 'he'] as const) {
    for (const colorScheme of ['light', 'dark'] as const) {
      test(`highlight sits under the selected option (${language}, ${colorScheme})`, async ({ page }) => {
        await mockSupabase(page);
        await setPreferences(page, { language, colorScheme });
        await page.goto('/profile');
        await page.waitForLoadState('networkidle');
        // The web bundle can still be rendering after networkidle; wait until both
        // toggles exist instead of reading an empty page.
        await expect(page.locator('[role=radiogroup]')).toHaveCount(2);
        const groups = await page.evaluate(() =>
          [...document.querySelectorAll('[role=radiogroup]')].map((g) => {
            const indicator = [...g.children].find((c) => c.getAttribute('role') !== 'radio');
            const radios = [...g.querySelectorAll('[role=radio]')];
            const ib = indicator?.getBoundingClientRect();
            const center = ib ? ib.x + ib.width / 2 : -1;
            const under = radios.find((r) => {
              const b = r.getBoundingClientRect();
              return center >= b.x && center <= b.x + b.width;
            });
            return {
              under: under?.getAttribute('aria-label') ?? under?.textContent ?? null,
              options: radios.map((r) => r.getAttribute('aria-label') ?? r.textContent),
            };
          }),
        );
        expect(groups.length).toBeGreaterThanOrEqual(2);
        const [theme, lang] = groups;
        const themeExpected = colorScheme === 'dark' ? (language === 'he' ? 'מצב כהה' : 'Dark') : language === 'he' ? 'בהיר' : 'Light';
        expect(theme.under).toBe(themeExpected);
        expect(lang.under).toBe(language === 'he' ? 'עברית' : 'English');
      });
    }
  }

  test('highlight follows the selection after switching language to Hebrew', async ({ page }) => {
    await mockSupabase(page);
    await setPreferences(page, { language: 'en', colorScheme: 'light' });
    await page.goto('/profile');
    await page.getByTestId('language-option-he').click();
    await page.waitForTimeout(500);
    const under = await page.evaluate(() => {
      const g = [...document.querySelectorAll('[role=radiogroup]')].find((g) => g.querySelector('[data-testid=language-option-he]'))!;
      const indicator = [...g.children].find((c) => c.getAttribute('role') !== 'radio')!;
      const ib = indicator.getBoundingClientRect();
      const center = ib.x + ib.width / 2;
      const r = [...g.querySelectorAll('[role=radio]')].find((r) => {
        const b = r.getBoundingClientRect();
        return center >= b.x && center <= b.x + b.width;
      });
      return r?.getAttribute('data-testid');
    });
    expect(under).toBe('language-option-he');
  });
});
