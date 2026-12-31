import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const sql = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'migrations', '020_matches_latest_view.sql'),
  'utf8',
).toLowerCase();

const client = readFileSync(join(__dirname, '..', '..', 'features', 'reveal', 'matchesRepository.ts'), 'utf8');

// CI has no Postgres, so this pins the shape of the view and the client's use of
// it rather than running them (#91).
describe('latest match per set comes from the database (#91)', () => {
  it('defines one row per set with DISTINCT ON', () => {
    expect(sql).toMatch(/create or replace view public\.matches_latest/);
    expect(sql).toMatch(/select distinct on \(set_id\)/);
    expect(sql).toMatch(/order by set_id, draw_number desc/);
  });

  it('keeps the caller RLS in force', () => {
    expect(sql).toMatch(/with \(security_invoker = true\)/);
    expect(sql).toContain('grant select on public.matches_latest to authenticated');
  });

  it('does not over-fetch or dedup in the client any more', () => {
    expect(client).toContain("from('matches_latest')");
    expect(client).not.toContain(".order('draw_number'");
    expect(client).not.toContain('.limit(setIds.length * 2)');
    expect(client).toMatch(/SET_ID_CHUNK/);
  });
});
