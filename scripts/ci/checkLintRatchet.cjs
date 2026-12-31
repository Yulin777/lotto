// Fails when the full ESLint config reports more problems than
// scripts/ci/lintBaseline.json records, per file and rule.
//
// The full eslint-config-expo ruleset reports pre-existing debt that predates
// the RTL-only gate, so CI pins today's count and lets it only go down (#86).
// New problems fail the build even when another file improved, because the
// comparison is per file and rule, not a single total.
//
// `node scripts/ci/checkLintRatchet.cjs --update` rewrites the baseline from the
// current report. Lower it whenever the check prints improvements.
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { join, relative } = require('node:path');

const root = join(__dirname, '..', '..');
const baselinePath = join(__dirname, 'lintBaseline.json');

/**
 * The rule bucket for one message.
 *
 * A message with no rule id is either ESLint telling us a directive had no effect
 * under `noInlineConfig`, or a genuine failure it could not attribute (a parse
 * error, a rule that crashed). The first is debt this file can hold; the second
 * must never be baselined, which is why they get different buckets instead of
 * sharing `fatal` (#119 review).
 */
function ruleKey(message) {
  if (message.ruleId) return message.ruleId;
  const text = String(message.message ?? '');
  return /has no effect because you have 'noInlineConfig'/.test(text) ? 'inline-directive' : 'fatal';
}

/** Count problems as "relative/path rule" -> count. Pure, exported for tests. */
function countProblems(report, baseDir = root) {
  const counts = {};
  for (const file of report) {
    const rel = relative(baseDir, file.filePath).split('\\').join('/');
    for (const message of file.messages) {
      const key = `${rel} ${ruleKey(message)}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return counts;
}

/** Problems ESLint could not attribute to a rule: never tolerable, baseline or not. */
function unattributed(counts) {
  return Object.entries(counts)
    .filter(([key]) => key.endsWith(' fatal'))
    .map(([key, now]) => ({ key, now }));
}

/** Compare a baseline to the current counts. Pure, exported for tests. */
function compareToBaseline(baseline, current) {
  const regressions = [];
  const improvements = [];
  for (const [key, now] of Object.entries(current)) {
    const was = baseline[key] ?? 0;
    if (now > was) regressions.push({ key, was, now });
    else if (now < was) improvements.push({ key, was, now });
  }
  for (const [key, was] of Object.entries(baseline)) {
    if (!(key in current)) improvements.push({ key, was, now: 0 });
  }
  const byKey = (a, b) => a.key.localeCompare(b.key);
  return { regressions: regressions.sort(byKey), improvements: improvements.sort(byKey) };
}

function runEslint() {
  try {
    return execFileSync('npx', ['eslint', '.', '-f', 'json'], { cwd: root, encoding: 'utf8' });
  } catch (error) {
    // eslint exits 1 whenever it finds problems; that is the normal path here.
    if (typeof error.stdout === 'string' && error.stdout.trim().startsWith('[')) return error.stdout;
    throw error;
  }
}

function main() {
  const report = JSON.parse(runEslint());
  const current = countProblems(report);
  const total = Object.values(current).reduce((sum, n) => sum + n, 0);

  if (process.argv.includes('--update')) {
    writeFileSync(baselinePath, `${JSON.stringify({ note: 'Full ESLint config ratchet (#86). Regenerate with node scripts/ci/checkLintRatchet.cjs --update.', counts: current }, null, 2)}\n`);
    console.log(`Baseline updated: ${total} problems in ${Object.keys(current).length} file/rule pairs.`);
    return;
  }

  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')).counts;
  const { regressions, improvements } = compareToBaseline(baseline, current);

  const fatals = unattributed(current);
  if (fatals.length > 0) {
    console.error('ESLint could not attribute these problems to a rule (parse error or a crashed rule):');
    for (const { key, now } of fatals) console.error(`  ${key}: ${now}`);
    console.error('Fix the file or the config; these are not debt the baseline may hold.');
    process.exit(1);
  }

  for (const { key, was, now } of improvements) {
    console.log(`fixed: ${key} ${was} -> ${now}`);
  }
  if (improvements.length > 0) {
    console.log('Lower the baseline: node scripts/ci/checkLintRatchet.cjs --update');
  }

  if (regressions.length > 0) {
    console.error('The full ESLint config reports more problems than the baseline allows:');
    for (const { key, was, now } of regressions) console.error(`  ${key}: ${was} -> ${now}`);
    console.error('Fix them, or run node scripts/ci/checkLintRatchet.cjs --update only when the baseline is meant to grow.');
    process.exit(1);
  }

  console.log(`Full ESLint config within the baseline: ${total} problems.`);
}

if (require.main === module) main();

module.exports = { countProblems, compareToBaseline, ruleKey, unattributed };
