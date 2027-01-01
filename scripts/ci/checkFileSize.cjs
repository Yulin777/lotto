// Enforces the 300-line limit on app TS/TSX files as a ratchet (#105).
//
// Ivan's rule: a hard limit of 300 lines per app TS/TSX file. The files that
// were already over it are listed in scripts/ci/fileSizeBaseline.json with the
// issue that refactors each one, so the rule can land without a big-bang
// refactor: a new file over the limit fails, and a listed file may not grow.
//
// `node scripts/ci/checkFileSize.cjs`          fail on a new or grown file
// `node scripts/ci/checkFileSize.cjs --warn`   report only (pre-commit hook)
// `node scripts/ci/checkFileSize.cjs --update` rewrite the baseline
//
// The gate fails closed (#105 follow-up): a baseline whose `limit` differs
// from LIMIT, an entry without a real issue link, a stale entry, or a file
// that shrank without its entry being lowered all fail, not just print.
// Print-only leaks let the baseline drift until it stops meaning anything.
// Checked scope is app/features/lib/components TS/TSX; constants/, scripts/,
// supabase/, e2e/ and .js/.jsx are deliberately exempt (documented, #105).

const { readFileSync, readdirSync, statSync, writeFileSync } = require('node:fs');
const { join, relative } = require('node:path');

const LIMIT = 300;
// .rnstorybook included (DS-4): dev-only config is still hand-written code.
const CHECKED_DIRS = ['app', 'features', 'lib', 'components', 'design-system', '.rnstorybook'];
const root = join(__dirname, '..', '..');
const baselinePath = join(__dirname, 'fileSizeBaseline.json');

