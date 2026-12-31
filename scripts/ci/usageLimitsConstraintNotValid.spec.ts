import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sql = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '021_usage_limits_constraint_not_valid.sql'),
  'utf8',
).toLowerCase();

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
});
