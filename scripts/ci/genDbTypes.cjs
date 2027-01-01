#!/usr/bin/env node
// Generate lib/database.types.ts from supabase/migrations (#165).
//
// The file used to be written by hand, so a migration could add, rename or retype a
// column and nothing noticed until something read the missing field at runtime. This
// reads the migrations in filename order and emits the `Database` type the app uses.
//
// What is generated: the Tables block (Row, Insert, Update, Relationships per table).
// What is kept by hand and carried forward verbatim: Views, Functions, Enums and
// CompositeTypes. Views are empty today, and the RPC signatures in Functions cannot be
// read out of the migrations without resolving every argument type.
//
// Usage:
//   node scripts/ci/genDbTypes.cjs            # write lib/database.types.ts
//   node scripts/ci/genDbTypes.cjs --check    # exit 1 when the committed file differs
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const MIGRATIONS = path.join(ROOT, 'supabase', 'migrations');
const TYPES = path.join(ROOT, 'lib', 'database.types.ts');

// Tables the app does not query: internal bookkeeping only.
const IGNORED_TABLES = new Set(['lotto_maintenance_log', 'notification_runs', 'pipeline_health']);

const HEADER = `/**
 * The subset of the Supabase schema this app uses, written as the \`Database\` type
 * \`createClient\` accepts (#57).
 *
 * GENERATED FILE - do not edit the Tables block by hand. It is produced from
 * supabase/migrations by \`npm run gen:dbtypes\` (#165), and CI fails when the committed
 * file differs from what the migrations produce, so a schema change has to arrive with
 * its types.
 *
 * Views, Functions, Enums and CompositeTypes below are kept by hand: the migrations do
 * not describe RPC signatures well enough to generate them. Regenerating leaves them
 * untouched.
 *
 * Rows are \`Row\`, what \`insert\`/\`update\` accept is \`Insert\`/\`Update\`, so an insert
 * that forgets a required column is a type error rather than a runtime 400.
 */`;

/** Split a create-table body on the commas that separate its items, not the ones
 * inside numeric(10,2) or a check expression. */
function splitItems(body) {
  const items = [];
  let depth = 0;
  let current = '';
  for (const char of body) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      items.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  items.push(current);
  return items.map((item) => item.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function stripComments(sql) {
  return sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Split a column definition line into name, sql type and the rest. */
const SQL_TYPE =
  /^(?:integer|int|int2|int4|int8|bigint|smallint|serial|bigserial|float|float4|float8|text|uuid|timestamptz|timestamp(?:tz)?|date|time|boolean|bool|jsonb|json|numeric|decimal|real|double precision|character varying|varchar|bytea|interval)(?:\s*\(\s*\d+(?:\s*,\s*\d+)?\s*\))?(?:\s*\[\s*\])?/i;

function parseColumn(line) {
  const name = /^\s*([a-z_][a-z0-9_]*)\s+/i.exec(line);
  if (!name) return null;
  if (/^\s*(constraint|primary|unique|check|foreign|exclude)\b/i.test(line)) return null;
  const type = SQL_TYPE.exec(line.slice(name[0].length));
  if (!type) return null;
  const rest = line.slice(name[0].length + type[0].length);
  const sqlType = type[0].trim().toLowerCase().replace(/\s+/g, ' ').replace(/\s*\[\s*\]/g, '[]');
  return {
    name: name[1],
    type: sqlType,
    // A primary key is not null whether or not the migration says so.
    notNull: /\bnot\s+null\b/i.test(rest) || /\bprimary\s+key\b/i.test(rest),
    hasDefault: /\bdefault\b/i.test(rest) || /^(serial|bigserial)$/.test(sqlType),
  };
}

/** table -> Map(column -> {type, notNull, hasDefault}) as the migrations leave it. */
function tablesFromMigrations(dir = MIGRATIONS) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const tables = new Map();
  for (const file of files) {
    const sql = stripComments(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const match of sql.matchAll(
      /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)\s*\(([\s\S]*?)\)\s*;/gi,
    )) {
      const [, table, body] = match;
      if (IGNORED_TABLES.has(table)) continue;
      const columns = tables.get(table) ?? new Map();
      for (const item of splitItems(body)) {
        if (/^(constraint|primary\s+key|unique|check|foreign|exclude)\b/i.test(item)) continue;
        const column = parseColumn(item);
        // Never drop a column silently: an unreadable type would quietly shrink the
        // generated schema, which is the failure this whole check exists to catch.
        if (!column) throw new Error(`${file}: cannot parse the column "${item}" of table ${table}`);
        columns.set(column.name, column);
      }
      tables.set(table, columns);
    }
    // A create table the column-list pattern could not read (one line without the
    // usual layout, or `create table ... as select`) must not vanish silently.
    for (const named of sql.matchAll(
      /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)/gi,
    )) {
      const table = named[1];
      if (IGNORED_TABLES.has(table) || tables.has(table)) continue;
      throw new Error(`${file}: found create table ${table} but could not read its columns`);
    }
    for (const match of sql.matchAll(
      /alter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)\s+([\s\S]*?);/gi,
    )) {
      const [, table, body] = match;
      if (IGNORED_TABLES.has(table)) continue;
      const columns = tables.get(table) ?? new Map();
      for (const add of body.matchAll(/add\s+column\s+(?:if\s+not\s+exists\s+)?([^,;]+)/gi)) {
        const item = add[1].trim();
        if (/^(constraint|primary\s+key|unique|check|foreign|exclude)\b/i.test(item)) continue;
        const column = parseColumn(item);
        // Same rule as the create path: an unreadable column is an error, not a
        // column that quietly stops existing.
        if (!column) {
          throw new Error(`${file}: cannot parse the column "${item}" added to ${table}`);
        }
        columns.set(column.name, column);
      }
      for (const drop of body.matchAll(/drop\s+column\s+(?:if\s+exists\s+)?([a-z_][a-z0-9_]*)/gi)) {
        columns.delete(drop[1]);
      }
      for (const rename of body.matchAll(
        /rename\s+column\s+([a-z_][a-z0-9_]*)\s+to\s+([a-z_][a-z0-9_]*)/gi,
      )) {
        const existing = columns.get(rename[1]);
        if (existing) {
          // Rebuild in place: a rename must not move the column to the end of the
          // table, which would churn the generated file for no schema change.
          const renamed = new Map();
          for (const [key, value] of columns) {
            renamed.set(key === rename[1] ? rename[2] : key, key === rename[1] ? { ...value, name: rename[2] } : value);
          }
          columns.clear();
          for (const [key, value] of renamed) columns.set(key, value);
        }
      }
      tables.set(table, columns);
    }
  }
  return tables;
}

