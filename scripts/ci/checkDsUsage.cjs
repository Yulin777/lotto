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
//  1. value-import Text from the DS barrel ('@/design-system') —
//     a type-only import (`import type`, inline `type` binding)
//     or a re-export renders nothing and does not count, so the
//     migration cannot quietly un-happen;
//  2. not import the raw RN Text from 'react-native' in any
//     spelling: named, aliased, re-exported, namespace member
//     (`RN.Text`), namespace/require-destructured, literal
//     dynamic `import('react-native')`, or a `node_modules/`
//     path specifier naming the package;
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
  const re = /\b(import|export)\s+(type\s+)?([^;]*?)\s+from\s*(?:(['"])([^'"]*)\4|`([^`]*)`)/g;
  let m;
  while ((m = re.exec(structural)) !== null) {
    const blanked = m[5] ?? m[6];
    const specStart = m.index + m[0].length - blanked.length - 1;
    imports.push({
      kind: m[1],
      typeOnly: m[2] !== undefined,
      clause: m[3],
      spec: stripped.slice(specStart, specStart + blanked.length),
    });
  }
  return imports;
}

/** Named bindings of an import clause: [{ imported, local, isType }]. */
function namedBindings(clause) {
  const brace = /\{([\s\S]*)\}/.exec(clause);
  if (!brace) return [];
  return brace[1]
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      // Inline `type` binding (`{ type Text }`); `{ type as Text }`
      // imports an export literally named `type`, not a type binding.
      const isType = /^type\s+(?!as\b)/.test(part);
      const [imported, local] = part.replace(/^type\s+(?!as\b)/, '').split(/\s+as\s+/);
      return { imported: imported.trim(), local: (local ?? imported).trim(), isType };
    });
}

/** A `node_modules/<pkg>` segment anywhere in a specifier (relative
 * `../../node_modules/react-native`, alias `@/node_modules/...`)
 * still imports <pkg>; return the package specifier it names. */
function effectiveSpecifier(spec) {
  const normalized = spec.replace(/\\/g, '/');
  const segments = normalized.split('/');
  const idx = segments.lastIndexOf('node_modules');
  return idx >= 0 && segments[idx + 1] ? segments.slice(idx + 1).join('/') : normalized;
}

function isReactNative(spec) {
  const effective = effectiveSpecifier(spec);
  return effective === 'react-native' || effective.startsWith('react-native/');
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
    // Rule 1 needs a value import: `import type { Text }`, an inline
    // `type Text` binding and `export { Text } from ...` all render
    // nothing, so none of them prove the screen uses DS Text.
    const dsText = imports.some(
      ({ kind, typeOnly, clause, spec }) =>
        kind === 'import' &&
        !typeOnly &&
        spec === '@/design-system' &&
        namedBindings(clause).some(({ imported, isType }) => imported === 'Text' && !isType),
    );
    if (!dsText) violations.push({ path, rule: 'migrated-missing-ds-text' });

    const structural = structuralSource(content);
    const stripped = stripComments(content);
    // One raw-Text violation per file however many spellings it uses.
    let rawFlagged = false;
    const flagRaw = () => {
      if (!rawFlagged) violations.push({ path, rule: 'migrated-raw-rn-text' });
      rawFlagged = true;
    };
    // RN namespace bindings (import * as RN / const RN = require(...)),
    // so member use AND destructuring off the namespace both count.
    const namespaceNames = new Set();
    for (const { clause, spec } of imports) {
      if (!isReactNative(spec)) continue;
      // Conservative on this side (unlike rule 1): even a type-only
      // or re-exported raw Text is flagged — a migrated file has no
      // business naming the raw component at all.
      if (namedBindings(clause).some(({ imported }) => imported === 'Text')) flagRaw();
      const ns = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(clause);
      if (ns) namespaceNames.add(ns[1]);
    }
    // const RN = require('react-native') — namespace form.
    const nsReqRe =
      /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*require\s*\(\s*(?:(['"])([^'"]*)\2|`([^`]*)`)\s*\)/g;
    let nm;
    while ((nm = nsReqRe.exec(structural)) !== null) {
      const blanked = nm[3] ?? nm[4];
      const specStart = nm.index + nm[0].length - blanked.length - 2;
      const spec = stripped.slice(specStart, specStart + blanked.length);
      if (isReactNative(spec)) namespaceNames.add(nm[1]);
    }
    // Literal dynamic import of react-native: whatever it is
    // destructured into, a migrated file loads RN statically for
    // View/StyleSheet — a dynamic RN load can only be reaching for
    // something the static rules above would judge.
    const dynRe = /\bimport\s*\(\s*(?:(['"])([^'"]*)\1|`([^`]*)`)\s*\)/g;
    let dm;
    while ((dm = dynRe.exec(structural)) !== null) {
      const blanked = dm[2] ?? dm[3];
      const specStart = dm.index + dm[0].length - blanked.length - 2;
      const spec = stripped.slice(specStart, specStart + blanked.length);
      if (isReactNative(spec)) flagRaw();
    }
    // Alias chains keep the namespace taint: const R2 = RN.
    let grew = true;
    while (grew) {
      grew = false;
      const aliasRe =
        /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([A-Za-z_$][\w$]*)\s*(?=[;\n,)])/g;
      let am;
      while ((am = aliasRe.exec(structural)) !== null) {
        if (namespaceNames.has(am[2]) && !namespaceNames.has(am[1])) {
          namespaceNames.add(am[1]);
          grew = true;
        }
      }
    }
    for (const name of namespaceNames) {
      if (new RegExp(`\\b${name}\\.Text\\b`).test(structural)) flagRaw();
    }
    // const { Text: Raw } = RN — destructuring off the namespace.
    const destructureRe = /\{([^}]*)\}\s*=\s*(?:await\s+)?([A-Za-z_$][\w$]*)\b/g;
    let xm;
    while ((xm = destructureRe.exec(structural)) !== null) {
      if (!namespaceNames.has(xm[2])) continue;
      const keys = xm[1]
        .split(',')
        .map((part) => part.split(/[:=]/)[0].trim().replace(/^\.\.\./, ''));
      if (keys.includes('Text')) flagRaw();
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
      if (isReactNative(spec) && names.includes('Text')) flagRaw();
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
