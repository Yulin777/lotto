// Lib boundary gate (#67).
//
// lib/ is the bottom layer: it must not import feature code, or every
// feature ends up depending on lib depending back on features. One exact
// exception remains while setStore's repository dependency is inverted:
// lib/entitlements.ts -> @/features/sets/setStore. The allowlist pins the
// exact file+specifier pair, so a second lib->features import (or the same
// file importing a different feature module) fails. Runs in Jest via its
// spec, like the other scripts/ci gates, so CI enforces it without a
// workflow edit.
const { readdirSync, readFileSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');

const root = join(__dirname, '..', '..');
const ALLOWED = new Set(['lib/entitlements.ts|@/features/sets/setStore']);
const SPECIFIER = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g;

function isSpecOrStory(path) {
  return /\.(spec|stories)\.tsx?$/.test(path);
}

function findViolations(files) {
  const violations = [];
  for (const file of files) {
    if (!file.path.startsWith('lib/') || isSpecOrStory(file.path)) continue;
    const withoutBlockComments = file.content.replace(/\/\*[\s\S]*?\*\//g, (m) =>
      m.replace(/[^\n]/g, ' '),
    );
    withoutBlockComments.split('\n').forEach((line, index) => {
      const code = line.replace(/(^|[^:])\/\/.*$/, '$1');
      for (const match of code.matchAll(SPECIFIER)) {
        const specifier = match[1];
        const isFeature =
          specifier.startsWith('@/features/') ||
          /(^|\/)features\//.test(specifier) && specifier.startsWith('.');
        if (isFeature && !ALLOWED.has(`${file.path}|${specifier}`)) {
          violations.push({ path: file.path, line: index + 1, specifier });
        }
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
    } else if (/\.tsx?$/.test(entry)) out.push(full);
  }
  return out;
}

function collectFiles(baseDir = root) {
  return walk(join(baseDir, 'lib'), []).map((full) => ({
    path: relative(baseDir, full).split('\\').join('/'),
    content: readFileSync(full, 'utf8'),
  }));
}

if (require.main === module) {
  const violations = findViolations(collectFiles());
  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`${v.path}:${v.line} lib imports feature code (${v.specifier}) (#67)`);
    }
    process.exit(1);
  }
  console.log('lib boundary: clean');
}

module.exports = { findViolations, collectFiles, ALLOWED };
