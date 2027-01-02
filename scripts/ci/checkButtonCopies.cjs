// The primary button comes from the design system, and this is the gate that
// says so (#322, finding 6).
//
// Two screens had grown the same hand-rolled button: a `ThemedPressable` with
// `backgroundColor: colors.primary`, a hard-coded radius and padding, and a
// 15/600 label. The inline-style budget did not notice, because four
// properties is inside it, and a copied button is the exact thing the design
// system exists to prevent. #322 fixed the two copies and asked for a gate so
// the next one fails.
//
// What this counts: a pressable with an inline fill taken from the theme's
// `primary`. That is the copy. A `View` that happens to be filled primary is
// the inline-style budget's business, and a fill the gate cannot resolve
// (`styles.primaryButton`) is what a real StyleSheet looks like, so neither is
// reported.
//
// Ratchet, like the inline-style budget (#106): the copies that predate the
// gate are listed in buttonCopyBaseline.json, the gate fails on a new one, and
// an entry shrinks when its screen moves to the DS Button. An entry that no
// longer matches fails too, so the list cannot quietly become a permission
// slip. Regenerate it with `node scripts/ci/checkButtonCopies.cjs --update`.
//
// Every entry carries the ticket that converts it, the way the file-size
// baseline does (#105): an entry without a real issue link fails, because a
// count with no owner is how ten entries sit there forever. --update keeps the
// links it finds and marks a new entry with a TODO that fails until it is
// linked.
//
// `npm run lint:buttons` runs it directly; CI runs it through
// checkButtonCopies.spec.ts, the way checkDsUsage is enforced, because the
// workflow has no step of its own for either.

const { readFileSync, writeFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');
const { stripComments } = require('./checkDsStories.cjs');

const RULE = 'no-inline-primary-fill';
const root = join(__dirname, '..', '..');
const baselinePath = join(__dirname, 'buttonCopyBaseline.json');

/** Components that render a pressable: a fill on one of these is a button. */
const PRESSABLES = new Set([
  'ThemedPressable',
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
]);

/** The app's source roots. The design system is where a fill is allowed. */
const ROOTS = ['app', 'components', 'features', 'lib'];

/** `colors.primary`, `theme.colors.primary`, `c.primary` — but not primarySubtle. */
const PRIMARY_FILL = /backgroundColor\s*:\s*[A-Za-z_$][\w$]*(?:\.[\w$]+)*\.primary(?![A-Za-z])/;

/**
 * The index just past the `>` that closes an opening tag that starts at `from`.
 * Brackets are counted so a `>` inside `onPress={() => …}` does not end the tag
 * early, and quoted runs are skipped so a `>` inside a label cannot either.
 * (Comments are already blanked; literal contents are not, because blanking
 * them treats a self-closing `/>` as the start of a regex literal.) Returns -1
 * when the tag never closes.
 */
function tagEnd(src, from) {
  let depth = 0;
  for (let i = from; i < src.length; i += 1) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const close = src.indexOf(ch, i + 1);
      if (close === -1) return -1;
      i = close;
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') depth += 1;
    else if (ch === '}' || ch === ')' || ch === ']') depth -= 1;
    else if (ch === '>' && depth === 0) return i + 1;
  }
  return -1;
}

/** Line number of an offset, 1-based. */
function lineAt(src, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < src.length; i += 1) if (src[i] === '\n') line += 1;
  return line;
}

/**
 * Every pressable in one file that sets its own primary fill.
 * Pure: takes the file's text, returns `{ path, line, tag }` per copy.
 */
function findCopies(path, content) {
  // Comments blanked: a fill described in a comment is not a fill.
  const src = stripComments(content);
  const found = [];
  for (let i = 0; i < src.length; i += 1) {
    if (src[i] !== '<') continue;
    const name = /^([A-Z][A-Za-z0-9_]*)/.exec(src.slice(i + 1, i + 60));
    if (!name || !PRESSABLES.has(name[1])) continue;
    const end = tagEnd(src, i + 1 + name[1].length);
    if (end === -1) continue;
    if (PRIMARY_FILL.test(src.slice(i, end))) {
      found.push({ path, line: lineAt(src, i), tag: name[1] });
    }
    i = end - 1;
  }
  return found;
}

