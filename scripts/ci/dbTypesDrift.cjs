#!/usr/bin/env node
/**
 * Compare the hand-written `lib/database.types.ts` against `supabase/migrations`.
 *
 * The types are maintained by hand (the generator needs a live database), so nothing
 * stopped a migration from adding a column the types never learn about: the app then
 * reads a field the compiler does not know exists, or inserts without one and gets a
 * 400 at runtime. This walks the migrations for the tables and columns they create and
 * reports the difference in both directions (#165).
 *
 * It reads SQL text, not a database: it understands `create table`, `alter table ...
 * add column`, `alter table ... rename column` and `alter table ... drop column`. A
 * table it cannot see through (a view, a function returning a row) is out of scope and
 * named as such rather than silently ignored.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const MIGRATIONS = path.join(ROOT, 'supabase', 'migrations');
const TYPES = path.join(ROOT, 'lib', 'database.types.ts');

/** Tables that exist in the schema but are not part of the typed client surface. */
const IGNORED_TABLES = new Set(['lotto_maintenance_log', 'notification_runs', 'pipeline_health']);

function stripComments(sql) {
  return sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
}

/** table -> Set(columns) as the migrations leave it, in filename order. */
function schemaFromMigrations(dir = MIGRATIONS) {
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const schema = new Map();
  for (const file of files) {
    const sql = stripComments(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const match of sql.matchAll(
      /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)\s*\(([\s\S]*?)\n\s*\)\s*;/gi,
    )) {
      const [, table, body] = match;
      const columns = schema.get(table) ?? new Set();
      for (const line of body.split('\n')) {
        const col = /^\s*([a-z_][a-z0-9_]*)\s+[a-z]/i.exec(line);
        if (!col) continue; // constraint lines: primary key, unique, check, foreign
        if (/^\s*(constraint|primary|unique|check|foreign|exclude)\b/i.test(line)) continue;
        columns.add(col[1]);
      }
      schema.set(table, columns);
    }
    for (const match of sql.matchAll(
      /alter\s+table\s+(?:if\s+exists\s+)?(?:public\.)?([a-z_][a-z0-9_]*)\s+([\s\S]*?);/gi,
    )) {
      const [, table, body] = match;
      const columns = schema.get(table) ?? new Set();
      for (const add of body.matchAll(/add\s+column\s+(?:if\s+not\s+exists\s+)?([a-z_][a-z0-9_]*)/gi)) {
        columns.add(add[1]);
      }
      for (const drop of body.matchAll(/drop\s+column\s+(?:if\s+exists\s+)?([a-z_][a-z0-9_]*)/gi)) {
        columns.delete(drop[1]);
      }
      for (const rename of body.matchAll(
        /rename\s+column\s+([a-z_][a-z0-9_]*)\s+to\s+([a-z_][a-z0-9_]*)/gi,
      )) {
        columns.delete(rename[1]);
        columns.add(rename[2]);
      }
      schema.set(table, columns);
    }
  }
  return schema;
}

/** table -> Set(columns) from the `Tables:` block of lib/database.types.ts. */
function schemaFromTypes(file = TYPES) {
  const source = fs.readFileSync(file, 'utf8');
  const tables = new Map();
  const block = source.slice(source.indexOf('Tables: {'), source.indexOf('Views:') === -1 ? undefined : source.indexOf('Views:'));
  const tableRe = /^ {6}([a-z_][a-z0-9_]*):\s*\{/gm;
  const starts = [...block.matchAll(tableRe)];
  starts.forEach((match, index) => {
    const from = match.index + match[0].length;
    const to = index + 1 < starts.length ? starts[index + 1].index : block.length;
    const body = block.slice(from, to);
    const rowStart = body.indexOf('Row: {');
    if (rowStart === -1) return;
    const rowBody = body.slice(rowStart, body.indexOf('Insert:', rowStart) === -1 ? undefined : body.indexOf('Insert:', rowStart));
    const columns = new Set();
    for (const col of rowBody.matchAll(/^\s{10}([a-z_][a-z0-9_]*)\??:/gm)) columns.add(col[1]);
    tables.set(match[1], columns);
  });
  return tables;
}

/** The drift, in both directions. Empty means the two agree. */
function diff(schema, types) {
  const missingInTypes = [];
  const missingInMigrations = [];
  for (const [table, columns] of schema) {
    if (IGNORED_TABLES.has(table)) continue;
    // A table the migrations create and the types do not mention at all is the worst
    // case, not a pass: the app cannot query it and the check used to skip it.
    if (!types.has(table)) {
      missingInTypes.push(`${table} (no typed table; every column is missing)`);
      continue;
    }
    const typed = types.get(table);
    for (const column of columns) {
      if (!typed.has(column)) missingInTypes.push(`${table}.${column}`);
    }
  }
  for (const [table, columns] of types) {
    const migrated = schema.get(table);
    if (!migrated) {
      missingInMigrations.push(`${table} (no migration creates it)`);
      continue;
    }
    for (const column of columns) {
      if (!migrated.has(column)) missingInMigrations.push(`${table}.${column}`);
    }
  }
  return { missingInTypes: missingInTypes.sort(), missingInMigrations: missingInMigrations.sort() };
}

/**
 * A parser that reads nothing must never look like agreement: an empty type file, or a
 * refactor that renames the blocks this reads, would otherwise pass silently (#165 review).
 */
function parseProblem(schema, types) {
  if (schema.size === 0 || types.size === 0) {
    return `parsed ${schema.size} table(s) from the migrations and ${types.size} from lib/database.types.ts`;
  }
  return null;
}

function main() {
  const schema = schemaFromMigrations();
  const types = schemaFromTypes();
  const problem = parseProblem(schema, types);
  if (problem) {
    console.error(`Refusing to report agreement: ${problem}.`);
    process.exitCode = 1;
    return;
  }
  const { missingInTypes, missingInMigrations } = diff(schema, types);
  if (missingInTypes.length === 0 && missingInMigrations.length === 0) {
    console.log('lib/database.types.ts matches the migrations.');
    return;
  }
  if (missingInTypes.length > 0) {
    console.error('In the migrations but not in lib/database.types.ts:');
    for (const item of missingInTypes) console.error('  ' + item);
  }
  if (missingInMigrations.length > 0) {
    console.error('In lib/database.types.ts but not in any migration:');
    for (const item of missingInMigrations) console.error('  ' + item);
  }
  console.error('\nAdd the column to the type, or to a migration, so the two cannot drift (#165).');
  process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { schemaFromMigrations, schemaFromTypes, diff, parseProblem };
