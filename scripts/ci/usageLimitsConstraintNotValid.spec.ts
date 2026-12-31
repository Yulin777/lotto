import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name: string) =>
  readFileSync(join(__dirname, '..', '..', 'supabase', 'migrations', name), 'utf8').toLowerCase();

const sql = read('021_usage_limits_constraint_not_valid.sql');
const original = read('012_usage_limits_rpc_only.sql');

// CI has no Postgres, so this pins the order that makes the migration safe on a
// database with old negative rows (#110).
describe('usage_limits non-negative constraint does not abort on old rows (#110)', () => {
  it('clamps negative rows before the constraint is added', () => {
    const clamp = sql.indexOf('set smart_picks_used = 0');
    const add = sql.indexOf('add constraint usage_limits_smart_picks_used_non_negative');

    expect(clamp).toBeGreaterThan(-1);
    expect(add).toBeGreaterThan(-1);
    expect(clamp).toBeLessThan(add);
  });

  it('adds the constraint as NOT VALID and validates it afterwards', () => {
    const add = sql.search(/add constraint usage_limits_smart_picks_used_non_negative/);
    const validate = sql.search(/validate constraint usage_limits_smart_picks_used_non_negative/);

    expect(sql).toMatch(
      /add constraint usage_limits_smart_picks_used_non_negative\s+check \(smart_picks_used >= 0\) not valid/,
    );
    expect(validate).toBeGreaterThan(add);
  });

  it('does not add a plain validating constraint', () => {
    expect(sql).not.toMatch(/add constraint usage_limits_smart_picks_used_non_negative\s+check \(smart_picks_used >= 0\);/);
  });

  it('makes the original 012 migration safe for a fresh environment or a restore', () => {
    // 012 runs before 021, so a restore with a negative row used to abort at 012
    // and never reach the follow-up (#110).
    const clamp = original.indexOf('set smart_picks_used = 0');
    const add = original.indexOf('add constraint usage_limits_smart_picks_used_non_negative');
    const validate = original.indexOf('validate constraint usage_limits_smart_picks_used_non_negative');

    expect(clamp).toBeGreaterThan(-1);
    expect(add).toBeGreaterThan(clamp);
    expect(validate).toBeGreaterThan(add);
    expect(original).toMatch(/check \(smart_picks_used >= 0\) not valid/);
  });
});
