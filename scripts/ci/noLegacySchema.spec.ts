import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// The legacy Phase 1 schema created `profiles` without RLS and `saved_sets` with
// public policies. It must not come back. (Live DB checked Dec 30, 2026: neither table exists.)
const root = join(__dirname, '..', '..');

describe('legacy supabase-schema.sql stays removed', () => {
  it('is not in the repo root', () => {
    expect(existsSync(join(root, 'supabase-schema.sql'))).toBe(false);
  });

  it('no migration creates profiles or saved_sets', () => {
    const dir = join(root, 'supabase', 'migrations');
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .filter((f) => /create\s+table\s+(if\s+not\s+exists\s+)?(public\.)?(profiles|saved_sets)\b/i.test(readFileSync(join(dir, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
