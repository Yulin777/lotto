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
  whitelist: number[];
  blacklist: number[];
  maxConsecutive: number | null;
  avoidPastWinners: boolean;
}

export const DEFAULT_FILTER_CONFIG: FilterConfig = {
  frequencyBias: null,
  overduePriority: null,
  pairSynergy: false,
  oddEvenRatio: null,
  highLowBalance: null,
  sumRange: null,
  primeBias: false,
  whitelist: [],
  blacklist: [],
  maxConsecutive: null,
  avoidPastWinners: false,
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
  if (config.whitelist?.length > 0) count++;
  if (config.blacklist?.length > 0) count++;
  if (config.maxConsecutive !== null && config.maxConsecutive !== undefined) count++;
  if (config.avoidPastWinners) count++;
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
