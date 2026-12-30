import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// #43: Edge Functions compare bearer secrets in constant time (search_path part
// of #43 was done separately in migration 013).
const root = join(__dirname, '..', '..');
const dir = join(root, 'supabase', 'functions');

function sources(): { file: string; src: string }[] {
  return readdirSync(dir)
    .map((name) => ({ name, p: join(dir, name, 'index.ts') }))
    .filter(({ p }) => {
      try { readFileSync(p); return true; } catch { return false; }
    })
    .map(({ name, p }) => ({ file: name, src: readFileSync(p, 'utf8') }));
}

describe('constant-time secret comparison (#43)', () => {
  it('no Edge Function compares a bearer secret with === or !==', () => {
    const offenders: string[] = [];
    for (const { file, src } of sources()) {
      src.split('\n').forEach((line, i) => {
        if (/authHeader\s*[!=]==/.test(line) && /Secret|serviceRoleKey/.test(line)) {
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

  it('bearerMatches accepts only the exact secret and never an unset secret (Deno)', () => {
    const script = `
      import { bearerMatches, timingSafeEqual } from '${join(dir, '_shared/timingSafeEqual.ts')}';
      const assert = (c: boolean, m: string) => { if (!c) { console.error('FAIL ' + m); Deno.exit(1); } };
      assert(await bearerMatches('Bearer s3cret-value', 's3cret-value'), 'match');
      assert(!(await bearerMatches('Bearer s3cret-valuX', 's3cret-value')), 'wrong secret');
      assert(!(await bearerMatches('Bearer s3cret-value ', 's3cret-value')), 'trailing space');
      assert(!(await bearerMatches('s3cret-value', 's3cret-value')), 'missing Bearer prefix');
      assert(!(await bearerMatches(null, 's3cret-value')), 'no header');
      assert(!(await bearerMatches('Bearer ', '')), 'empty secret');
      assert(!(await bearerMatches('Bearer undefined', undefined)), 'unset secret');
      assert(await timingSafeEqual('abc', 'abc'), 'equal');
      assert(!(await timingSafeEqual('abc', 'abcd')), 'different length');
      console.log('ok');
    `;
    const { execFileSync } = require('node:child_process');
    let deno = 'deno';
    try { execFileSync('deno', ['--version'], { stdio: 'ignore' }); } catch { deno = 'npx --yes deno@2'; }
    const out = execFileSync('sh', ['-c', `${deno} eval --quiet "$SCRIPT"`], {
      env: { ...process.env, SCRIPT: script },
      encoding: 'utf8',
    });
    expect(out.trim()).toBe('ok');
  }, 60000);
});
