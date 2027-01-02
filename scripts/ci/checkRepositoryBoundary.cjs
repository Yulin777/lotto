// Repository boundary gate (#57).
//
// Done-when for the typed data layer: no direct Supabase table/RPC query
// outside a *Repository.ts module, so hooks, screens and services cannot
// grow a new ad-hoc query that bypasses the repository specs. Auth calls
// (supabase.auth.*) are not data-layer queries and are not matched: only
// `.from(` (table access, Array.from excepted) and `.rpc(` are flagged.
//
// This is a deliberately small structural check, in the shape of the other
// scripts/ci gates: it runs in Jest via its spec (fixtures that must fail,
// plus the real tree must pass), so CI enforces it without a workflow edit.
const { readdirSync, readFileSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');

const root = join(__dirname, '..', '..');
const SCAN_DIRS = ['app', 'features', 'lib', 'components', 'design-system'];
const QUERY = /(?<!Array)\.from\s*\(|\.rpc\s*\(/;

function isRepository(path) {
  return /(^|\/)[^/]*Repository\.ts$/.test(path);
}

function isSpecOrStory(path) {
  return /\.(spec|stories)\.tsx?$/.test(path);
}

function findViolations(files) {
  const violations = [];
  for (const file of files) {
    if (isRepository(file.path) || isSpecOrStory(file.path)) continue;
    // Mentions in comments do not count. Block comments are blanked first
    // (newlines kept, so line numbers hold); a `//` only starts a line
    // comment when it is not the `://` of a URL on the same line, or a
    // query after a URL string would be stripped with the comment.
    const withoutBlockComments = file.content.replace(/\/\*[\s\S]*?\*\//g, (m) =>
      m.replace(/[^\n]/g, ' '),
    );
    const lines = withoutBlockComments.split('\n');
    lines.forEach((line, index) => {
      const code = line.replace(/(^|[^:])\/\/.*$/, '$1');
      if (QUERY.test(code)) {
        violations.push({ path: file.path, line: index + 1, rule: 'query-outside-repository' });
      }
    });
  }
  return violations;
}

function walk(dir, out) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry !== 'node_modules') walk(full, out);
    } else if (/\.tsx?$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function collectFiles(baseDir = root) {
  const files = [];
  for (const dir of SCAN_DIRS) {
    for (const full of walk(join(baseDir, dir), [])) {
      files.push({
        path: relative(baseDir, full).split('\\').join('/'),
        content: readFileSync(full, 'utf8'),
      });
    }
  }
  return files;
}

if (require.main === module) {
  const violations = findViolations(collectFiles());
  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`${v.path}:${v.line} direct Supabase query outside a *Repository.ts (#57)`);
    }
    process.exit(1);
  }
  console.log('Repository boundary clean: all table/RPC queries live in *Repository.ts.');
}

module.exports = { findViolations, collectFiles };
