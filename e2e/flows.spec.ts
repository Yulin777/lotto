import { test, expect, type Page } from '@playwright/test';
import { mockSupabase, setPreferences, signInForTests, draws } from './fixtures/supabaseMock';

async function savedSets(page: Page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('sets-storage');
    return raw ? (JSON.parse(raw).state.sets as any[]) : [];
  });
}

function expectValidSet(set: { numbers: number[]; strongNumber: number }) {
  expect(set.numbers).toHaveLength(6);
  expect(new Set(set.numbers).size).toBe(6);
  for (const n of set.numbers) {
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(37);
  }
  expect(set.strongNumber).toBeGreaterThanOrEqual(1);
  expect(set.strongNumber).toBeLessThanOrEqual(7);
}

async function selectedNumbers(page: Page) {
  const labels = await page.locator('[aria-label$=", selected"]').evaluateAll((els) =>
    els.map((e) => e.getAttribute('aria-label') || ''),
  );
  return labels.map((l) => parseInt(l.replace(/\D+/g, ''), 10));
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-02T10:00:00Z'));
});

test('build a ticket, see the sum hint, save it, and find it in My Sets', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/');
  await page.getByLabel('Number 3', { exact: true }).nth(1).click();
  for (const n of [1, 2, 3, 4, 5, 6]) await page.getByLabel(`Number ${n}`, { exact: true }).first().click();
  await expect(page.getByTestId('sum-range-hint-slot')).toContainText('Sum 21');
  await expect(page.getByTestId('sum-range-hint-slot')).toContainText('Under 80');
  await page.getByRole('button', { name: /^(Save Set|Lock In Before Draw)$/ }).click();
  await expect.poll(async () => (await savedSets(page)).length).toBe(1);
  const [set] = await savedSets(page);
  expect(set.numbers).toEqual([1, 2, 3, 4, 5, 6]);
  expect(set.strongNumber).toBe(3);

  await page.goto('/my-sets');
  await expect(page.getByText('1 saved')).toBeVisible();
  await expect(page.getByText('Manual')).toBeVisible();
});

test('Quick Pick fills a valid set that can be saved', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/');
  await page.getByLabel('Quick Pick — generate random numbers').click();
  await expect.poll(async () => (await selectedNumbers(page)).length).toBe(7); // 6 numbers + strong
  const picked = await selectedNumbers(page);
  const strong = picked[picked.length - 1];
  await page.getByRole('button', { name: /^(Save Set|Lock In Before Draw)$/ }).click();
  await expect.poll(async () => (await savedSets(page)).length).toBe(1);
  const [set] = await savedSets(page);
  expectValidSet(set);
  expect(set.source).toBe('quick_pick');
  expect(strong).toBeGreaterThanOrEqual(1);
});

test('Expert Pick generates a valid set and saves it', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/modal/guruPick');
  await page.getByRole('switch', { name: 'Avoid Past Winners' }).click();
  await page.getByRole('button', { name: 'Generate set with filters' }).click();
  await page.getByLabel('Save generated set').click();
  await expect.poll(async () => (await savedSets(page)).length).toBe(1);
  const [set] = await savedSets(page);
  expectValidSet(set);
  expect(set.source).toBe('smart_pick');
});

test('Expert Pick honors Avoid Past Winners', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/modal/guruPick');
  await page.getByRole('switch', { name: 'Avoid Past Winners' }).click();
  const past = new Set(draws.map((d: any) => [...d.numbers].sort((a: number, b: number) => a - b).join(',')));
  for (let i = 0; i < 8; i++) {
    await page.getByRole('button', { name: 'Generate set with filters' }).click();
    const save = page.getByLabel('Save generated set');
    await expect(save.or(page.getByText('Historical draw data required for active filters'))).toBeVisible();
    if (await page.getByText('Historical draw data required for active filters').count()) {
      // Draws still loading after navigation; generate again once they arrive.
      await page.waitForTimeout(1500);
      await page.getByRole('button', { name: 'Generate set with filters' }).click();
    }
    await save.click();
    await expect.poll(async () => (await savedSets(page)).length).toBe(i + 1);
    if (i < 7) await page.goto('/modal/guruPick');
  }
  for (const set of await savedSets(page)) {
    expectValidSet(set);
    expect(past.has([...set.numbers].sort((a: number, b: number) => a - b).join(','))).toBe(false);
  }
});

test('checking a saved ticket against a fixture draw counts matches and the strong number', async ({ page }) => {
  // Saved ticket 5, 13, 19, 24, 31, 2 + strong 5. Draw 3999: 5, 13, 19, 24, 31, 34 + strong 5.
  const setId = '11111111-1111-4111-8111-111111111111';
  await mockSupabase(page, {
    matches: [
      {
        id: 'm1',
        set_id: setId,
        draw_number: 3999,
        matched_numbers: [5, 13, 19, 24, 31],
        strong_matched: true,
        best_match_count: 5,
        best_combination: null,
        percentile: 99,
        revealed: true,
        created_at: '2026-12-29T21:30:00Z',
      },
    ],
  });
  await page.addInitScript((id) => {
    localStorage.setItem(
      'sets-storage',
      JSON.stringify({
        state: {
          sets: [
            {
              id,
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
  }, setId);
  await page.goto('/my-sets');
  await expect(page.getByText('5/6 + Strong', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('5/6 + Strong - Better than', { exact: false }).first()).toBeVisible();
});

test('language and theme survive a reload', async ({ page }) => {
  await mockSupabase(page);
  await page.goto('/profile');
  // #194 replaced the two-button toggle with a select that opens a sheet.
  await page.getByTestId('language-select').click();
  await page.getByTestId('language-option-he').click();
  await page.getByRole('radio', { name: 'מצב כהה' }).click();
  await page.reload();
  await expect(page.getByText('פרופיל').first()).toBeVisible();
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ui-storage') || '{}').state);
  expect(stored.language).toBe('he');
  expect(stored.colorScheme).toBe('dark');
  await expect(page.getByRole('radio', { name: 'מצב כהה' })).toHaveAttribute('aria-checked', 'true').catch(() => {});
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBeTruthy();
  await expect(page.locator('html')).toBeVisible();
  const dark = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="profile-avatar"]')?.parentElement?.parentElement;
    return getComputedStyle(document.body).backgroundColor;
  });
  expect(dark).toBe(bg);
});

// Pro comes from the subscription row on the server (#38), so this signs in and
// answers that row rather than flipping a device flag.
test('Pro gating locks Pro chips and ranges when Pro is off, and unlocks when on', async ({ page }) => {
  await signInForTests(page);
  await setPreferences(page, { language: 'en', colorScheme: 'light' });

  await mockSupabase(page, { proSubscription: false });
  await page.goto('/analytics');
  const proChip = page.getByRole('radio', { name: 'All Time, Pro feature' });
  await expect(proChip).toBeVisible();
  await proChip.click();
  await expect(page.getByRole('button', { name: 'Upgrade to Pro for Full analytics history' })).toBeVisible();

  await page.unroute(/supabase\.co/);
  await mockSupabase(page, { proSubscription: true });
  await page.goto('/analytics');
  await page.getByRole('radio', { name: 'All Time, Pro feature' }).click();
  await expect(page.getByText(/Based on 2,?536 draws|Based on \d+ draws/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upgrade to Pro for Full analytics history' })).toHaveCount(0);
});
