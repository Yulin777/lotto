import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The one property here that has to be read rather than exercised: `lib/supabase.ts`
 * builds its client at import time, so importing it in a spec means bootstrapping the
 * env, the polyfill and both storage adapters to ask one question about a config value.
 * A read of the config line is the cheaper, clearer guard.
 *
 * Everything else this file used to assert about implicit tokens now lives where it
 * happens: features/auth/signInScreen.spec.tsx:97 asserts the callback with hash tokens
 * is refused and never calls setSession (with :122, :154, :174, :209 for the other
 * paths), and e2e/authPkce.spec.ts drives the real callback end to end (#321).
 */
describe('Supabase auth uses PKCE', () => {
  it("creates the client with flowType: 'pkce'", () => {
    const src = readFileSync(join(__dirname, 'supabase.ts'), 'utf8');
    expect(src).toMatch(/flowType:\s*'pkce'/);
  });
});
