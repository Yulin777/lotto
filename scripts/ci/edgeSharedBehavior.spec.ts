import {
  MAX_DRAW_NUMBER,
  MAX_JSON_BODY_BYTES,
  MAX_OFFSET,
  isNonNegativeInt,
  isPositiveInt,
  readJsonObject,
  readOptionalJsonObject,
} from '../../supabase/functions/_shared/validateInput';
import { bearerMatches, timingSafeEqual } from '../../supabase/functions/_shared/timingSafeEqual';

// These run the shared helpers instead of matching their source text, so an
// inverted condition fails the test (#127).
describe('edge input validation behaves (#127)', () => {
  it('accepts only a positive whole draw number', () => {
    expect(isPositiveInt(1)).toBe(true);
    expect(isPositiveInt(MAX_DRAW_NUMBER)).toBe(true);
    for (const bad of [0, -1, 1.5, MAX_DRAW_NUMBER + 1, '12', null, undefined, Number.NaN]) {
      expect(isPositiveInt(bad)).toBe(false);
    }
  });

  it('accepts zero and rejects a negative or fractional offset', () => {
    expect(isNonNegativeInt(0)).toBe(true);
    expect(isNonNegativeInt(MAX_OFFSET)).toBe(true);
    for (const bad of [-1, 2.5, MAX_OFFSET + 1, '3', null]) {
      expect(isNonNegativeInt(bad)).toBe(false);
    }
  });

  it('reads a JSON object body and rejects the bodies that used to become a 500', async () => {
    const ok = await readJsonObject(new Request('http://x', { method: 'POST', body: '{"drawNumber":12}' }));
    expect(ok).toEqual({ drawNumber: 12 });

    const notJson = await readJsonObject(new Request('http://x', { method: 'POST', body: 'not json' }));
    expect(notJson).toBeNull();

    const array = await readJsonObject(new Request('http://x', { method: 'POST', body: '[1,2]' }));
    expect(array).toBeNull();

    const empty = await readJsonObject(new Request('http://x', { method: 'POST' }));
    expect(empty).toBeNull();
  });

  it('stops reading a body that is over the cap', async () => {
    const huge = 'a'.repeat(MAX_JSON_BODY_BYTES + 10);
    const body = JSON.stringify({ blob: huge });
    const result = await readJsonObject(new Request('http://x', { method: 'POST', body }));
    expect(result).toBeNull();
  });

  it('treats an empty relay body as a scheduled call and a huge one as too large', async () => {
    const empty = await readOptionalJsonObject(new Request('http://x', { method: 'POST' }), 16);
    expect(empty).toEqual({});

    const tooLarge = await readOptionalJsonObject(
      new Request('http://x', { method: 'POST', body: 'x'.repeat(32) }),
      16,
    );
    expect(tooLarge).toBe('too_large');
  });
});

describe('edge secret comparison behaves (#127)', () => {
  it('matches only identical strings', async () => {
    expect(await timingSafeEqual('secret', 'secret')).toBe(true);
    expect(await timingSafeEqual('secret', 'secreT')).toBe(false);
    expect(await timingSafeEqual('secret', 'secret ')).toBe(false);
    expect(await timingSafeEqual('', '')).toBe(true);
  });

  it('accepts only the Bearer form of the configured secret', async () => {
    expect(await bearerMatches('Bearer abc', 'abc')).toBe(true);
    expect(await bearerMatches('Bearer abd', 'abc')).toBe(false);
    expect(await bearerMatches('bearer abc', 'abc')).toBe(false);
    expect(await bearerMatches('abc', 'abc')).toBe(false);
  });

  it('never authorizes when the secret is unset', async () => {
    expect(await bearerMatches('Bearer abc', undefined)).toBe(false);
    expect(await bearerMatches('Bearer abc', '')).toBe(false);
    expect(await bearerMatches(null, 'abc')).toBe(false);
  });
});
