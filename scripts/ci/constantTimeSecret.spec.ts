import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// #43: Edge Functions compare bearer secrets in constant time (search_path part
// of #43 was done separately in migration 013).
const root = join(__dirname, '..', '..');
const dir = join(root, 'supabase', 'functions');

function sources(d = dir): { file: string; src: string }[] {
  const out: { file: string; src: string }[] = [];
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) out.push(...sources(p));
    else if (name.endsWith('.ts')) out.push({ file: p.slice(dir.length + 1), src: readFileSync(p, 'utf8') });
  }
  return out;
}

describe('constant-time secret comparison (#43)', () => {
  it('no Edge Function file, including _shared, builds a Bearer comparison outside bearerMatches', () => {
    const offenders: string[] = [];
    for (const { file, src } of sources()) {
      if (file === '_shared/timingSafeEqual.ts') continue;
      src.split('\n').forEach((line, i) => {
        // Any comparison or prefix check against a `Bearer ...` template or string.
        if (/`Bearer \$\{/.test(line) && /[!=]==|\.startsWith\(|\.includes\(|\.endsWith\(/.test(line)) {
          offenders.push(`${file}:${i + 1}: ${line.trim()}`);
        }
        if (/authHeader\s*[!=]==|[!=]==\s*authHeader/.test(line)) {
          offenders.push(`${file}:${i + 1}: ${line.trim()}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it.each(['computeMatches', 'precomputeAnalytics', 'sendNotifications', 'seedHistoricalDraws', 'fetchDrawResults'])(
    '%s uses bearerMatches',
    (fn) => {
      expect(readFileSync(join(dir, fn, 'index.ts'), 'utf8')).toMatch(/bearerMatches\(/);
    },
  );

  it('bearerMatches accepts only the exact secret and never an unset secret', async () => {
    const { bearerMatches, timingSafeEqual } = require('../../supabase/functions/_shared/timingSafeEqual');
    expect(await bearerMatches('Bearer s3cret-value', 's3cret-value')).toBe(true);
    expect(await bearerMatches('Bearer s3cret-valuX', 's3cret-value')).toBe(false);
    expect(await bearerMatches('Bearer s3cret-value ', 's3cret-value')).toBe(false);
    expect(await bearerMatches('s3cret-value', 's3cret-value')).toBe(false);
    expect(await bearerMatches('bearer s3cret-value', 's3cret-value')).toBe(false);
    expect(await bearerMatches('Bearer ', 's3cret-value')).toBe(false);
    expect(await bearerMatches(null, 's3cret-value')).toBe(false);
    expect(await bearerMatches('Bearer ', '')).toBe(false);
    expect(await bearerMatches('Bearer undefined', undefined)).toBe(false);
    expect(await bearerMatches('Bearer s\u00e9cret', 's\u00e9cret')).toBe(true);
    expect(await timingSafeEqual('abc', 'abc')).toBe(true);
    expect(await timingSafeEqual('abc', 'abcd')).toBe(false);
  });
});
