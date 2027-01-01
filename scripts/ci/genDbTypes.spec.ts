/* eslint-disable @typescript-eslint/no-require-imports -- the generator is CommonJS (.cjs), so it is required rather than imported */
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The generator reads SQL, so its tests are fixtures: a small migrations directory in,
// a table map out. What matters is that it never drops a column silently and that the
// Insert/Row nullability rules stay the ones the app relies on.
const { tablesFromMigrations, tsType } = require('./genDbTypes.cjs');

function migrations(...files: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'migrations-'));
  mkdirSync(dir, { recursive: true });
  files.forEach((sql, index) => writeFileSync(join(dir, `${String(index + 1).padStart(3, '0')}_x.sql`), sql));
  return dir;
}

describe('genDbTypes', () => {
  it('maps SQL types to the TypeScript types the app already used', () => {
    expect(tsType('integer')).toBe('number');
    expect(tsType('integer[]')).toBe('number[]');
    expect(tsType('timestamptz')).toBe('string');
    expect(tsType('boolean')).toBe('boolean');
    expect(tsType('jsonb')).toBe('unknown');
    expect(tsType('float')).toBe('number');
  });

  it('reads a primary key as not null even when the column does not say so', () => {
    const dir = migrations('create table t (\n  id uuid primary key default gen_random_uuid(),\n  name text\n);');
    const t = tablesFromMigrations(dir).get('t');
    expect(t.get('id')).toMatchObject({ type: 'uuid', notNull: true, hasDefault: true });
    expect(t.get('name')).toMatchObject({ type: 'text', notNull: false, hasDefault: false });
  });

  it('keeps a column whose definition spans a check expression with commas', () => {
    const dir = migrations(
      'create table sets (\n  numbers integer[] not null check (array_length(numbers, 1) = 6),\n  strong_number integer not null,\n  check (strong_number between 1 and 7)\n);',
    );
    const t = tablesFromMigrations(dir).get('sets');
    expect([...t.keys()]).toEqual(['numbers', 'strong_number']);
  });

  it('applies add, drop and rename from later migrations', () => {
    const dir = migrations(
      'create table draws (\n  draw_number integer primary key\n);',
      'alter table draws add column if not exists max_number integer not null default 37;\nalter table draws drop column if exists old_col;\nalter table draws rename column draw_number to number;',
    );
    const t = tablesFromMigrations(dir).get('draws');
    expect([...t.keys()]).toEqual(['number', 'max_number']);
    expect(t.get('max_number')).toMatchObject({ type: 'integer', notNull: true, hasDefault: true });
  });

  it('leaves the internal tables out', () => {
    const dir = migrations('create table pipeline_health (\n  id bigserial primary key\n);');
    expect(tablesFromMigrations(dir).has('pipeline_health')).toBe(false);
  });

  it('reads a create table written on one line', () => {
    const dir = migrations('create table t (id integer primary key, name text);');
    expect([...tablesFromMigrations(dir).get('t').keys()]).toEqual(['id', 'name']);
  });

  it('fails loudly on a column it cannot read through alter table', () => {
    const dir = migrations(
      'create table t (\n  id integer primary key\n);',
      'alter table t add column odd mystery_type not null;',
    );
    expect(() => tablesFromMigrations(dir)).toThrow(/cannot parse the column "odd mystery_type not null" added to t/);
  });

  it('fails loudly when a create table cannot be read at all', () => {
    const dir = migrations('create table t as select 1 as id;');
    expect(() => tablesFromMigrations(dir)).toThrow(/could not read its columns/);
  });

  it('is the check CI actually runs', () => {
    const pkg = JSON.parse(readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'));
    expect(pkg.scripts['check:dbtypes']).toBe('node scripts/ci/genDbTypes.cjs --check');
    expect(pkg.scripts['gen:dbtypes']).toBe('node scripts/ci/genDbTypes.cjs');
    const ci = readFileSync(join(__dirname, '..', '..', '.github', 'workflows', 'ci.yml'), 'utf8');
    expect(ci).toContain('npm run check:dbtypes');
  });

  it('fails loudly on a type it cannot read instead of dropping the column', () => {
    const dir = migrations('create table t (\n  odd mystery_type not null\n);');
    expect(() => tablesFromMigrations(dir)).toThrow(/cannot parse the column "odd mystery_type not null"/);
  });
});
