import type { Database } from '@/lib/database.types';
import type { DrawResult } from '@/lib/types';

type DrawRow = Database['public']['Tables']['draws']['Row'];

/**
 * The columns every caller selects. `useDraws` reads the whole row, while
 * `useFullDrawHistory` names its columns, so both narrow through the same type.
 */
export type DrawFields = Pick<
  DrawRow,
  'draw_number' | 'date' | 'time' | 'numbers' | 'strong_number' | 'total_prizes'
>;

/**
 * Narrow a `draws` row to the shape the UI uses (#57).
 *
 * The row is typed from `Database`, so a renamed or dropped column is a compile
 * error here rather than a silent `undefined` in a card. The null and array
 * guards stay because a row can still arrive with a null the schema allows
 * (`time`, `total_prizes`) or with data written before a constraint existed.
 */
export function mapDraw(row: DrawFields): DrawResult {
  return {
    drawNumber: row.draw_number ?? 0,
    date: row.date ?? '',
    time: row.time ?? '',
    numbers: Array.isArray(row.numbers) ? row.numbers : [],
    strongNumber: row.strong_number ?? 0,
    totalPrizes: row.total_prizes ?? 0,
  };
}
