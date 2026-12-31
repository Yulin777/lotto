import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { schemaFromMigrations, schemaFromTypes, diff, parseProblem } = require('./dbTypesDrift.cjs');

/** A throwaway tree with the two inputs this check reads. */
function fixture(migrations: Record<string, string>, types: string) {
  const root = mkdtempSync(join(tmpdir(), 'dbtypes-'));
  mkdirSync(join(root, 'supabase', 'migrations'), { recursive: true });
  mkdirSync(join(root, 'lib'), { recursive: true });
  for (const [name, sql] of Object.entries(migrations)) {
    writeFileSync(join(root, 'supabase', 'migrations', name), sql);
  }
  writeFileSync(join(root, 'lib', 'database.types.ts'), types);
  return root;
}

const typesFile = (row: string) => `export interface Database {
  public: {
    Tables: {
      widgets: {
        Row: {
${row}
        };
        Insert: {
          id: number;
        };
      };
    };
  };
}
`;

describe('lib/database.types.ts against supabase/migrations (#165)', () => {
  it('parses the columns a create table and an alter table add', () => {
    const root = fixture(
      {
        '001.sql': 'create table public.widgets (\n  id bigint primary key,\n  name text not null\n);',
        '002.sql': 'alter table public.widgets add column if not exists colour text;',
      },
      typesFile('          id: number;\n          name: string;\n          colour: string | null;'),
    );
    const schema = schemaFromMigrations(join(root, 'supabase', 'migrations'));
    expect([...schema.get('widgets')].sort()).toEqual(['colour', 'id', 'name']);
    const typed = schemaFromTypes(join(root, 'lib', 'database.types.ts'));
    expect([...typed.get('widgets')].sort()).toEqual(['colour', 'id', 'name']);
  });

  it('reports a column a migration adds and the types never learn about', () => {
    const root = fixture(
      { '001.sql': 'create table widgets (\n  id bigint,\n  colour text\n);' },
      typesFile('          id: number;'),
    );
    const { missingInTypes } = diff(
      schemaFromMigrations(join(root, 'supabase', 'migrations')),
      schemaFromTypes(join(root, 'lib', 'database.types.ts')),
    );
    expect(missingInTypes).toEqual(['widgets.colour']);
  });

  it('reports a typed column no migration creates, and a typed table that does not exist', () => {
    const root = fixture(
      { '001.sql': 'create table widgets (\n  id bigint\n);' },
      `export interface Database {
  public: {
    Tables: {
      widgets: {
        Row: {
          id: number;
          ghost: string;
        };
        Insert: { id: number };
      };
      phantoms: {
        Row: { id: number };
        Insert: { id: number };
      };
    };
  };
}
`,
    );
    const { missingInMigrations } = diff(
      schemaFromMigrations(join(root, 'supabase', 'migrations')),
      schemaFromTypes(join(root, 'lib', 'database.types.ts')),
    );
    expect(missingInMigrations).toEqual(['phantoms (no migration creates it)', 'widgets.ghost']);
  });

  it('follows a rename and a drop', () => {
    const root = fixture(
      {
        '001.sql': 'create table widgets (\n  id bigint,\n  colour text,\n  size int\n);',
        '002.sql': 'alter table widgets rename column colour to color;\nalter table widgets drop column size;',
      },
      typesFile('          id: number;\n          color: string | null;'),
    );
    expect(
      diff(
        schemaFromMigrations(join(root, 'supabase', 'migrations')),
        schemaFromTypes(join(root, 'lib', 'database.types.ts')),
      ),
    ).toEqual({ missingInTypes: [], missingInMigrations: [] });
  });

  it('reports a table the migrations create and the types do not mention at all (#165 review)', () => {
    const root = fixture(
      {
        '001.sql':
          'create table widgets (\n  id bigint\n);\ncreate table gadgets (\n  id bigint,\n  name text\n);',
      },
      typesFile('          id: number;'),
    );
    const { missingInTypes } = diff(
      schemaFromMigrations(join(root, 'supabase', 'migrations')),
      schemaFromTypes(join(root, 'lib', 'database.types.ts')),
    );
    expect(missingInTypes).toContain('gadgets (no typed table; every column is missing)');
  });

  it('refuses to report agreement when it parsed nothing (#165 review)', () => {
    expect(parseProblem(new Map(), new Map([['widgets', new Set(['id'])]]))).toContain('parsed 0 table');
    expect(parseProblem(new Map([['widgets', new Set(['id'])]]), new Map())).toContain('0 from lib/database.types.ts');
    const both = new Map([['widgets', new Set(['id'])]]);
    expect(parseProblem(both, new Map([['widgets', new Set(['id'])]]))).toBeNull();
  });

  it('passes on this repository', () => {
    const out = execFileSync('node', [join(__dirname, 'dbTypesDrift.cjs')], { encoding: 'utf8' });
    expect(out).toContain('matches the migrations');
  });

  it('is wired into the checks job', () => {
    const ci = readFileSync(join(__dirname, '..', '..', '.github', 'workflows', 'ci.yml'), 'utf8');
    expect(ci).toContain('run: npm run check:dbtypes');
  });
});
