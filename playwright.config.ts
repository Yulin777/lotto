import { defineConfig } from '@playwright/test';

// Runs against the static web export (dist/). Baselines are generated in the
// official Playwright Docker image so local and CI renders match.
export default defineConfig({
  testDir: './e2e',
  snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // The Playwright image on a GitHub runner has 4 cores. At 2 workers the suite sat
  // on a core and a half for most of its run; 4 uses the runner and halves the wall
  // clock. Retries stay at 0, so a real flake still shows up as a failure rather than
  // being retried away.
  workers: process.env.CI ? 4 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: 'http://localhost:4173',
    // The app starts in Hebrew (#72). Every spec below asserts English copy unless it
    // asks for Hebrew explicitly, so pin the saved choice for every context.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:4173',
          localStorage: [
            {
              name: 'ui-storage',
              value: JSON.stringify({ state: { language: 'en', colorScheme: 'system' }, version: 0 }),
            },
          ],
        },
      ],
    },
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    timezoneId: 'Asia/Jerusalem',
    locale: 'en-US',
    colorScheme: 'light',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/serveStatic.mjs dist 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
