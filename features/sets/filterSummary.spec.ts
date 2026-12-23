import { describeActiveFilters } from './filterSummary';
import { DEFAULT_FILTER_CONFIG, getActiveFilterCount, type FilterConfig } from './types';
import { translateIn } from '@/lib/i18n';

const en = (key: any, params?: any) => translateIn('en', key, params);
const he = (key: any, params?: any) => translateIn('he', key, params);

describe('describeActiveFilters', () => {
  it('returns nothing for null or default config', () => {
    expect(describeActiveFilters(null, en)).toEqual([]);
    expect(describeActiveFilters(DEFAULT_FILTER_CONFIG, en)).toEqual([]);
  });

  it('lists every active filter with its value, matching the active filter count', () => {
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      frequencyBias: { enabled: true, value: -0.5 },
      overduePriority: { enabled: true, intensity: 0.5 },
      pairSynergy: true,
      oddEvenRatio: '3:3',
      highLowBalance: 'auto',
      sumRange: { enabled: true, min: 100, max: 130 },
      primeBias: true,
      whitelist: [7, 3],
      blacklist: [22],
      maxConsecutive: 2,
      avoidPastWinners: true,
    };
    const list = describeActiveFilters(config, en);
    expect(list).toHaveLength(getActiveFilterCount(config));
    expect(list[0]).toContain('Hot / Cold Bias');
    expect(list[0]).toContain('Cold');
    expect(list).toContain('Common Pairs');
    expect(list.some((l) => l.startsWith('Odd / Even Ratio') && l.includes('3:3'))).toBe(true);
    expect(list.some((l) => l.startsWith('High / Low Balance') && l.includes('Auto'))).toBe(true);
    expect(list.some((l) => l.startsWith('Sum Range') && l.includes('100–130'))).toBe(true);
    expect(list.some((l) => l.startsWith('Must Have') && l.includes('3, 7'))).toBe(true);
    expect(list.some((l) => l.startsWith('Must Not Have') && l.includes('22'))).toBe(true);
    expect(list.some((l) => l.startsWith('Sequential Limiter') && l.includes('Max 2'))).toBe(true);
    expect(list).toContain('Avoid Past Winners');
  });

  it('ignores disabled slider filters', () => {
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      frequencyBias: { enabled: false, value: 1 },
      sumRange: { enabled: false, min: 100, max: 130 },
      pairSynergy: true,
    };
    expect(describeActiveFilters(config, en)).toEqual(['Common Pairs']);
  });

  it('uses Hebrew names', () => {
    const config: FilterConfig = { ...DEFAULT_FILTER_CONFIG, pairSynergy: true, oddEvenRatio: 'auto' };
    const list = describeActiveFilters(config, he);
    expect(list[0]).toBe('זוגות נפוצים');
    expect(list[1]).toContain('יחס אי-זוגי / זוגי');
    expect(list[1]).toContain('אוטומטי');
  });
});
