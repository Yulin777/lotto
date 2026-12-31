/* eslint-disable @typescript-eslint/no-require-imports -- the module under test is CommonJS (.cjs), so it is required rather than imported */
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { postgresBinDirs, requireConnection } = require('./sqlTestDb.cjs');

describe('sqlTestDb (#127)', () => {
  it('finds every installed PostgreSQL major, newest first', () => {
    const root = mkdtempSync(join(tmpdir(), 'pg-root-'));
    for (const major of ['14', '16', '17']) {
      mkdirSync(join(root, major, 'bin'), { recursive: true });
      writeFileSync(join(root, major, 'bin', 'initdb'), '');
    }
    // A directory that is not a version, and one without server binaries, are ignored.
    mkdirSync(join(root, 'share'), { recursive: true });
    mkdirSync(join(root, '15', 'bin'), { recursive: true });

    expect(postgresBinDirs(root)).toEqual([
      join(root, '17', 'bin'),
      join(root, '16', 'bin'),
      join(root, '14', 'bin'),
    ]);
    rmSync(root, { recursive: true, force: true });
  });

  it('returns nothing when the root does not exist', () => {
    expect(postgresBinDirs('/nonexistent-postgres')).toEqual([]);
  });

  it('uses the connection when one is available', () => {
    const conn = { url: 'postgresql://example' };
    expect(requireConnection({ CI: 'true' }, () => conn)).toBe(conn);
  });

  // The whole point of #127: in CI a missing database must fail, not skip.
  it('fails in CI when no database is available', () => {
    expect(() => requireConnection({ CI: 'true' }, () => null)).toThrow(/requires one/);
  });

  it('fails locally when LOTTO_SQL_REQUIRED asks for it', () => {
    expect(() => requireConnection({ LOTTO_SQL_REQUIRED: '1' }, () => null)).toThrow(/requires one/);
  });

  it('returns null locally so the specs can skip', () => {
    expect(requireConnection({}, () => null)).toBeNull();
  });
});
