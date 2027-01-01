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

  it('computeMatches still validates an offset a caller sends, and ignores it', () => {
    // Batches come from the match_jobs queue now (#54); the field stays validated so an
    // old caller or a replay gets the same answer it used to instead of a 500.
    expect(read('computeMatches/index.ts')).toMatch(/if \(body\.offset !== undefined && !isNonNegativeInt\(body\.offset\)\)/);
    expect(read('computeMatches/index.ts')).not.toMatch(/\.range\(offset, offset \+ BATCH_SIZE - 1\)/);
  });

  it('fetchDrawResults answers 400 for a non-empty body that is not a JSON object or has wrong-typed html', () => {
    const src = read('fetchDrawResults/index.ts');
    expect(src).toMatch(/if \(parsedBody === null\)[\s\S]*?400/);
    expect(src).toMatch(/badField\(body\.html\) \|\| badField\(body\.lottoHtml\)/);
  });

  it('validateIap requires a string receipt and ios or android', () => {
    const src = read('validateIap/index.ts');
    expect(src).toMatch(/typeof receipt !== 'string'/);
    expect(src).toMatch(/platform !== 'ios' && platform !== 'android'/);
  });

  it('fetchDrawResults caps the relay body size and answers 413 when too large', () => {
    const src = read('fetchDrawResults/index.ts');
    expect(src).toMatch(/readOptionalJsonObject\(req\)/);
    expect(src).toMatch(/reason: 'Request body too large' \}, 413\)/);
  });
});

// The helper only uses web APIs (Request, streams, TextEncoder), so Jest runs
// it directly in Node. No Deno download inside a unit test.
import {
  isPositiveInt,
  isNonNegativeInt,
  readJsonObject,
  readOptionalJsonObject,
} from '../../supabase/functions/_shared/validateInput';

const post = (body?: string, headers?: Record<string, string>) =>
  new Request('https://x/', { method: 'POST', body, headers });

describe('validateInput helper behavior', () => {
  it('accepts whole numbers within bounds only', () => {
    expect(isPositiveInt(3999)).toBe(true);
    for (const bad of [1.5, -3, 0, '5', NaN, 100_001, null]) expect(isPositiveInt(bad)).toBe(false);
    expect(isNonNegativeInt(0) && isNonNegativeInt(100)).toBe(true);
    for (const bad of [-1, 2.5, null, 10_000_001]) expect(isNonNegativeInt(bad)).toBe(false);
  });

  it('reads JSON objects and rejects bad bodies', async () => {
    expect(await readJsonObject(post('{"drawNumber":5}'))).toEqual({ drawNumber: 5 });
    expect(await readJsonObject(post('not json'))).toBeNull();
    expect(await readJsonObject(post('[1]'))).toBeNull();
    expect(await readJsonObject(post())).toBeNull();
  });

  it('caps JSON bodies even when content-length is missing', async () => {
    const big = '{"receipt":"' + 'a'.repeat(200) + '"}';
    expect(await readJsonObject(post(big), 50)).toBeNull();
    expect(await readJsonObject(post('{"a":1}'), 50)).toEqual({ a: 1 });
  });

  it('stops reading a streamed body once it passes the cap', async () => {
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++;
        if (pulled > 1000) controller.close();
        else controller.enqueue(new Uint8Array(1024));
      },
    });
    const req = new Request('https://x/', { method: 'POST', body: stream, duplex: 'half' } as RequestInit);
    expect(await readOptionalJsonObject(req, 5 * 1024)).toBe('too_large');
    expect(pulled).toBeLessThan(20);
  });

  it('treats an empty or whitespace body as optional, and rejects bad JSON', async () => {
    expect(await readOptionalJsonObject(post())).toEqual({});
    expect(await readOptionalJsonObject(post('   '))).toEqual({});
    expect(await readOptionalJsonObject(post('xx'))).toBeNull();
    expect(await readOptionalJsonObject(post('[1]'))).toBeNull();
    expect(await readOptionalJsonObject(post('{"html":"' + 'a'.repeat(100) + '"}'), 50)).toBe('too_large');
    expect(await readOptionalJsonObject(post('{"html":"ok"}'), 50)).toEqual({ html: 'ok' });
  });
});
