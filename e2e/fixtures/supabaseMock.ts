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
  /** Serve an active subscription row, so Pro comes from the server as it does in production (#38). */
  proSubscription?: boolean;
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
    if (url.pathname.startsWith('/rest/v1/subscriptions')) {
      const row = opts.proSubscription ? { status: 'active', expires_at: null } : null;
      const accept = req.headers()['accept'] || '';
      if (accept.includes('vnd.pgrst.object')) return json(row);
      return json(row ? [row] : []);
    }
    if (url.pathname.startsWith('/rest/v1/')) return json([]);
    return json({});
  });
}

/**
 * Put a signed-in session in the client's storage, so queries that need a user
 * (the subscription row that decides Pro) run instead of returning early.
 * The token is never checked by a server: every Supabase call is routed to a
 * fixture above.
 */
/**
 * The storage key supabase-js derives from the project URL: `sb-<ref>-auth-token`,
 * where the ref is the first label of the host. Hardcoding `sb-placeholder-...` only
 * worked while every build used the placeholder host: with a real SUPABASE_URL in the
 * build, the session was written under a key the client never reads, so the user was
 * silently signed out and any Pro test failed for the wrong reason.
 */
export function authStorageKey(url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '') {
  const host = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  })();
  const ref = host.split('.')[0];
  if (!ref) throw new Error('EXPO_PUBLIC_SUPABASE_URL must be set to build and test the web app');
  return `sb-${ref}-auth-token`;
}

export async function signInForTests(page: Page, userId = '00000000-0000-4000-8000-000000000001') {
  const storageKey = authStorageKey();
  await page.addInitScript(([id, key]) => {
    const session = {
      access_token: 'test-access-token',
      token_type: 'bearer',
      expires_in: 31536000,
      expires_at: Math.floor(Date.now() / 1000) + 31536000,
      refresh_token: 'test-refresh-token',
      user: { id, aud: 'authenticated', role: 'authenticated', email: 'test@example.com' },
    };
    localStorage.setItem(key as string, JSON.stringify(session));
  }, [userId, storageKey] as const);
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
