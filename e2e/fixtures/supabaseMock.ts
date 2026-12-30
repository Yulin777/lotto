import type { Page, Route } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

export const draws = JSON.parse(fs.readFileSync(path.join(__dirname, 'draws.json'), 'utf8'));
export const archive: [number, string, number[], number, number][] = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', '..', 'lib', 'fixtures', 'archiveDraws.json'), 'utf8'),
);

export interface MockOptions {
  matches?: Record<string, unknown>[];
  nextDraw?: Record<string, unknown> | null;
}

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

/** Serve every Supabase request from fixtures; nothing leaves the machine. */
export async function mockSupabase(page: Page, opts: MockOptions = {}) {
  await page.route(/supabase\.co/, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.startsWith('/auth/')) {
      // Stay signed out: the app works offline and never writes to the network.
      return json({ error: 'mocked', error_description: 'auth disabled in tests' }, 400);
    }
    if (url.pathname.startsWith('/rest/v1/draws')) return json(draws);
    if (url.pathname.startsWith('/rest/v1/next_draw')) {
      const row = opts.nextDraw === undefined
        ? { draw_number: 4000, jackpot: 5000000, double_jackpot: 10000000, sales_close: null }
        : opts.nextDraw;
      const accept = req.headers()['accept'] || '';
      if (accept.includes('vnd.pgrst.object')) return json(row);
      return json(row ? [row] : []);
    }
    if (url.pathname.startsWith('/rest/v1/matches')) return json(opts.matches ?? []);
    if (url.pathname.startsWith('/rest/v1/')) return json([]);
    return json({});
  });
}

export async function setPreferences(
  page: Page,
  prefs: { language?: 'en' | 'he'; colorScheme?: 'light' | 'dark' | 'system'; devProOff?: boolean },
) {
  await page.addInitScript((p) => {
    if (p.language || p.colorScheme) {
      localStorage.setItem(
        'ui-storage',
        JSON.stringify({ state: { language: p.language ?? 'en', colorScheme: p.colorScheme ?? 'system' }, version: 0 }),
      );
    }
    if (p.devProOff) localStorage.setItem('lotto-dev-pro-disabled', '1');
  }, prefs);
}
