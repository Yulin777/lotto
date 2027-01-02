import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The two observability tables grow without a ceiling (#319). This pins the prune's
 * shape: what it deletes, how far back it keeps, that it reports what it removed, and
 * that no client can call it.
 */
const migration = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '037_observability_prune.sql'),
  'utf8',
);

describe('observability prune (#319)', () => {
  it('prunes the cron run history to a week', () => {
    expect(migration).toMatch(
      /delete from cron\.job_run_details\s+where end_time is not null\s+and end_time < now\(\) - interval '7 days'/,
    );
  });

  it('prunes the pg_net response log only when the extension is there', () => {
    // The table belongs to an extension: a database without pg_net must not fail here.
    expect(migration).toContain("if to_regclass('net._http_response') is not null then");
    expect(migration).toMatch(/delete from net\._http_response\s+where created < now\(\) - interval '1 day'/);
  });

  it('reports what it removed, so a silent prune is visible', () => {
    expect(migration).toContain("'observability-prune'");
    expect(migration).toContain('jsonb_build_object(\'job_run_details\', runs, \'http_responses\', responses)');
    expect(migration).toContain('get diagnostics runs = row_count;');
    expect(migration).toContain('get diagnostics responses = row_count;');
  });

  it('runs weekly and stays private', () => {
    expect(migration).toContain("cron.schedule('lotto-observability-prune', '53 4 * * 0'");
    expect(migration).toContain('security definer');
    expect(migration).toContain("set search_path = ''");
    expect(migration).toContain(
      'revoke execute on function public.lotto_prune_observability() from public, anon, authenticated',
    );
  });
});
