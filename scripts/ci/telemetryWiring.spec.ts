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
  it('reports the fire-and-forget computeMatches rejection in fetchDrawResults', () => {
    const src = code('supabase/functions/fetchDrawResults/index.ts');
    // Count the invokes, not the catch texts: the Lotto Yashir path now dispatches both its
    // plain and its correction runs from one helper (#318), so counting messages would count
    // the wording rather than the wiring. Every invoke must carry a catch that reports.
    const invokes = [...src.matchAll(/functions\.invoke\('computeMatches'/g)];
    expect(invokes.length).toBe(3);
    for (const invoke of invokes) {
      expect(src.slice(invoke.index, invoke.index + 600)).toMatch(/\.catch\([\s\S]*?captureError/);
    }
    expect(src).toContain("step: 'invoke-computeMatches'");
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
