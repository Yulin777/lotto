import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LOTTO_MAX } from '../../lib/gameConstants';

/**
 * The pool size is 37 in one TypeScript constant and in SQL that cannot import it (#316).
 *
 * The TS side imports LOTTO_MAX everywhere now. The SQL cannot, so this is the loud
 * failure that replaces the quiet one: a matrix change that misses a migration would
 * otherwise filter to the old matrix and say nothing.
 */
const root = join(__dirname, '..', '..');
const migrations = join(root, 'supabase', 'migrations');

function poolSizeLiterals(): { file: string; line: number; text: string; value: number }[] {
  const found: { file: string; line: number; text: string; value: number }[] = [];
  for (const file of readdirSync(migrations).filter((name) => name.endsWith('.sql'))) {
    readFileSync(join(migrations, file), 'utf8')
      .split('\n')
      .forEach((line, index) => {
        const match =
          /max_number\s*=\s*(\d+)/i.exec(line) ??
          /max_number\s+integer\s+not null\s+default\s+(\d+)/i.exec(line);
        if (match) found.push({ file, line: index + 1, text: line.trim(), value: Number(match[1]) });
      });
  }
  return found;
}

describe('the pool size has one source of truth (#316)', () => {
  it('every migration names the same pool size as LOTTO_MAX', () => {
    const literals = poolSizeLiterals();
    // If the SQL stops mentioning the matrix at all, this spec has stopped checking
    // anything, which is a failure of its own.
    expect(literals.length).toBeGreaterThanOrEqual(5);
    const drifted = literals
      .filter((entry) => entry.value !== LOTTO_MAX)
      .map((entry) => `${entry.file}:${entry.line}: ${entry.text}`);
    expect(drifted).toEqual([]);
  });

  it('keeps one TypeScript constant, with no second copy', () => {
    // The definition lives in gameConstants since #67; analyticsTypes only
    // re-exports it for the edge functions.
    expect(readFileSync(join(root, 'lib', 'gameConstants.ts'), 'utf8')).toMatch(
      /export const LOTTO_MAX = \d+;/,
    );
    expect(readFileSync(join(root, 'lib', 'analyticsTypes.ts'), 'utf8')).not.toMatch(
      /export const LOTTO_MAX = \d+;/,
    );
    // The duplicate that #316 removed: offlineDraws had its own 37 under another name.
    expect(readFileSync(join(root, 'lib', 'offlineDraws.ts'), 'utf8')).not.toMatch(
      /CURRENT_MAX_NUMBER/,
    );
  });
});