/** SQL type -> TypeScript type, the same mapping the hand-written file used. */
function tsType(sqlType) {
  const array = sqlType.endsWith('[]');
  const base = array ? sqlType.slice(0, -2).trim() : sqlType;
  let ts;
  if (/^(int|int2|int4|int8|integer|bigint|smallint|serial|bigserial|numeric|decimal|real|float|float4|float8|double precision)$/.test(base)) ts = 'number';
  else if (/^(boolean|bool)$/.test(base)) ts = 'boolean';
  else if (/^(json|jsonb)$/.test(base)) ts = 'unknown';
  else ts = 'string'; // text, varchar, uuid, date, time, timestamptz, timestamp, ...
  return array ? `${ts}[]` : ts;
}

/** The Views/Functions/Enums/CompositeTypes blocks, copied from the committed file. */
function keptBlocks(source) {
  const from = source.indexOf('    Views:');
  if (from === -1) throw new Error('lib/database.types.ts has no Views block to preserve');
  return source.slice(from).replace(/\s+$/, '\n');
}

function render(source) {
  const tables = tablesFromMigrations();
  const out = [HEADER, 'export interface Database {', '  public: {', '    Tables: {'];
  for (const [table, columns] of tables) {
    out.push(`      ${table}: {`, '        Row: {');
    for (const column of columns.values()) {
      out.push(`          ${column.name}: ${tsType(column.type)}${column.notNull ? '' : ' | null'};`);
    }
    out.push('        };', '        Insert: {');
    for (const column of columns.values()) {
      const optional = !column.notNull || column.hasDefault;
      out.push(`          ${column.name}${optional ? '?' : ''}: ${tsType(column.type)}${column.notNull ? '' : ' | null'};`);
    }
    out.push(
      '        };',
      `        Update: Partial<Database['public']['Tables']['${table}']['Insert']>;`,
      '        Relationships: [];',
      '      };',
    );
  }
  out.push('    };');
  return out.join('\n') + '\n' + keptBlocks(source);
}

function main() {
  const source = fs.readFileSync(TYPES, 'utf8');
  const generated = render(source);
  if (process.argv.includes('--check')) {
    if (generated !== source) {
      console.error('lib/database.types.ts does not match supabase/migrations. Run: npm run gen:dbtypes');
      process.exit(1);
    }
    console.log('lib/database.types.ts matches the migrations.');
    return;
  }
  fs.writeFileSync(TYPES, generated);
  console.log('wrote lib/database.types.ts');
}

if (require.main === module) main();

module.exports = { tablesFromMigrations, tsType, render };
