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

  it.each(['seedHistoricalDraws'])('%s uses bearerMatches', (fn) => {
    expect(readFileSync(join(dir, fn, 'index.ts'), 'utf8')).toMatch(/bearerMatches\(/);
  });

  // fetchDrawResults moved its comparison into the shared module (#314), so the gate
  // follows it: the constant-time compare has to stay there, and both draw-pipeline
  // functions have to keep importing it. Asserting the import rather than the call is
  // what makes a second copy impossible to reintroduce quietly.
  it('the draw pipeline compares through the shared authorize module (#314)', () => {
    expect(readFileSync(join(dir, '_shared', 'authorize.ts'), 'utf8')).toMatch(/bearerMatches\(/);
    for (const fn of ['fetchDrawResults', 'ingestDrawPrizes']) {
      expect(readFileSync(join(dir, fn, 'index.ts'), 'utf8')).toMatch(
        /from '\.\.\/_shared\/authorize\.ts'/,
      );
    }
  });

  it('the functions with a wider caller list use it too (#330)', () => {
    // precomputeAnalytics and sendNotifications accept the service role key as well, so
    // they pass an explicit list instead of comparing their own header (#330). The
    // comparison itself stays in one module.
    // computeMatches joined them in #231: its resume cron sends the Vault
    // secret, which only the shared check accepts.
    for (const fn of ['precomputeAnalytics', 'sendNotifications', 'computeMatches']) {
      const src = readFileSync(join(dir, fn, 'index.ts'), 'utf8');
      expect(src).toMatch(/from '\.\.\/_shared\/authorize\.ts'/);
      expect(src).toMatch(/isAuthorizedFor\(/);
      expect(src).not.toMatch(/replace\(\/\^Bearer/);
    }
  });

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
