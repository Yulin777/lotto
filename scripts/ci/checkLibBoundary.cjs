// Lib boundary gate (#67).
//
// lib/ is the bottom layer: it must not import feature code, or every
// feature ends up depending on lib depending back on features. One exact
// exception remains while setStore's repository dependency is inverted:
// lib/entitlements.ts -> @/features/sets/setStore. The allowlist pins the
// exact file+resolved-target pair, so a second lib->features import (or
// the same file importing a different feature module, in any spelling)
// fails. Specifier extraction reuses checkDsBoundary's structural parser
// (side-effect, template-literal, multiline and export-from forms count;
// mentions in strings/comments do not). Runs in Jest via its spec, like
// the other scripts/ci gates, so CI enforces it without a workflow edit.
const { readdirSync, readFileSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');
const { importSpecifiers } = require('./checkDsBoundary.cjs');
const { effectiveSpecifier } = require('./specifierIdentity.cjs');

const root = join(__dirname, '..', '..');
// Resolved repo-relative target, extension stripped.
const ALLOWED = new Set(['lib/entitlements.ts|features/sets/setStore']);

function isSpecOrStory(path) {
  return /\.(spec|stories)\.[jt]sx?$/.test(path);
}

/** Resolve a specifier to a repo-relative path, or null for bare packages. */
function resolveTarget(filePath, specifier) {
  const spec = effectiveSpecifier(specifier);
  let segments;
  if (spec.startsWith('@/')) segments = [];
  else if (spec.startsWith('./') || spec.startsWith('../'))
    segments = filePath.split('/').slice(0, -1);
  else return null;
  for (const segment of spec.replace(/^@\//, '').split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') segments.pop();
    else segments.push(segment);
  }
  return segments.join('/').replace(/\.[jt]sx?$/, '');
}

function findViolations(files) {
  const violations = [];
  for (const file of files) {
    if (!file.path.startsWith('lib/') || isSpecOrStory(file.path)) continue;
    for (const specifier of importSpecifiers(file.content)) {
      const target = resolveTarget(file.path, specifier);
      if (target && target.startsWith('features/') &&
          !ALLOWED.has(`${file.path}|${target}`)) {
        violations.push({ path: file.path, specifier, target });
      }
    }
  }
  return violations;
}

function walk(dir, out) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry !== 'node_modules') walk(full, out);
    } else if (/\.[jt]sx?$/.test(entry) || /\.(mjs|cjs)$/.test(entry)) out.push(full);
  }
  return out;
}

function collectFiles(baseDir = root) {
  const files = walk(join(baseDir, 'lib'), []).map((full) => ({
    path: relative(baseDir, full).split('\\').join('/'),
    content: readFileSync(full, 'utf8'),
  }));
  // Fail closed: an empty scan is a broken gate, not a clean tree.
  if (files.length === 0) throw new Error('checkLibBoundary: collected no lib files');
  return files;
}

if (require.main === module) {
  const violations = findViolations(collectFiles());
  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`${v.path} lib imports feature code (${v.specifier}) (#67)`);
    }
    process.exit(1);
  }
  console.log('lib boundary: clean');
}

module.exports = { findViolations, collectFiles, resolveTarget, ALLOWED };
