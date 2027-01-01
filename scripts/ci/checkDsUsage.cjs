// DS-usage ratchet for migrated screens (DS-9, #217).
//
// The migrated list is honest and short: only screens whose whole
// content composes DS primitives are on it — the DS-5 proof
// (app/modal/upgrade.tsx) and delete-confirm (DS-7 shell, DS-9
// content). Screens that merely consume a DS primitive or the
// ThemeProvider (guruFilterCards' sliders, app/_layout.tsx) are
// NOT migrated and stay off the list until their content moves;
// adding a file here is the deliberate act that locks it in.
//
// A migrated file must:
//  1. import Text from the DS barrel ('@/design-system') — the
//     migration cannot quietly un-happen;
//  2. not import the raw RN Text (named, aliased, namespace
//     `RN.Text`, or require-destructured) from 'react-native';
//  3. hold no entry in scripts/ci/inlineStyleBaseline.json —
//     migrated files are at zero over-budget inline styles, and
//     the inline-style gate (lint:styles, in CI) then fails on
//     the first new over-budget style instead of a baseline
//     absorbing it. Re-adding a baseline entry to buy slack
//     fails here.
//
// Matching runs on the blanked structural view from
// checkDsStories, so a raw-Text import written inside a comment
// or string registers nothing, and one hidden behind a comment
// between keyword and specifier still counts.
//
// Enforced in CI through checkDsUsage.spec.ts (real-tree assertion
// runs under Jest, like checkDsBoundary), since ci.yml has no step
// for it and the PAT cannot edit workflows; `npm run lint:ds-usage`
// runs it directly. Its spec ships positive-control fixtures
// proving every rule can fail.
//
// `node scripts/ci/checkDsUsage.cjs`  fail on any violation.

const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { stripComments, structuralSource } = require('./checkDsStories.cjs');

const root = join(__dirname, '..', '..');

const MIGRATED_FILES = [
  'app/modal/upgrade.tsx',
  'features/sets/components/deleteConfirmSheet.tsx',
];

/** Import clauses per module specifier, read on the structural view
 * (comments/literal contents blanked, offsets preserved) with the
 * specifier read back from the comment-stripped original. */
function importsOf(content) {
  const structural = structuralSource(content);
  const stripped = stripComments(content);
  const imports = [];
  const re = /\b(?:import|export)\s+(?:type\s+)?([^;]*?)\s+from\s*(?:(['"])([^'"]*)\2|`([^`]*)`)/g;
  let m;
  while ((m = re.exec(structural)) !== null) {
    const blanked = m[3] ?? m[4];
    const specStart = m.index + m[0].length - blanked.length - 1;
    imports.push({
      clause: m[1],
      spec: stripped.slice(specStart, specStart + blanked.length),
    });
  }
  return imports;
}

/** Named bindings of an import clause: [{ imported, local }]. */
function namedBindings(clause) {
  const brace = /\{([\s\S]*)\}/.exec(clause);
  if (!brace) return [];
  return brace[1]
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [imported, local] = part.replace(/^type\s+/, '').split(/\s+as\s+/);
      return { imported: imported.trim(), local: (local ?? imported).trim() };
    });
}

/** Pure: files = [{path, content}], baselineFiles = inline-style
 * baseline `files` object. Only MIGRATED_FILES are judged; a
 * migrated file missing from `files` is a violation, so deleting
 * or renaming a migrated screen cannot silently shrink the list. */
function findViolations(files, baselineFiles) {
  const violations = [];
  const byPath = new Map(files.map((f) => [f.path, f.content]));
  for (const path of MIGRATED_FILES) {
    const content = byPath.get(path);
    if (content === undefined) {
      violations.push({ path, rule: 'migrated-file-missing' });
      continue;
    }
    const imports = importsOf(content);
    const dsText = imports.some(
      ({ clause, spec }) =>
        spec === '@/design-system' &&
        namedBindings(clause).some(({ imported }) => imported === 'Text'),
    );
    if (!dsText) violations.push({ path, rule: 'migrated-missing-ds-text' });

    const structural = structuralSource(content);
    const stripped = stripComments(content);
    for (const { clause, spec } of imports) {
      if (spec !== 'react-native') continue;
      if (namedBindings(clause).some(({ imported }) => imported === 'Text')) {
        violations.push({ path, rule: 'migrated-raw-rn-text' });
      }
      const ns = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(clause);
      if (ns && new RegExp(`\\b${ns[1]}\\.Text\\b`).test(structural)) {
        violations.push({ path, rule: 'migrated-raw-rn-text' });
      }
    }
    // const RN = require('react-native'); <RN.Text> — namespace form.
    const nsReqRe =
      /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*require\s*\(\s*(?:(['"])([^'"]*)\2|`([^`]*)`)\s*\)/g;
    let nm;
    while ((nm = nsReqRe.exec(structural)) !== null) {
      const blanked = nm[3] ?? nm[4];
      const specStart = nm.index + nm[0].length - blanked.length - 2;
      const spec = stripped.slice(specStart, specStart + blanked.length);
      if (spec === 'react-native' && new RegExp(`\\b${nm[1]}\\.Text\\b`).test(structural)) {
        violations.push({ path, rule: 'migrated-raw-rn-text' });
      }
    }
    // const { Text } = require('react-native') — the specifier is
    // blanked in the structural view, so match the shape there and
    // read the specifier back at the same offsets.
    const reqRe =
      /\b(?:const|let|var)\s*\{([^}]*)\}\s*=\s*require\s*\(\s*(?:(['"])([^'"]*)\2|`([^`]*)`)\s*\)/g;
    let m;
    while ((m = reqRe.exec(structural)) !== null) {
      const blanked = m[3] ?? m[4];
      const specStart = m.index + m[0].length - blanked.length - 2;
      const spec = stripped.slice(specStart, specStart + blanked.length);
      const names = m[1].split(',').map((part) => part.split(':')[0].trim());
      if (spec === 'react-native' && names.includes('Text')) {
        violations.push({ path, rule: 'migrated-raw-rn-text' });
      }
    }

    if (baselineFiles && path in baselineFiles) {
      violations.push({ path, rule: 'migrated-inline-baseline-entry' });
    }
  }
  return violations;
}

function collectFiles(baseDir = root) {
  return MIGRATED_FILES.map((path) => ({
    path,
    content: readFileSync(join(baseDir, path), 'utf8'),
  }));
}

function loadBaseline(baseDir = root) {
  return JSON.parse(readFileSync(join(baseDir, 'scripts/ci/inlineStyleBaseline.json'), 'utf8'))
    .files;
}

if (require.main === module) {
  const violations = findViolations(collectFiles(), loadBaseline());
  if (violations.length > 0) {
    for (const v of violations) console.error(`${v.path}: ${v.rule}`);
    console.error(`checkDsUsage: ${violations.length} violation(s)`);
    process.exit(1);
  }
  console.log(`checkDsUsage: clean (${MIGRATED_FILES.length} migrated files)`);
}

module.exports = { MIGRATED_FILES, findViolations, collectFiles, loadBaseline };
