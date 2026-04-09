import { getPercentileText } from './percentileLookup';

describe('getPercentileText', () => {
  describe('standard format (no totalCombinations)', () => {
    it.each([
      [0, false, 'Better than 0%'],
      [1, false, 'Better than 43%'],
      [2, false, 'Better than 82%'],
      [3, false, 'Better than 97%'],
      [4, false, 'Better than 99.8%'],
      [5, false, 'Better than 99.99%'],
      [6, false, 'Better than 99.9999%'],
    ])('match %i without strong → contains "%s"', (count, strong, expected) => {
      const text = getPercentileText(count, strong);
      expect(text).toContain(expected);
      expect(text).toContain(`${count}/6`);
    });

    it.each([
      [0, true, 'Better than 14%'],
      [1, true, 'Better than 50%'],
      [2, true, 'Better than 86%'],
      [3, true, 'Better than 98%'],
      [4, true, 'Better than 99.9%'],
      [5, true, 'Better than 99.999%'],
    ])('match %i with strong → contains "%s"', (count, strong, expected) => {
      const text = getPercentileText(count, strong);
      expect(text).toContain(expected);
      expect(text).toContain('+ Strong');
    });

    it('6/6 + strong returns Jackpot', () => {
      const text = getPercentileText(6, true);
      expect(text).toContain('Jackpot!');
      expect(text).toContain('6/6 + Strong');
    });
  });

  describe('systematic format (with totalCombinations)', () => {
    it('includes combination count for systematic set', () => {
      const text = getPercentileText(4, false, 924);
      expect(text).toContain('Best of 924 combinations');
      expect(text).toContain('4/6');
      expect(text).toContain('Better than 99.8%');
    });

    it('6/6 + strong systematic returns Jackpot with combinations', () => {
      const text = getPercentileText(6, true, 924);
      expect(text).toContain('Best of 924 combinations');
      expect(text).toContain('Jackpot!');
    });

    it('C(8,6)=28 combinations', () => {
      const text = getPercentileText(3, true, 28);
      expect(text).toContain('Best of 28 combinations');
      expect(text).toContain('3/6 + Strong');
    });
  });

  describe('format correctness', () => {
    it('all counts 0-6 without strong return non-empty strings', () => {
      for (let i = 0; i <= 6; i++) {
        expect(getPercentileText(i, false).length).toBeGreaterThan(0);
      }
    });

    it('all counts 0-6 with strong return non-empty strings', () => {
      for (let i = 0; i <= 6; i++) {
        expect(getPercentileText(i, true).length).toBeGreaterThan(0);
      }
    });
  });
});
