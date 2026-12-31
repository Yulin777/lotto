import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #43 behavioral test: runs migration 017 on a throwaway Postgres with a stub
// Vault table and checks which candidates the secret check accepts.
const { requireConnection, stop, psql } = require('./sqlTestDb.cjs');
const migration = readFileSync(join(__dirname, '..', '..', 'supabase', 'migrations', '017_constant_time_vault_secret.sql'), 'utf8');

// Throws in CI when no database is available, instead of skipping (#127).
const conn = requireConnection();
const maybe = conn ? describe : describe.skip;
if (!conn) console.warn('[vaultSecretCompareSql] no Postgres available; behavioral SQL test skipped');

const setup = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;
create schema extensions;
create schema vault;
create table vault.decrypted_secrets (name text, decrypted_secret text);
insert into vault.decrypted_secrets values ('lotto_fetch_draw_results', 'correct-horse-battery-staple-0123456789');
`;

maybe('lotto_check_fetch_secret (migration 017)', () => {
  beforeAll(() => {
    psql(conn, 'create database vaulttest');
    psql(conn, setup, 'vaulttest');
    psql(conn, migration, 'vaulttest');
  });
  afterAll(() => stop());

  const check = (candidate: string) =>
    psql(conn, `select public.lotto_check_fetch_secret(${candidate});`, 'vaulttest');

  it('accepts only the exact stored secret', () => {
    expect(check(`'correct-horse-battery-staple-0123456789'`)).toBe('t');
    expect(check(`'correct-horse-battery-staple-012345678X'`)).toBe('f');
    expect(check(`'correct-horse-battery-staple-0123456789 '`)).toBe('f');
    expect(check(`'short'`)).toBe('f');
    expect(check(`''`)).toBe('f');
    expect(check('null')).toBe('f');
  });

  it('never accepts anything when the stored secret is empty', () => {
    psql(conn, `update vault.decrypted_secrets set decrypted_secret = '';`, 'vaulttest');
    expect(check(`''`)).toBe('f');
    expect(check(`'correct-horse-battery-staple-0123456789'`)).toBe('f');
  });

  it('compares digests rather than plain strings', () => {
    const def = psql(conn, `select pg_get_functiondef('public.lotto_check_fetch_secret(text)'::regprocedure);`, 'vaulttest');
    expect(def).toMatch(/digest\(/);
    expect(def).not.toMatch(/decrypted_secret\s*=\s*candidate/);
  });

  it('is not executable by anon or authenticated', () => {
    expect(psql(conn, `select has_function_privilege('anon', 'public.lotto_check_fetch_secret(text)', 'execute') or has_function_privilege('authenticated', 'public.lotto_check_fetch_secret(text)', 'execute');`, 'vaulttest')).toBe('f');
  });
});
