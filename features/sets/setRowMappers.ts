import type { Database } from '@/lib/database.types';
import type { LottoSet } from '@/lib/types';
import { DEFAULT_FILTER_CONFIG, type FilterConfig } from './types';

export type SetRow = Database['public']['Tables']['sets']['Row'];

const SET_SIZES: readonly number[] = [6, 8, 10, 12];
const RATIOS: readonly string[] = ['auto', '3:3', '4:2'];
const NUMBER_MIN = 1;
const NUMBER_MAX = 37;

/**
 * The database guarantees these by constraint, but a row that predates a constraint
 * or came from another client should degrade to a usable set instead of a crash, so
 * each field is narrowed rather than asserted (#57).
 */
export function toSetSize(size: number): LottoSet['setSize'] {
  return SET_SIZES.includes(size) ? (size as LottoSet['setSize']) : 6;
}

export function toSetSource(source: string): LottoSet['source'] {
  return source === 'quick_pick' || source === 'smart_pick' ? source : 'manual';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Narrow a stored `filter_config` to the config the filter engine reads (#57).
 *
 * The column is JSON, so nothing stops a row from carrying `{primeBias: "yes"}` or
 * a whitelist of strings, and a cast would hand that straight to the engine. Every
 * field is checked instead:
 *
 * - a missing field takes the default, so a config written before a filter existed
 *   keeps working;
 * - an unknown extra field is ignored;
 * - a field of the wrong type makes the whole config unreadable, and `null` is
 *   returned, which the app already treats as "no filters".
 *
 * A `null` here is never written back over the stored value: sync only upserts sets
 * that are missing from the server, and the insert path only takes sets built in
 * the app, so the unreadable JSON stays on the server untouched.
 */
export function toFilterConfig(value: unknown): FilterConfig | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) return null;

  let bad = false;

  const bool = (raw: unknown, fallback: boolean): boolean => {
    if (raw === undefined) return fallback;
    if (typeof raw === 'boolean') return raw;
    bad = true;
    return fallback;
  };

  const finite = (raw: unknown, fallback: number): number => {
    if (raw === undefined) return fallback;
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    bad = true;
    return fallback;
  };

  const ratio = (raw: unknown): FilterConfig['oddEvenRatio'] => {
    if (raw === undefined || raw === null) return null;
    if (typeof raw === 'string' && RATIOS.includes(raw)) {
      return raw as NonNullable<FilterConfig['oddEvenRatio']>;
    }
    bad = true;
    return null;
  };

  const numberList = (raw: unknown): number[] => {
    if (raw === undefined) return [];
    if (
      Array.isArray(raw) &&
      raw.every((n) => Number.isInteger(n) && n >= NUMBER_MIN && n <= NUMBER_MAX)
    ) {
      return raw as number[];
    }
    bad = true;
    return [];
  };

  const toggle = <T>(raw: unknown, parse: (fields: Record<string, unknown>) => T): T | null => {
    if (raw === undefined || raw === null) return null;
    if (!isRecord(raw)) {
      bad = true;
      return null;
    }
    return parse(raw);
  };

  // A toggle carries `enabled` plus its own numbers; inside one, every number is
  // required, because a bias with no strength is not a config the engine can run.
  const toggleFields = (raw: Record<string, unknown>, keys: string[]): Record<string, unknown> | null => {
    if (typeof raw.enabled !== 'boolean') {
      bad = true;
      return null;
    }
    const out: Record<string, unknown> = { enabled: raw.enabled };
    for (const key of keys) {
      const v = raw[key];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        bad = true;
        return null;
      }
      out[key] = v;
    }
    return out;
  };

  const config: FilterConfig = {
    frequencyBias: toggle(value.frequencyBias, (f) =>
      toggleFields(f, ['value']),
    ) as FilterConfig['frequencyBias'],
    overduePriority: toggle(value.overduePriority, (f) =>
      toggleFields(f, ['intensity']),
    ) as FilterConfig['overduePriority'],
    pairSynergy: bool(value.pairSynergy, DEFAULT_FILTER_CONFIG.pairSynergy),
    oddEvenRatio: ratio(value.oddEvenRatio),
    highLowBalance: ratio(value.highLowBalance),
    sumRange: toggle(value.sumRange, (f) =>
      toggleFields(f, ['min', 'max']),
    ) as FilterConfig['sumRange'],
    primeBias: bool(value.primeBias, DEFAULT_FILTER_CONFIG.primeBias),
    whitelist: numberList(value.whitelist),
    blacklist: numberList(value.blacklist),
    maxConsecutive:
      value.maxConsecutive === undefined || value.maxConsecutive === null
        ? null
        : finite(value.maxConsecutive, 0),
    avoidPastWinners: bool(value.avoidPastWinners, DEFAULT_FILTER_CONFIG.avoidPastWinners),
  };

  return bad ? null : config;
}

/**
 * One story for the whole row (#57): every column the database constrains
 * (`set_size`, `source`, the numbers, the flags) is trusted through the `Database`
 * type, and the one column with no constraint, the `filter_config` JSON, is
 * validated field by field. A column added to the schema without a constraint
 * belongs in `toFilterConfig`'s list, not in a new cast.
 */
export function mapFromDb(row: SetRow): LottoSet {
  return {
    id: row.id,
    userId: row.user_id,
    numbers: row.numbers,
    strongNumber: row.strong_number,
    setSize: toSetSize(row.set_size),
    isDoubleLotto: row.is_double_lotto,
    isPinned: row.is_pinned,
    source: toSetSource(row.source),
    filterConfig: toFilterConfig(row.filter_config),
    createdAt: row.created_at,
  };
}
