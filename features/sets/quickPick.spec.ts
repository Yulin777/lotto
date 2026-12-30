import * as Crypto from 'expo-crypto';
import { generateQuickPick, secureRandomInt } from './quickPick';

describe('generateQuickPick', () => {
  it('returns an ok Result', () => {
    const result = generateQuickPick(6);
    expect(result.ok).toBe(true);
  });

  it.each([6, 8, 10, 12] as const)(
    'generates exactly %i numbers for set size %i',
    (size) => {
      const result = generateQuickPick(size);
      if (!result.ok) throw new Error('Expected ok');
      expect(result.data.numbers).toHaveLength(size);
    },
  );

  it('generates numbers in range 1-37', () => {
    const result = generateQuickPick(12);
    if (!result.ok) throw new Error('Expected ok');
    for (const n of result.data.numbers) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(37);
    }
  });

  it('generates no duplicate numbers', () => {
    const result = generateQuickPick(12);
    if (!result.ok) throw new Error('Expected ok');
    const unique = new Set(result.data.numbers);
    expect(unique.size).toBe(result.data.numbers.length);
  });

  it('returns numbers sorted ascending', () => {
    const result = generateQuickPick(12);
    if (!result.ok) throw new Error('Expected ok');
    for (let i = 1; i < result.data.numbers.length; i++) {
      expect(result.data.numbers[i]).toBeGreaterThan(result.data.numbers[i - 1]);
    }
  });

  it('generates strong number in range 1-7', () => {
    const result = generateQuickPick(6);
    if (!result.ok) throw new Error('Expected ok');
    expect(result.data.strongNumber).toBeGreaterThanOrEqual(1);
    expect(result.data.strongNumber).toBeLessThanOrEqual(7);
  });

  it('passes statistical validation over 100 iterations', () => {
    for (let i = 0; i < 100; i++) {
      const result = generateQuickPick(12);
      if (!result.ok) throw new Error('Expected ok');
      const { numbers, strongNumber } = result.data;

      expect(numbers).toHaveLength(12);
      expect(new Set(numbers).size).toBe(12);
      expect(strongNumber).toBeGreaterThanOrEqual(1);
      expect(strongNumber).toBeLessThanOrEqual(7);

      for (const n of numbers) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(37);
      }

      for (let j = 1; j < numbers.length; j++) {
        expect(numbers[j]).toBeGreaterThan(numbers[j - 1]);
      }
    }
  });
});

describe('Quick Pick crypto randomness (#66)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('draws from expo-crypto getRandomValues and never from Math.random', () => {
    const cryptoSpy = jest.spyOn(Crypto, 'getRandomValues');
    const mathSpy = jest.spyOn(Math, 'random');
    const result = generateQuickPick(6);
    expect(result.ok).toBe(true);
    expect(cryptoSpy).toHaveBeenCalled();
    expect(mathSpy).not.toHaveBeenCalled();
  });

  it('rejects values in the last partial block to avoid modulo bias', () => {
    // max 7: limit = 2^32 - (2^32 % 7). 2^32 % 7 = 4, so limit = 2^32 - 4.
    const limit = 0x1_0000_0000 - 4;
    const values = [limit, limit + 3, 15]; // first two rejected, 15 accepted -> 15 % 7 = 1
    const spy = jest.spyOn(Crypto, 'getRandomValues').mockImplementation(((arr: Uint32Array) => {
      arr[0] = values.shift() as number;
      return arr;
    }) as typeof Crypto.getRandomValues);
    expect(secureRandomInt(7)).toBe(1);
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it('maps accepted values uniformly into range', () => {
    jest.spyOn(Crypto, 'getRandomValues').mockImplementation(((arr: Uint32Array) => {
      arr[0] = 0xffff_ffff - 4; // largest accepted value for max 7 -> 6
      return arr;
    }) as typeof Crypto.getRandomValues);
    expect(secureRandomInt(7)).toBe(6);
  });

  it('rejects an invalid bound', () => {
    expect(() => secureRandomInt(0)).toThrow(RangeError);
    expect(() => secureRandomInt(2.5)).toThrow(RangeError);
  });
});
