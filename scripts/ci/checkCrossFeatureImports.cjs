// Cross-feature import gate (#67).
//
// A feature may import another feature only through its barrel
// (@/features/<name>), never a deep path (@/features/<name>/... or a
// relative ../<name>/... escape). Same-feature imports and app/ ->
// feature imports are out of scope here (app routes legitimately reach
// screens/stores; lib/ is covered by checkLibBoundary). Specifier
// extraction reuses checkDsBoundary's structural parser; targets are
// resolved with segment-stack normalization so non-canonical spellings
// cannot evade. Runs in Jest via its spec.
const { readdirSync, readFileSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');
const { importSpecifiers } = require('./checkDsBoundary.cjs');

const root = join(__dirname, '..', '..');

function resolveTarget(filePath, specifier) {
  const spec = specifier.replace(/\\/g, '/');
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
    if (!file.path.startsWith('features/') || /\.(spec|stories)\.[jt]sx?$/.test(file.path)) continue;
    // A file directly under features/ owns no feature: every deep
    // feature import from it is cross-feature (fail closed on shape).
    const match = file.path.match(/^features\/([^/]+)\//);
    const own = match ? match[1] : null;
    for (const specifier of importSpecifiers(file.content)) {
      const target = resolveTarget(file.path, specifier);
      if (!target) continue;
      const targetMatch = target.match(/^features\/([^/]+)(\/.*)?$/);
      if (!targetMatch || targetMatch[1] === own) continue;
      const rest = targetMatch[2] ?? '';
      if (rest !== '' && rest !== '/index') {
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
  const files = walk(join(baseDir, 'features'), []).map((full) => ({
    path: relative(baseDir, full).split('\\').join('/'),
    content: readFileSync(full, 'utf8'),
  }));
  if (files.length === 0) throw new Error('checkCrossFeatureImports: collected no feature files');
  return files;
}

if (require.main === module) {
  const violations = findViolations(collectFiles());
  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`${v.path} deep cross-feature import (${v.specifier}); use the barrel (#67)`);
    }
    process.exit(1);
  }
  console.log('cross-feature imports: clean');
}

module.exports = { findViolations, collectFiles, resolveTarget };
