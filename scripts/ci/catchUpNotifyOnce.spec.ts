import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8');

const fetchDrawResults = read('supabase', 'functions', 'fetchDrawResults', 'index.ts');
const computeMatches = read('supabase', 'functions', 'computeMatches', 'index.ts');

// The edge functions run on Deno with a live Supabase project, so CI asserts the
// shape of the fix instead of executing it; the decision itself is covered by
// lib/notificationPolicy.spec.ts (#108).
describe('a catch-up notifies only for the newest draw (#108)', () => {
  it('fetchDrawResults tells computeMatches which inserted draw may push', () => {
    expect(fetchDrawResults).toContain('shouldNotifyForDraw');
    expect(fetchDrawResults).toMatch(/body: \{ drawNumber, notify: shouldNotifyForDraw\(insertedDraws, drawNumber\) \}/);
  });

  it('computeMatches honours notify:false on the final batch and on the empty batch', () => {
    expect(computeMatches).toMatch(/const shouldNotify = notify !== false;/);
    expect(computeMatches).toMatch(/if \(!hasMore && shouldNotify\)/);
    expect(computeMatches).toMatch(/if \(offset > 0 && shouldNotify\)/);
  });

  it('carries notify through the self-invoke so later batches agree', () => {
    expect(computeMatches).toMatch(/body: JSON\.stringify\(\{ drawNumber, offset: offset \+ BATCH_SIZE, notify: shouldNotify \}\)/);
  });
});
