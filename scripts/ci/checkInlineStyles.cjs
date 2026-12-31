// Enforces the inline-style budget as a ratchet (#106).
//
// Ivan's rule: an inline `style={{ ... }}` object holds at most 4 properties,
// and only for values that really are dynamic. The rule that counts them lives
// in eslint-rules/inlineStyleBudget.js and runs through eslint.styles.config.js;
// this script turns its output into a per-file baseline so the rule can land
// without refactoring every file at once.
//
// `node scripts/ci/checkInlineStyles.cjs`          fail on a new or grown file
// `node scripts/ci/checkInlineStyles.cjs --warn`   report only (pre-commit hook)
// `node scripts/ci/checkInlineStyles.cjs --update` rewrite the baseline

const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { join, relative } = require('node:path');

const RULE = 'lotto/inline-style-budget';
const root = join(__dirname, '..', '..');
const baselinePath = join(__dirname, 'inlineStyleBaseline.json');

/** Violations per file from an ESLint JSON report. Pure. Throws on fatal
 * parse errors: a file ESLint cannot parse must fail the gate, not vanish
 * from the counts (#106 review, same class as #119's unattributed fails). */
function countByFile(report, baseDir = root) {
  const counts = {};
  for (const file of report) {
    const fatal = file.messages.filter((message) => message.fatal);
    if (fatal.length > 0) {
      throw new Error(`ESLint could not parse ${relative(baseDir, file.filePath)}: ${fatal[0].message}`);
    }
    const found = file.messages.filter((message) => message.ruleId === RULE).length;
    if (found === 0) continue;
    counts[relative(baseDir, file.filePath).split('\\').join('/')] = found;
  }
  return counts;
}

/** Compare the baseline to the current counts. Pure. */
function compareToBaseline(baseline, counts) {
  const regressions = [];
  const improvements = [];
  for (const [file, now] of Object.entries(counts)) {
    const was = baseline[file] ?? 0;
    if (now > was) regressions.push({ file, was, now });
    else if (now < was) improvements.push({ file, was, now });
  }
  for (const [file, was] of Object.entries(baseline)) {
    if (!(file in counts)) improvements.push({ file, was, now: 0 });
  }
  const byFile = (a, b) => a.file.localeCompare(b.file);
  return { regressions: regressions.sort(byFile), improvements: improvements.sort(byFile) };
}

function runEslint() {
  try {
    // Local bin only: npx would silently download an unpinned ESLint.
    return execFileSync(
      join(root, 'node_modules', '.bin', 'eslint'),
      ['--no-config-lookup', '--config', 'eslint.styles.config.js', '.', '-f', 'json'],
      { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
    );
  } catch (error) {
    // eslint exits 1 whenever it reports something; that is the normal path.
    if (typeof error.stdout === 'string' && error.stdout.trim().startsWith('[')) return error.stdout;
    throw error;
  }
}

function main() {
  const counts = countByFile(JSON.parse(runEslint()));
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  if (process.argv.includes('--update')) {
    const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(
      baselinePath,
      `${JSON.stringify({ note: 'Inline style objects over 4 properties, per file (#106). Shrink only: fix a file and lower its entry. Regenerate with node scripts/ci/checkInlineStyles.cjs --update.', rule: RULE, files: sorted }, null, 2)}\n`,
    );
    console.log(`Baseline updated: ${total} inline styles over budget in ${Object.keys(sorted).length} files.`);
    return;
  }

  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')).files;
  const { regressions, improvements } = compareToBaseline(baseline, counts);

  for (const { file, was, now } of improvements) {
    console.log(`smaller: ${file} ${was} -> ${now} inline styles over budget`);
  }
  if (improvements.length > 0) {
    console.log('Lower the baseline: node scripts/ci/checkInlineStyles.cjs --update');
  }

  if (regressions.length === 0 && improvements.length === 0) {
    console.log(`Inline-style budget within the baseline: ${total} over-budget styles in ${Object.keys(counts).length} files.`);
    return;
  }

  for (const { file, was, now } of regressions) {
    console.error(`over the inline-style budget: ${file} (${was} -> ${now})`);
  }
  if (process.argv.includes('--warn')) {
    console.log('Not failing: the pre-commit hook only warns. CI fails on this.');
    return;
  }
  if (regressions.length > 0) {
    console.error('Move the static properties into a co-located StyleSheet (max 4 inline properties).');
  }
  process.exit(1);
}

if (require.main === module) main();

module.exports = { RULE, countByFile, compareToBaseline };
