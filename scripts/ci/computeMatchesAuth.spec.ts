import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// computeMatches has three callers with three different credentials:
//   - fetchDrawResults invokes it through supabase-js with the service role key;
//   - a person or a script can post with CRON_SECRET;
//   - the five-minute match-job resume in migration 029 posts with the Vault
//     secret `lotto_fetch_draw_results`, which migration 008 records as random.
// The function used to accept only the first two, so every resume 401'd at
// the function with nothing to show for it: pg_cron's net.http_post is
// fire-and-forget, and an open plan stayed open (#231). That is the same
// shape as the sendNotifications retry in #224; #330 moved that function and
// precomputeAnalytics to the shared check and missed this one. These
// assertions keep the two sides of the contract in step.
const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const code = (p: string) => read(p).replace(/\/\/.*$/gm, '');

describe('computeMatches authentication (#231)', () => {
  const fn = code('supabase/functions/computeMatches/index.ts');
  const migration = read('supabase/migrations/029_match_jobs.sql');

  it('accepts the service role key and CRON_SECRET through the shared check', () => {
    expect(fn).toMatch(/isAuthorizedFor\(log, req\.headers\.get\('Authorization'\)/);
    // Values, not just names: bearerMatches refuses an unset secret, so a
    // candidate wired to undefined would break that caller silently.
    expect(fn).toContain("{ name: 'service-role', value: serviceRoleKey }");
    expect(fn).toContain("{ name: 'cron', value: Deno.env.get('CRON_SECRET') }");
  });

  it('accepts the scheduler secret through the same check the other pipeline functions use', () => {
    const shared = code('supabase/functions/_shared/authorize.ts');
    expect(shared).toContain("rpc('lotto_check_fetch_secret'");
    expect(shared).toMatch(/candidate/);
    expect(shared).toMatch(/\^Bearer/);
  });

  it('rejects a request that carries none of them', () => {
    expect(fn).toMatch(/if \(!authorized\)/);
    expect(fn).toContain("reason: 'Unauthorized' }, 401)");
  });

  it('matches the credential the resume cron actually sends', () => {
    // If the migration renames the secret, this fails before the cron starts 401ing.
    expect(migration).toContain("vault.decrypted_secrets where name = 'lotto_fetch_draw_results'");
    expect(migration).toContain('functions/v1/computeMatches');
  });
});
