import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #53: sendNotifications read push tokens, matches and set owners in one
// request each. PostgREST caps a response at 1,000 rows, so past ~1,000 rows
// notifications silently reached only some users. Every list is now paged.
const src = readFileSync(
  join(__dirname, '..', '..', 'supabase', 'functions', 'sendNotifications', 'index.ts'),
  'utf8',
);

function queryBlock(table: string): string {
  const start = src.indexOf(`.from('${table}')`);
  expect(start).toBeGreaterThanOrEqual(0);
  return src.slice(start, start + 300);
}

describe('sendNotifications reads every row (#53)', () => {
  it('pages through push tokens', () => {
    expect(queryBlock('push_tokens')).toMatch(/\.range\(from, to\)/);
  });

  it('pages through matches for the draw', () => {
    expect(queryBlock('matches')).toMatch(/\.range\(from, to\)/);
  });

  it('pages through set owners, in chunks of user ids', () => {
    expect(queryBlock('sets')).toMatch(/\.range\(from, to\)/);
    expect(src).toMatch(/USER_CHUNK/);
  });

  it('keeps requesting pages until a page comes back short', () => {
    expect(src).toMatch(/async function selectAllPages/);
    expect(src).toMatch(/if \(rows\.length < PAGE_SIZE\) break;/);
    expect(src).toMatch(/const PAGE_SIZE = 1000;/);
    expect((src.match(/selectAllPages</g) ?? []).length).toBeGreaterThanOrEqual(3);
  });
});
