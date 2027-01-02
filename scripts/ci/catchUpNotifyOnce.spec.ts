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
    // Both insert paths (relay and Lotto Yashir) dispatch through the one
    // helper with the same policy; the Yashir path used to pass no flag, so
    // every backfilled draw defaulted to its own push (#231 review).
    const dispatches = fetchDrawResults.match(
      /\(drawNumber\) => shouldNotifyForDraw\(insertedDraws, drawNumber\)/g,
    );
    expect(dispatches).toHaveLength(2);
    expect(fetchDrawResults).toMatch(/body: \{ drawNumber, notify \}/);
    // The flag is written on the plan before the invoke, so a lost invoke
    // cannot turn a silent backfill into a push when the resume runs it.
    expect(fetchDrawResults).toMatch(/p_notify: notify,/);
  });

  it('computeMatches stores notify on the plan, so every batch of the draw agrees', () => {
    // The flag used to be carried by the self-invoke; it now lives on the job rows (#54),
    // and the first plan's value is the one that sticks (migration 029).
    expect(computeMatches).toMatch(/const shouldNotify = notify !== false;/);
    expect(computeMatches).toMatch(/p_notify: shouldNotify/);
    expect(computeMatches).toMatch(/p_batches: batches/);
  });

  it('announces the draw only when the queue says every batch is done and the plan allows it', () => {
    // One gate for every batch, including the empty draw: no separate final-batch path.
    expect(computeMatches).toMatch(/let outcome = matchJobOutcome\(progress\);/);
    expect(computeMatches).toMatch(/if \(outcome === 'notify'\)/);
    expect(computeMatches).toMatch(/notify: progressRows\[0\]\.notify as boolean/);
    expect(computeMatches).not.toMatch(/if \(!hasMore && shouldNotify\)/);
  });
});
