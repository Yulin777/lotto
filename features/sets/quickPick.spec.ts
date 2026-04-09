import { generateQuickPick } from './quickPick';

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
