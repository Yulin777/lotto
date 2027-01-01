import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PAGE_SIZE, selectAllPages } from '../../supabase/functions/_shared/selectAllPages';

// #53: sendNotifications read push tokens, matches and set owners in one
// request each. PostgREST caps a response at 1,000 rows, so past ~1,000 rows
// notifications silently reached only some users. Every list is now paged.
const root = join(__dirname, '..', '..');
const src = readFileSync(join(root, 'supabase/functions/sendNotifications/index.ts'), 'utf8');

interface Row { id: string }

/** In-memory table that behaves like PostgREST keyset paging ordered by id. */
function table(rows: Row[], opts: { failOnCall?: number; cap?: number } = {}) {
  const calls: { afterId: string | null; limit: number }[] = [];
  const sorted = [...rows].sort((a, b) => (a.id < b.id ? -1 : 1));
  const page = async (afterId: string | null, limit: number) => {
    calls.push({ afterId, limit });
    if (opts.failOnCall === calls.length) return { data: null, error: { message: 'boom' } };
    const start = afterId === null ? 0 : sorted.findIndex((r) => r.id > afterId);
    const from = start < 0 ? sorted.length : start;
    const size = Math.min(limit, opts.cap ?? limit);
    return { data: sorted.slice(from, from + size), error: null };
  };
  return { page, calls };
}

const rows = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({ id: String(i).padStart(6, '0') }));

describe('selectAllPages reads every row (#53)', () => {
  it('uses a page size below the default 1,000-row cap', () => {
    expect(PAGE_SIZE).toBeLessThan(1000);
  });

  for (const n of [0, 1, PAGE_SIZE - 1, PAGE_SIZE, PAGE_SIZE + 1, PAGE_SIZE * 3]) {
    it(`returns all ${n} rows`, async () => {
      const t = table(rows(n));
      const got = await selectAllPages<Row>(t.page);
      expect(got.map((r) => r.id)).toEqual(rows(n).map((r) => r.id));
    });
  }

  it('asks for one more page when the row count is an exact multiple of the page size', async () => {
    const t = table(rows(PAGE_SIZE * 2));
    await selectAllPages<Row>(t.page);
    expect(t.calls).toHaveLength(3);
    expect(t.calls[1].afterId).toBe(rows(PAGE_SIZE)[PAGE_SIZE - 1].id);
  });

  it('throws when a later page fails instead of returning a partial list', async () => {
    const t = table(rows(PAGE_SIZE + 5), { failOnCall: 2 });
    await expect(selectAllPages<Row>(t.page)).rejects.toThrow('boom');
  });

  it('does not skip or repeat a row when a row is inserted before the cursor mid-paging', async () => {
    const data = rows(PAGE_SIZE + 10);
    let inserted = false;
    const page = async (afterId: string | null, limit: number) => {
      const sorted = [...data].sort((a, b) => (a.id < b.id ? -1 : 1));
      const from = afterId === null ? 0 : sorted.filter((r) => r.id <= afterId).length;
      const out = sorted.slice(from, from + limit);
      if (!inserted) {
        inserted = true;
        data.push({ id: '000000' + 'a' }); // sorts before everything already read
      }
      return { data: out, error: null };
    };
    const got = await selectAllPages<Row>(page);
    const ids = got.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of rows(PAGE_SIZE + 10)) expect(ids).toContain(r.id);
  });
});

describe('sendNotifications uses the paged reads (#53)', () => {
  it('pages push tokens by keyset', () => {
    const block = src.slice(src.indexOf(".from('push_tokens')"), src.indexOf(".from('push_tokens')") + 300);
    expect(block).toMatch(/\.limit\(limit\)/);
    expect(block).toMatch(/\.gt\('id', afterId\)/);
  });

  it('looks up set owners with the distinct-user RPC, in chunks of users', () => {
    expect(src).toMatch(/rpc\('lotto_users_with_sets'/);
    expect(src).toMatch(/USER_CHUNK/);
    expect(src).not.toMatch(/\.from\('sets'\)/);
  });

  it('sends each token at most once per user', () => {
    expect(src).toMatch(/if \(!existing\.includes\(t\.token\)\) existing\.push\(t\.token\)/);
  });

  it('checks the sendNotifications response in computeMatches and retries once', () => {
    const compute = readFileSync(join(root, 'supabase/functions/computeMatches/index.ts'), 'utf8');
    expect(compute).toMatch(/attempt <= 2/);
    // One call site now, behind the queue's completion gate (#54), instead of a final-batch
    // and an empty-batch path that could drift apart.
    expect((compute.match(/await notifyDrawResults\(log, drawNumber, serviceRoleKey\)/g) ?? []).length).toBe(1);
  });
});
