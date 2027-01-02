import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #40 is only worth anything if the failures actually reach the reporter. These are
// the two that cost us days: the fire-and-forget computeMatches invoke in
// fetchDrawResults (draw 3999 was never matched and nobody knew), and the render
// error in the app root.
const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const code = (p: string) => read(p).replace(/\/\/.*$/gm, '');

describe('error reporting wiring', () => {
  it('reports a failed computeMatches invoke in fetchDrawResults, HTTP failures included', () => {
    const src = code('supabase/functions/fetchDrawResults/index.ts');
    // One dispatch helper for every path (#231). supabase-js resolves with
    // { error } on an HTTP failure instead of rejecting, so a catch alone
    // never sees a 401/500 from computeMatches: both shapes must report.
    const invokes = [...src.matchAll(/functions\s*\.invoke\('computeMatches'/g)];
    expect(invokes.length).toBe(1);
    const dispatch = src.slice(invokes[0].index, invokes[0].index + 1600);
    expect(dispatch).toMatch(/\.then\(\(\{ error \}[\s\S]*?if \(!error\) return;[\s\S]*?captureError/);
    expect(dispatch).toMatch(/\.catch\([\s\S]*?captureError/);
    expect(src).toContain("step: 'invoke-computeMatches'");
    // And the plan is written before the invoke, so a lost invoke still
    // leaves durable work for the resume instead of stranding the draw.
    expect(src).toContain("rpc('lotto_enqueue_match_jobs'");
    const helper = src.slice(src.indexOf('async function dispatchMatchJobs'), invokes[0].index);
    expect(helper).toContain('await planMatchJobs(');
    expect(src).toContain("step: 'plan-match-jobs'");
    // The helper must use the caller's notify policy, not its own default:
    // hardcoding true here undoes the catch-up rule inside the one place
    // neither call site can see (#231 review).
    expect(helper).toContain('const notify = notifyFor(drawNumber);');
    // A failed plan still invokes: computeMatches re-plans on invoke, so
    // skipping it would strand the draw the fallback would have saved.
    expect(helper).toContain('if (!planned) planFailures.push(drawNumber);');
    expect(helper).not.toMatch(/if \(!planned\)[^}]*continue/);
    // And the plan written is for this draw, sized from the set count.
    const plan = src.slice(src.indexOf('async function planMatchJobs'));
    expect(plan).toContain("p_draw_number: drawNumber,");
    expect(plan).toContain('p_batches: planBatchCount(count ?? 0)');
  });

  it('reports a notification that failed both attempts in computeMatches', () => {
    const src = code('supabase/functions/computeMatches/index.ts');
    expect(src).toMatch(/attempt === 2[\s\S]{0,200}captureError/);
    expect(src).toContain("step: 'notify'");
  });

  it('reports a render error from the app root and keeps the router boundary', () => {
    const src = code('app/_layout.tsx');
    expect(src).toContain("from '@/lib/telemetry'");
    expect(src).toMatch(/export function ErrorBoundary[\s\S]{0,300}captureError\(props\.error/);
    expect(src).toContain('<RouterErrorBoundary {...props} />');
  });

  it('stays inert without a DSN, in both reporters', () => {
    expect(read('lib/telemetry.ts')).toContain('process.env.EXPO_PUBLIC_SENTRY_DSN');
    expect(read('supabase/functions/_shared/telemetry.ts')).toContain("env('SENTRY_DSN')");
    for (const file of ['lib/telemetry.ts', 'supabase/functions/_shared/telemetry.ts']) {
      expect(read(file)).toMatch(/if \(!target( \|\| !doFetch)?\) return;/);
    }
  });
});
