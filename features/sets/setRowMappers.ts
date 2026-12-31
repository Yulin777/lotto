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

  // Which field failed, so the caller can say something useful in the log (#57 review).
  let badField: string | null = null;
  const fail = (field: string) => {
    badField = badField ?? field;
  };

  /** A missing or explicitly null field is unset; anything else must be a boolean. */
  const bool = (raw: unknown, field: string, fallback: boolean): boolean => {
    if (raw === undefined || raw === null) return fallback;
    if (typeof raw === 'boolean') return raw;
    fail(field);
    return fallback;
  };

  /** A missing or explicitly null field is unset; anything else must be a number. */
  const num = (raw: unknown, field: string, min: number, max: number): number | undefined => {
    if (raw === undefined || raw === null) return undefined;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max) return raw;
    fail(field);
    return undefined;
  };

  const ratio = (raw: unknown, field: string): FilterConfig['oddEvenRatio'] => {
    if (raw === undefined || raw === null) return null;
    if (typeof raw === 'string' && RATIOS.includes(raw)) {
      return raw as NonNullable<FilterConfig['oddEvenRatio']>;
    }
    fail(field);
    return null;
  };

  /**
   * A list of lotto numbers: integers in range, no duplicates, and copied so the row's
   * array is not aliased into app state (#57 review).
   */
  const numberList = (raw: unknown, field: string): number[] => {
    if (raw === undefined || raw === null) return [];
    if (
      Array.isArray(raw) &&
      raw.every((n) => Number.isInteger(n) && n >= NUMBER_MIN && n <= NUMBER_MAX)
    ) {
      return [...new Set(raw as number[])];
    }
    fail(field);
    return [];
  };

  /**
   * A toggle: `enabled` plus its own numbers, both required when the object is
   * present. Typed per toggle, so a typo in a key is a compile error rather than a
   * cast over a shape the validation never proved (#57 review).
   */
  const toggle = <T>(
    raw: unknown,
    field: string,
    build: (enabled: boolean, read: (key: string, min: number, max: number) => number | undefined) => T,
  ): T | null => {
    if (raw === undefined || raw === null) return null;
    if (!isRecord(raw)) {
      fail(field);
      return null;
    }
    if (typeof raw.enabled !== 'boolean') {
      fail(`${field}.enabled`);
      return null;
    }
    const read = (key: string, min: number, max: number) => {
      const v = raw[key];
      if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) {
        fail(`${field}.${key}`);
        return undefined;
      }
      return v;
    };
    return build(raw.enabled, read);
  };

  const frequencyBias = toggle(value.frequencyBias, 'frequencyBias', (enabled, read) => {
    const strength = read('value', 0, 100);
    return strength === undefined ? null : { enabled, value: strength };
  });

  const overduePriority = toggle(value.overduePriority, 'overduePriority', (enabled, read) => {
    // A negative intensity would weight the wrong way; the engine has no clamp here.
    const intensity = read('intensity', 0, 100);
    return intensity === undefined ? null : { enabled, intensity };
  });

  const sumRange = toggle(value.sumRange, 'sumRange', (enabled, read) => {
    const min = read('min', 6, 37 * 6);
    const max = read('max', 6, 37 * 6);
    if (min === undefined || max === undefined) return null;
    // min > max is unsatisfiable: the engine would retry until it gave up.
    if (min > max) {
      fail('sumRange');
      return null;
    }
    return { enabled, min, max };
  });

  const config: FilterConfig = {
    frequencyBias: frequencyBias ?? null,
    overduePriority: overduePriority ?? null,
    pairSynergy: bool(value.pairSynergy, 'pairSynergy', DEFAULT_FILTER_CONFIG.pairSynergy),
    oddEvenRatio: ratio(value.oddEvenRatio, 'oddEvenRatio'),
    highLowBalance: ratio(value.highLowBalance, 'highLowBalance'),
    sumRange: sumRange ?? null,
    primeBias: bool(value.primeBias, 'primeBias', DEFAULT_FILTER_CONFIG.primeBias),
    whitelist: numberList(value.whitelist, 'whitelist'),
    blacklist: numberList(value.blacklist, 'blacklist'),
    // A count of allowed consecutive numbers is a whole number or nothing.
    maxConsecutive: (() => {
      const raw = value.maxConsecutive;
      if (raw === undefined || raw === null) return null;
      if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 5) return raw;
      fail('maxConsecutive');
      return null;
    })(),
    avoidPastWinners: bool(
      value.avoidPastWinners,
      'avoidPastWinners',
      DEFAULT_FILTER_CONFIG.avoidPastWinners,
    ),
  };

  // A number on both lists is a contradiction, not a preference.
  const overlap = config.whitelist.filter((n) => config.blacklist.includes(n));
  if (overlap.length > 0) fail('whitelist/blacklist');

  return badField === null ? config : null;
}

/**
 * One story for the whole row (#57): every column the database constrains
 * (`set_size`, `source`, the flags) is trusted through the `Database` type, and the
 * one column with no constraint, the `filter_config` JSON, is validated field by
 * field. `numbers` is the exception among the constrained columns: it arrives as a
 * JSON array too, and a non-array there crashes the set card, so it is guarded.
 */
/**
 * One story for the whole row (#57): every column the database constrains
 * (`set_size`, `source`, the numbers, the flags) is trusted through the `Database`
 * type, and the one column with no constraint, the `filter_config` JSON, is
 * validated field by field. A column added to the schema without a constraint
 * belongs in `toFilterConfig`'s list, not in a new cast.
 */
export function mapFromDb(row: SetRow): LottoSet {
  const filterConfig = toFilterConfig(row.filter_config);
  // A config that cannot be read and a set that never had one look identical in the
  // UI, so say which rows lost theirs: a bad migration would otherwise present as
  // "filters stopped working" with no signal at all (#57 review).
  if (filterConfig === null && row.filter_config !== null && row.filter_config !== undefined) {
    console.warn(
      `[sets] filter_config for set ${row.id} could not be read; keeping the numbers and showing no filters`,
    );
  }
  return {
    id: row.id,
    userId: row.user_id,
    numbers: Array.isArray(row.numbers) ? row.numbers : [],
    strongNumber: row.strong_number,
    setSize: toSetSize(row.set_size),
    isDoubleLotto: row.is_double_lotto,
    isPinned: row.is_pinned,
    source: toSetSource(row.source),
    filterConfig,
    createdAt: row.created_at,
  };
}
