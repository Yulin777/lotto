import { useFilterStore } from './filterStore';
import { DEFAULT_FILTER_CONFIG, getActiveFilterCount } from './types';
import type { FilterConfig } from './types';

beforeEach(() => {
  useFilterStore.setState({ config: DEFAULT_FILTER_CONFIG });
});

describe('filterStore setters', () => {
  it('setFrequencyBias updates frequencyBias in config', () => {
    useFilterStore.getState().setFrequencyBias({ enabled: true, value: 0.5 });
    expect(useFilterStore.getState().config.frequencyBias).toEqual({ enabled: true, value: 0.5 });
  });

  it('setOverduePriority updates overduePriority in config', () => {
    useFilterStore.getState().setOverduePriority({ enabled: true, intensity: 0.8 });
    expect(useFilterStore.getState().config.overduePriority).toEqual({ enabled: true, intensity: 0.8 });
  });

  it('setPairSynergy updates pairSynergy in config', () => {
    useFilterStore.getState().setPairSynergy(true);
    expect(useFilterStore.getState().config.pairSynergy).toBe(true);
  });

  it('setOddEvenRatio updates oddEvenRatio in config', () => {
    useFilterStore.getState().setOddEvenRatio('3:3');
    expect(useFilterStore.getState().config.oddEvenRatio).toBe('3:3');
  });

  it('setHighLowBalance updates highLowBalance in config', () => {
    useFilterStore.getState().setHighLowBalance('auto');
    expect(useFilterStore.getState().config.highLowBalance).toBe('auto');
  });

  it('setSumRange updates sumRange in config', () => {
    useFilterStore.getState().setSumRange({ enabled: true, min: 100, max: 150 });
    expect(useFilterStore.getState().config.sumRange).toEqual({ enabled: true, min: 100, max: 150 });
  });

  it('setPrimeBias updates primeBias in config', () => {
    useFilterStore.getState().setPrimeBias(true);
    expect(useFilterStore.getState().config.primeBias).toBe(true);
  });

  it('setFrequencyBias to null clears the field', () => {
    useFilterStore.getState().setFrequencyBias({ enabled: true, value: 1 });
    useFilterStore.getState().setFrequencyBias(null);
    expect(useFilterStore.getState().config.frequencyBias).toBeNull();
  });
});

describe('resetFilters', () => {
  it('resets config to DEFAULT_FILTER_CONFIG', () => {
    useFilterStore.getState().setFrequencyBias({ enabled: true, value: 0.5 });
    useFilterStore.getState().setPairSynergy(true);
    useFilterStore.getState().setOddEvenRatio('auto');
    useFilterStore.getState().resetFilters();
    expect(useFilterStore.getState().config).toEqual(DEFAULT_FILTER_CONFIG);
  });
});

describe('getActiveFilterCount', () => {
  it('returns 0 for default config', () => {
    expect(getActiveFilterCount(DEFAULT_FILTER_CONFIG)).toBe(0);
  });

  it('returns 11 when all filters are active', () => {
    const allActive: FilterConfig = {
      frequencyBias: { enabled: true, value: 0.5 },
      overduePriority: { enabled: true, intensity: 0.7 },
      pairSynergy: true,
      oddEvenRatio: '3:3',
      highLowBalance: 'auto',
      sumRange: { enabled: true, min: 100, max: 150 },
      primeBias: true,
      whitelist: [7, 13],
      blacklist: [4, 22],
      maxConsecutive: 2,
      avoidPastWinners: true,
    };
    expect(getActiveFilterCount(allActive)).toBe(11);
  });

  it('returns correct partial count', () => {
    const partial: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      pairSynergy: true,
      oddEvenRatio: '4:2',
      primeBias: true,
    };
    expect(getActiveFilterCount(partial)).toBe(3);
  });

  it('counts frequencyBias with enabled:true and value:0 as active', () => {
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      frequencyBias: { enabled: true, value: 0 },
    };
    expect(getActiveFilterCount(config)).toBe(1);
  });

  it('does not count frequencyBias with enabled:false as active', () => {
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      frequencyBias: { enabled: false, value: 0.5 },
    };
    expect(getActiveFilterCount(config)).toBe(0);
  });

  it('does not count sumRange with enabled:false as active', () => {
    const config: FilterConfig = {
      ...DEFAULT_FILTER_CONFIG,
      sumRange: { enabled: false, min: 100, max: 150 },
    };
    expect(getActiveFilterCount(config)).toBe(0);
  });
});
