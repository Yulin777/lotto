export interface FilterConfig {
  frequencyBias: {
    enabled: boolean;
    value: number;
  } | null;
  overduePriority: {
    enabled: boolean;
    intensity: number;
  } | null;
  pairSynergy: boolean;
  oddEvenRatio: 'auto' | '3:3' | '4:2' | null;
  highLowBalance: 'auto' | '3:3' | '4:2' | null;
  sumRange: {
    enabled: boolean;
    min: number;
    max: number;
  } | null;
  primeBias: boolean;
}

export const DEFAULT_FILTER_CONFIG: FilterConfig = {
  frequencyBias: null,
  overduePriority: null,
  pairSynergy: false,
  oddEvenRatio: null,
  highLowBalance: null,
  sumRange: null,
  primeBias: false,
};

export function getActiveFilterCount(config: FilterConfig): number {
  let count = 0;
  if (config.frequencyBias?.enabled) count++;
  if (config.overduePriority?.enabled) count++;
  if (config.pairSynergy) count++;
  if (config.oddEvenRatio !== null) count++;
  if (config.highLowBalance !== null) count++;
  if (config.sumRange?.enabled) count++;
  if (config.primeBias) count++;
  return count;
}

export interface FilteredSet {
  numbers: number[];       // sorted ascending, length = setSize
  strongNumber: number;    // 1-7
  appliedFilters: number;  // count of active filters used
}

export type FilterError =
  | { code: 'NO_DRAWS'; message: string }
  | { code: 'GENERATION_FAILED'; message: string };
