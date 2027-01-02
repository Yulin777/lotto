import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The guard the #199 review asked for: the unit spec of the logger cannot notice a
// function that keeps logging through raw console or forgets to create a logger for
// its request, and both of those were real findings.
const root = join(__dirname, '..', '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');

const PIPELINE = [
  ['fetchDrawResults', 'supabase/functions/fetchDrawResults/index.ts'],
  ['computeMatches', 'supabase/functions/computeMatches/index.ts'],
  ['sendNotifications', 'supabase/functions/sendNotifications/index.ts'],
  ['precomputeAnalytics', 'supabase/functions/precomputeAnalytics/index.ts'],
  ['seedHistoricalDraws', 'supabase/functions/seedHistoricalDraws/index.ts'],
] as const;

describe('pipeline logging (#99)', () => {
  it.each(PIPELINE)('%s logs only through the shared logger', (_name, path) => {
    expect(read(path)).not.toMatch(/\bconsole\.(log|warn|error|info|debug)\b/);
  });

  it('the shared auth check logs through the logger too (#314)', () => {
    expect(read('supabase/functions/_shared/authorize.ts')).not.toMatch(
      /\bconsole\.(log|warn|error|info|debug)\b/,
    );
  });

  it('the shared precompute logs through the logger too', () => {
    expect(read('supabase/functions/_shared/runPrecomputeAnalytics.ts')).not.toMatch(
      /\bconsole\.(log|warn|error|info|debug)\b/,
    );
  });

  it.each(PIPELINE)('%s creates its logger inside the request handler', (name, path) => {
    const source = read(path);
    // Module level would be shared across every request in a reused isolate.
    expect(source).not.toMatch(new RegExp(`\\nconst log = createLogger\\('${name}'\\)`));
    const handler = source.slice(source.indexOf('Deno.serve'));
    expect(handler).toContain(`createLogger('${name}'`);
  });

  it('the seed stamps each batch with the oldest draw in it', () => {
    // A seed run walks thousands of draws; without the stamp its lines cannot be tied to the
    // draw they were about, which is the whole point of the correlation id (#99).
    expect(read('supabase/functions/seedHistoricalDraws/index.ts')).toMatch(
      /log = log\.withDraw\(Math\.min\(\.\.\.draws\.map/,
    );
  });

  it('the draw is stamped with an immutable withDraw, never a mutable setter', () => {
    for (const [, path] of PIPELINE) {
      expect(read(path)).not.toMatch(/\.setDraw\(/);
    }
  });
});
