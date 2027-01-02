import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// sendNotifications has two callers with two different credentials:
//   - computeMatches invokes it with the service role key (a JWT);
//   - the retry cron in migration 018 posts to it with the Vault secret
//     `lotto_fetch_draw_results`, which migration 008 records as random.
// The function used to accept only the service role key, so the retry 401'd at the
// function with nothing to show for it: pg_cron's net.http_post is fire-and-forget.
// These assertions keep the two sides of that contract in step.
const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const code = (p: string) => read(p).replace(/\/\/.*$/gm, '');

describe('sendNotifications authentication', () => {
  const fn = code('supabase/functions/sendNotifications/index.ts');
  const migration = read('supabase/migrations/018_notification_runs.sql');

  it('accepts the service role key through the shared check', () => {
    // The comparison lives in _shared/authorize.ts now (#330); what this function owns is
    // the list of credentials it accepts.
    expect(fn).toMatch(/isAuthorizedFor\(log, req\.headers\.get\('Authorization'\)/);
    expect(fn).toContain("name: 'service-role'");
  });

  it('accepts the scheduler secret through the same check precomputeAnalytics uses', () => {
    const shared = code('supabase/functions/_shared/authorize.ts');
    expect(shared).toContain("rpc('lotto_check_fetch_secret'");
    expect(shared).toMatch(/candidate/);
    // And the header has to be a Bearer header before anything is compared (#330).
    expect(shared).toMatch(/\^Bearer/);
  });

  it('rejects a request that carries neither', () => {
    expect(fn).toMatch(/if \(!authorized\)/);
    expect(fn).toContain("reason: 'Unauthorized' }, 401)");
  });

  it('matches the credential the retry cron actually sends', () => {
    // If the migration renames the secret, this fails before the cron starts 401ing.
    expect(migration).toContain("vault.decrypted_secrets where name = 'lotto_fetch_draw_results'");
    expect(migration).toContain('functions/v1/sendNotifications');
  });
});
