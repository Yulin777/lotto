import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// #45: privileged Edge Functions check their inputs.
// The helper's behavior is tested with Deno below; these checks lock that each
// function actually uses it.
const root = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(root, 'supabase', 'functions', p), 'utf8');

describe('privileged Edge Function input validation (#45)', () => {
  it.each(['computeMatches', 'sendNotifications', 'validateIap'])(
    '%s answers 400 for a body that is not a JSON object',
    (fn) => {
      const src = read(`${fn}/index.ts`);
      expect(src).toMatch(/readJsonObject\(req\)/);
      expect(src).toMatch(/reason: 'Invalid JSON body' \}, 400\)/);
      expect(src).not.toMatch(/await req\.json\(\)/);
    },
  );

  it('computeMatches and sendNotifications require a positive whole drawNumber', () => {
    for (const fn of ['computeMatches', 'sendNotifications']) {
      expect(read(`${fn}/index.ts`)).toMatch(/if \(!isPositiveInt\(drawNumber\)\)/);
    }
  });

  it('computeMatches requires a whole offset of 0 or more', () => {
    expect(read('computeMatches/index.ts')).toMatch(/if \(!isNonNegativeInt\(offset\)\)/);
  });

  it('fetchDrawResults caps the relay body size and answers 413 when too large', () => {
    const src = read('fetchDrawResults/index.ts');
    expect(src).toMatch(/readOptionalJsonObject\(req\)/);
    expect(src).toMatch(/reason: 'Request body too large' \}, 413\)/);
  });
});

const deno = (() => {
  try {
    require('node:child_process').execFileSync('deno', ['--version'], { stdio: 'ignore' });
    return 'deno';
  } catch {
    return 'npx --yes deno@2';
  }
})();

describe('validateInput helper behavior (Deno)', () => {
  it('accepts whole numbers only, rejects bad JSON bodies, and caps body size', () => {
    const script = `
      import { isPositiveInt, isNonNegativeInt, readJsonObject, readOptionalJsonObject } from '${join(root, 'supabase/functions/_shared/validateInput.ts')}';
      const assert = (c: boolean, m: string) => { if (!c) { console.error('FAIL ' + m); Deno.exit(1); } };
      assert(isPositiveInt(3999), 'positive int');
      assert(!isPositiveInt(1.5) && !isPositiveInt(-3) && !isPositiveInt(0) && !isPositiveInt('5') && !isPositiveInt(NaN), 'bad draw numbers');
      assert(isNonNegativeInt(0) && isNonNegativeInt(100), 'offset ok');
      assert(!isNonNegativeInt(-1) && !isNonNegativeInt(2.5), 'bad offsets');
      const post = (body?: string, headers?: Record<string, string>) => new Request('https://x/', { method: 'POST', body, headers });
      assert(JSON.stringify(await readJsonObject(post('{"drawNumber":5}'))) === '{"drawNumber":5}', 'json object');
      assert(await readJsonObject(post('not json')) === null, 'bad json');
      assert(await readJsonObject(post('[1]')) === null, 'array');
      assert(await readJsonObject(post()) === null, 'empty');
      assert(JSON.stringify(await readOptionalJsonObject(post())) === '{}', 'optional empty');
      assert(await readOptionalJsonObject(post('xx')) === null, 'optional bad json');
      assert(await readOptionalJsonObject(post('{"html":"' + 'a'.repeat(100) + '"}'), 50) === 'too_large', 'size cap');
      assert(await readOptionalJsonObject(post('{"html":"ok"}'), 50) !== 'too_large', 'under cap');
      console.log('ok');
    `;
    const { execFileSync } = require('node:child_process');
    const out = execFileSync('sh', ['-c', `${deno} eval --quiet "$SCRIPT"`], {
      env: { ...process.env, SCRIPT: script },
      encoding: 'utf8',
    });
    expect(out.trim()).toBe('ok');
  }, 60000);
});