/** App source files the limit applies to: no specs, tests or generated files. */
function isCheckedFile(relPath) {
  if (!/\.(ts|tsx)$/.test(relPath)) return false;
  if (/\.(spec|test)\.[jt]sx?$/.test(relPath)) return false;
  if (/^lib\/fixtures\//.test(relPath)) return false; // generated fixtures
  // Generated from supabase/migrations by `npm run gen:dbtypes` (#50 added three columns and
  // three tables to it). It is machine-written and cannot be split, so a line limit on it
  // would only ever be a baseline entry nobody can close.
  if (relPath === 'lib/database.types.ts') return false;
  return CHECKED_DIRS.some((dir) => relPath.startsWith(`${dir}/`));
}

function walk(dir, out = []) {
  // No try/catch: a missing or unreadable checked directory used to return no
  // files, so a rename (features -> feature) passed the gate with nothing
  // checked. A gate that cannot see the tree is red (#105 review).
  const entries = readdirSync(dir);
  for (const name of entries) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

/** Every checked file with its line count, as {relPath: lines}. Pure-ish. */
function currentSizes(baseDir = root) {
  const sizes = {};
  for (const dir of CHECKED_DIRS) {
    for (const full of walk(join(baseDir, dir))) {
      const rel = relative(baseDir, full).split('\\').join('/');
      if (!isCheckedFile(rel)) continue;
      const text = readFileSync(full, 'utf8');
      sizes[rel] = text.length === 0 ? 0 : text.replace(/\n$/, '').split('\n').length;
    }
  }
  return sizes;
}

/** Compare sizes to the baseline. Pure. */
function findViolations(baselineFiles, sizes, limit = LIMIT) {
  const newFiles = [];
  const grown = [];
  const shrank = [];
  for (const [relPath, lines] of Object.entries(sizes)) {
    const recorded = baselineFiles[relPath];
    if (recorded === undefined) {
      if (lines > limit) newFiles.push({ path: relPath, lines });
    } else if (lines > recorded.lines) {
      grown.push({ path: relPath, was: recorded.lines, now: lines });
    } else if (lines < recorded.lines) {
      shrank.push({ path: relPath, was: recorded.lines, now: lines, issue: recorded.issue });
    }
  }
  // A baseline entry with no file on disk is stale: report it, or a file later
  // recreated at that path silently inherits its over-limit allowance.
  const stale = Object.keys(baselineFiles)
    .filter((relPath) => sizes[relPath] === undefined)
    .map((relPath) => ({ path: relPath, was: baselineFiles[relPath].lines, issue: baselineFiles[relPath].issue }));

  const byPath = (a, b) => a.path.localeCompare(b.path);
  return {
    newFiles: newFiles.sort(byPath),
    grown: grown.sort(byPath),
    shrank: shrank.sort(byPath),
    stale: stale.sort(byPath),
  };
}

/**
 * Baseline integrity problems. Pure. The limit in code is authoritative:
 * raising `limit` in the JSON must not weaken the gate, and every entry
 * needs a real issue link (a TODO placeholder is not one).
 */
function findBaselineProblems(baseline) {
  const problems = [];
  if (baseline.limit !== LIMIT) {
    problems.push(`baseline limit is ${baseline.limit}, code LIMIT is ${LIMIT}; the JSON cannot change the limit`);
  }
  for (const [relPath, entry] of Object.entries(baseline.files ?? {})) {
    if (!/^#\d+$/.test(entry.issue ?? '')) {
      problems.push(`${relPath} has no issue link (got ${JSON.stringify(entry.issue)}); link the refactor issue`);
    }
  }
  return problems;
}

function main() {
  const sizes = currentSizes();

  if (process.argv.includes('--update')) {
    const previous = JSON.parse(readFileSync(baselinePath, 'utf8')).files;
    const files = {};
    for (const [relPath, lines] of Object.entries(sizes).sort(([a], [b]) => a.localeCompare(b))) {
      if (lines <= LIMIT) continue;
      files[relPath] = { lines, issue: previous[relPath]?.issue ?? 'TODO: link the refactor issue' };
    }
    writeFileSync(
      baselinePath,
      `${JSON.stringify({ note: `App TS/TSX files over ${LIMIT} lines, with the issue that refactors each one (#105). Remove an entry when the file drops under the limit. Regenerate with node scripts/ci/checkFileSize.cjs --update.`, limit: LIMIT, files }, null, 2)}\n`,
    );
    console.log(`Baseline updated: ${Object.keys(files).length} files over ${LIMIT} lines.`);
    return;
  }

  const warnOnly = process.argv.includes('--warn');
  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  const problems = findBaselineProblems(baseline);
  const { newFiles, grown, shrank, stale } = findViolations(baseline.files, sizes, LIMIT);

  for (const problem of problems) console.error(`baseline: ${problem}`);
  for (const { path, was, issue } of stale) {
    console.error(`gone: ${path} is in the baseline (${was} lines) but no longer exists; drop its entry (${issue})`);
  }
  for (const { path, was, now, issue } of shrank) {
    console.error(`smaller: ${path} ${was} -> ${now} lines; lower${now <= LIMIT ? ' or drop' : ''} its baseline entry (${issue})`);
  }
  for (const { path, lines } of newFiles) {
    console.error(`over ${LIMIT} lines and not allowlisted: ${path} (${lines})`);
  }
  for (const { path, was, now } of grown) {
    console.error(`grew past its allowlisted size: ${path} (${was} -> ${now})`);
  }

  const failures = problems.length + stale.length + shrank.length + newFiles.length + grown.length;
  if (failures === 0) {
    console.log(`File sizes within the ratchet: ${Object.keys(baseline.files).length} allowlisted files.`);
    return;
  }
  if (warnOnly) {
    console.log('Not failing: the pre-commit hook only warns. CI fails on this.');
    return;
  }
  console.error(`Split the file (limit ${LIMIT} lines), or run --update and link each entry to its refactor issue.`);
  process.exit(1);
}

if (require.main === module) main();

module.exports = { LIMIT, isCheckedFile, findViolations, findBaselineProblems, currentSizes };