/** Source files under the app roots, specs and stories excluded. */
function collectFiles(baseDir = root) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      if (entry === 'node_modules' || entry.startsWith('.')) continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(ts|tsx)$/.test(entry)) continue;
      if (/\.(spec|test|stories)\.(ts|tsx)$/.test(entry)) continue;
      files.push(relative(baseDir, full).split('\\').join('/'));
    }
  };
  for (const dir of ROOTS) {
    const full = join(baseDir, dir);
    try {
      if (statSync(full).isDirectory()) walk(full);
    } catch {
      // A root the tree does not have is not an error: fixtures carry only some.
    }
  }
  return files.sort();
}

/** Copies per file, as the baseline stores them. */
function countByFile(copies) {
  const counts = {};
  for (const { path } of copies) counts[path] = (counts[path] ?? 0) + 1;
  return counts;
}

/** The counts a baseline records, keyed by file. Pure. */
function baselineCounts(baseline) {
  return Object.fromEntries(Object.entries(baseline).map(([file, entry]) => [file, entry.count]));
}

/** Baseline entries with no conversion ticket: `#341`, not a TODO. Pure. */
function entriesWithoutIssue(baseline) {
  return Object.entries(baseline)
    .filter(([, entry]) => !/^#\d+$/.test(entry.issue ?? ''))
    .map(([file]) => file)
    .sort();
}

/** Compare the baseline counts to the current counts. Pure. */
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

/** Every copy in the tree, plus the per-file counts the baseline compares. */
function scanTree(baseDir = root) {
  const copies = collectFiles(baseDir).flatMap((path) =>
    findCopies(path, readFileSync(join(baseDir, path), 'utf8')),
  );
  return { copies, counts: countByFile(copies) };
}

function main() {
  const { copies, counts } = scanTree();
  const total = copies.length;

  if (process.argv.includes('--update')) {
    let previous = {};
    try {
      previous = JSON.parse(readFileSync(baselinePath, 'utf8')).files;
    } catch {
      // First run: there is nothing to carry forward.
    }
    const files = {};
    for (const [file, count] of Object.entries(counts).sort(([a], [b]) => a.localeCompare(b))) {
      files[file] = { count, issue: previous[file]?.issue ?? 'TODO: link the conversion issue' };
    }
    writeFileSync(
      baselinePath,
      `${JSON.stringify({ note: 'Pressables with a hand-rolled primary fill, per file, with the ticket that converts each (#322, finding 6). Shrink only: migrate a screen to the DS Button and lower its entry. Regenerate with node scripts/ci/checkButtonCopies.cjs --update.', rule: RULE, files }, null, 2)}\n`,
    );
    console.log(`Baseline updated: ${total} hand-rolled primary buttons in ${Object.keys(files).length} files.`);
    return;
  }

  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')).files;
  const unlinked = entriesWithoutIssue(baseline);
  if (unlinked.length > 0) {
    console.error('These baseline entries have no conversion ticket:');
    for (const file of unlinked) console.error(`  ${file} (${JSON.stringify(baseline[file].issue ?? null)})`);
    console.error('Link each one to the issue that converts it, so the entry has an owner.');
    process.exit(1);
  }
  const { regressions, improvements } = compareToBaseline(baselineCounts(baseline), counts);

  for (const { file, was, now } of improvements) {
    console.log(`smaller: ${file} ${was} -> ${now} hand-rolled primary buttons`);
  }
  if (improvements.length > 0) {
    console.log('Lower the baseline: node scripts/ci/checkButtonCopies.cjs --update');
  }

  if (regressions.length === 0 && improvements.length === 0) {
    console.log(`Primary buttons within the baseline: ${total} hand-rolled fills in ${Object.keys(counts).length} files.`);
    return;
  }

  for (const { file, was, now } of regressions) {
    console.error(`hand-rolled primary button: ${file} (${was} -> ${now})`);
    for (const copy of copies.filter((c) => c.path === file)) {
      console.error(`  ${file}:${copy.line} <${copy.tag}> sets its own primary fill`);
    }
  }
  if (process.argv.includes('--warn')) {
    console.log('Not failing: the pre-commit hook only warns. CI fails on this.');
    return;
  }
  if (regressions.length > 0) {
    console.error('Use Button from the design system: it owns the fill, radius, padding and label tone.');
  }
  process.exit(1);
}

if (require.main === module) main();

module.exports = {
  RULE,
  PRESSABLES,
  findCopies,
  collectFiles,
  countByFile,
  baselineCounts,
  entriesWithoutIssue,
  compareToBaseline,
  scanTree,
};
