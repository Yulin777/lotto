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
//     direct spelling: named (incl. string-named/compact
//     `import{Text}from'...'`), aliased, re-exported (incl.
//     `export *`), default/namespace member (`RN.Text`,
//     `(RN).Text`, `RN['Text']`, `RN['Text' as const]`),
//     namespace/require-destructured (incl. quoted keys and
//     the assignment form `({ Text: Raw } = require(...))`),
//     `require('react-native').Text`/`['Text']`,
//     literal dynamic `import('react-native')`, or a
//     `node_modules/` path specifier naming the package
//     (dot/empty/`..` segments after `node_modules` resolved,
//     specifierIdentity.cjs shared with checkDsBoundary).
//     Indirect dataflow (rest/spread taint, separate alias
//     assignment, a require-alias function) is beyond a regex
//     checker and is an accepted residual, not a spelling this
//     rule claims to catch (review R2);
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
// Package identity (node_modules path spellings, dot-segment
// resolution) is shared with checkDsBoundary so the two halves
// of the raw-Text/lucide bans cannot drift (review R2).
const { effectiveSpecifier } = require('./specifierIdentity.cjs');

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
  // No whitespace is required around the keywords where the
  // grammar does not need it: `import{Text as Raw}from'...'`
  // and `import type{Text}from'...'` are valid and count.
  const re =
    /\b(import|export)\b\s*(type(?:\s+|\s*(?=[{*])))?([^;]*?)\bfrom\s*(?:(['"])([^'"]*)\4|`([^`]*)`)/gd;
  let m;
  while ((m = re.exec(structural)) !== null) {
    const blanked = m[5] ?? m[6];
    const specStart = m.index + m[0].length - blanked.length - 1;
    imports.push({
      kind: m[1],
      typeOnly: m[2] !== undefined,
      // Clause read from the original at the structural match's
      // offsets: a string-named binding (`{ 'Text' as Raw }`)
      // has its name blanked in the structural view.
      clause: stripped.slice(m.indices[3][0], m.indices[3][1]),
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
      const [rawImported, local] = part
        .replace(/^type\s+(?!as\b)/, '')
        .split(/\s+as\s+|(?<=['"`])as\s+/);
      // String-named import (`{ 'Text' as Raw }`) names the same
      // export as the identifier form.
      const imported = rawImported.trim().replace(/^(['"`])(.*)\1$/, '$2');
      return { imported, local: (local ?? imported).trim(), isType };
    });
}

/** Destructured keys of a `{ ... }` pattern: the pattern shape is
 * matched on the structural view (literal contents blanked) and
 * each key is read back from the comment-stripped original at
 * the same offsets, so a quoted key (`{ 'Text': Raw }`, also
 * computed-literal `{ [`Text`]: Raw }`) counts like the
 * identifier form. */
function destructuredKeys(structuralInner, originalInner) {
  let offset = 0;
  return structuralInner.split(',').map((part) => {
    const original = originalInner.slice(offset, offset + part.length);
    offset += part.length + 1;
    return original
      .split(/[:=]/)[0]
      .trim()
      .replace(/^\.\.\./, '')
      .replace(/^\[\s*(['"`])(.*)\1\s*\]$/, '$2')
      .replace(/^(['"`])(.*)\1$/, '$2');
  });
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
    // RN namespace bindings (import * as RN, a default import
    // `import RN from ...` under esModuleInterop, import-equals,
    // const RN = require(...)), so member use AND destructuring
    // off the namespace both count.
    const namespaceNames = new Set();
    for (const { kind, clause, spec } of imports) {
      if (!isReactNative(spec)) continue;
      // Conservative on this side (unlike rule 1): even a type-only
      // or re-exported raw Text is flagged — a migrated file has no
      // business naming the raw component at all.
      if (namedBindings(clause).some(({ imported }) => imported === 'Text')) flagRaw();
      // `export * from 'react-native'` re-exports raw Text with
      // everything else; `export * as RN` binds no local name,
      // so it is the re-export itself that is flagged.
      if (kind === 'export' && /^\s*\*/.test(clause)) flagRaw();
      const ns = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(clause);
      if (ns && kind === 'import') namespaceNames.add(ns[1]);
      // Default binding: `import RN from 'react-native'` (also
      // `import RN, { View }` / `import RN, * as NS`).
      const def = /^\s*([A-Za-z_$][\w$]*)\s*(?:,|$)/.exec(clause);
      if (def && kind === 'import') namespaceNames.add(def[1]);
    }
    // Literal values are read back from the comment-stripped
    // original at the structural match's group offsets.
    const literalAt = (match, group) =>
      stripped.slice(match.indices[group][0], match.indices[group][1]);
    // const RN = require('react-native') — namespace form (a
    // type annotation between name and `=` does not hide it).
    // Also TS import-equals: import RN = require('react-native').
    const nsReqRes = [
      /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+?)?=\s*require\s*\(\s*(?:(['"])([^'"]*)\2|`([^`]*)`)\s*\)/gd,
      /\bimport\s+([A-Za-z_$][\w$]*)\s*=\s*require\s*\(\s*(?:(['"])([^'"]*)\2|`([^`]*)`)\s*\)/gd,
    ];
    for (const nsReqRe of nsReqRes) {
      let nm;
      while ((nm = nsReqRe.exec(structural)) !== null) {
        const spec = literalAt(nm, nm[3] !== undefined ? 3 : 4);
        if (isReactNative(spec)) namespaceNames.add(nm[1]);
      }
    }
    // Literal dynamic import of react-native: whatever it is
    // destructured into, a migrated file loads RN statically for
    // View/StyleSheet — a dynamic RN load can only be reaching for
    // something the static rules above would judge.
    const dynRe = /\bimport\s*\(\s*(?:(['"])([^'"]*)\1|`([^`]*)`)\s*\)/gd;
    let dm;
    while ((dm = dynRe.exec(structural)) !== null) {
      const spec = literalAt(dm, dm[2] !== undefined ? 2 : 3);
      if (isReactNative(spec)) flagRaw();
    }
    // require('react-native').Text / ['Text'] (also ?. forms and
    // parenthesized require): the member is read directly off
    // the require call, no binding in between.
    // Parenthesized forms get their own patterns so a member
    // read off some call wrapping the require
    // (`f(require('react-native')).Text`, indirect) is not
    // mistaken for a direct read off the require itself.
    const reqMemberRes = [
      /\brequire\s*\(\s*(?:(['"])([^'"]*)\1|`([^`]*)`)\s*\)\s*(?:\?\s*)?\.\s*Text\b/gd,
      /(?<![\w$])\(\s*require\s*\(\s*(?:(['"])([^'"]*)\1|`([^`]*)`)\s*\)\s*\)\s*(?:\?\s*)?\.\s*Text\b/gd,
      /\brequire\s*\(\s*(?:(['"])([^'"]*)\1|`([^`]*)`)\s*\)\s*(?:\?\.)?\s*\[\s*(['"`])([^'"`]*)\4\s*(?:as\s+const\s*)?\]/gd,
      /(?<![\w$])\(\s*require\s*\(\s*(?:(['"])([^'"]*)\1|`([^`]*)`)\s*\)\s*\)\s*(?:\?\.)?\s*\[\s*(['"`])([^'"`]*)\4\s*(?:as\s+const\s*)?\]/gd,
    ];
    for (const [i, reqMemberRe] of reqMemberRes.entries()) {
      let rm;
      while ((rm = reqMemberRe.exec(structural)) !== null) {
        const spec = literalAt(rm, rm[2] !== undefined ? 2 : 3);
        if (!isReactNative(spec)) continue;
        if (i < 2 || literalAt(rm, 5) === 'Text') flagRaw();
      }
    }
    // Alias chains keep the namespace taint: const R2 = RN.
    let grew = true;
    while (grew) {
      grew = false;
      const aliasRe =
        /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+?)?=\s*([A-Za-z_$][\w$]*)\s*(?=[;\n,)])/g;
      let am;
      while ((am = aliasRe.exec(structural)) !== null) {
        if (namespaceNames.has(am[2]) && !namespaceNames.has(am[1])) {
          namespaceNames.add(am[1]);
          grew = true;
        }
      }
    }
    for (const name of namespaceNames) {
      // Dot member (RN.Text, RN?.Text, spaced forms) and
      // bracket member with a literal key (RN['Text'], also
      // RN['Text' as const]). A parenthesized namespace
      // ((RN).Text, ((RN))['Text'], review R3) is the same
      // direct read; the lookbehind anchors the opening paren
      // so a call wrapping the namespace (`f(RN).Text`,
      // `f((RN)).Text`, indirect) is not mistaken for it —
      // the same care as the parenthesized-require patterns.
      const parenName =
        `(?<![\\w$])(?:\\(\\s*\\(\\s*${name}\\s*\\)\\s*\\)|\\(\\s*${name}\\s*\\))`;
      if (
        new RegExp(`(?:\\b${name}|${parenName})\\s*(?:\\?\\s*)?\\.\\s*Text\\b`).test(structural)
      ) {
        flagRaw();
      }
      const bracketRe = new RegExp(
        `(?:\\b${name}|${parenName})\\s*(?:\\?\\.)?\\s*\\[\\s*(['"\`])([^'"\`]*)\\1\\s*(?:as\\s+const\\s*)?\\]`,
        'gd',
      );
      let bm;
      while ((bm = bracketRe.exec(structural)) !== null) {
        if (literalAt(bm, 2) === 'Text') flagRaw();
      }
    }
    // const { Text: Raw } = RN — destructuring off the namespace,
    // quoted/computed-literal keys included; the assignment form
    // `({ Text: Raw } = RN)` and a parenthesized source
    // (`= (RN)`) count the same.
    const destructureRe =
      /\{([^}]*)\}\s*(?::[^=;\n]+?)?=\s*(?:await\s+)?\(?\s*([A-Za-z_$][\w$]*)\b/gd;
    let xm;
    while ((xm = destructureRe.exec(structural)) !== null) {
      if (!namespaceNames.has(xm[2])) continue;
      const keys = destructuredKeys(xm[1], literalAt(xm, 1));
      if (keys.includes('Text')) flagRaw();
    }
    // const { Text } = require('react-native') — the specifier is
    // blanked in the structural view, so match the shape there and
    // read the specifier and keys back at the same offsets. The
    // declaration keyword is optional: the assignment form
    // `({ Text: Raw } = require('react-native'))` (review R3)
    // destructures the same raw Text, as does a parenthesized
    // require source. A `{ ... } = require(...)` shape is only
    // valid JS as a destructuring pattern, so dropping the
    // keyword cannot match an object literal.
    const reqRe =
      /(?:\b(?:const|let|var)\s*)?\{([^}]*)\}\s*(?::[^=;\n]+?)?=\s*\(?\s*require\s*\(\s*(?:(['"])([^'"]*)\2|`([^`]*)`)\s*\)\s*\)?/gd;
    let m;
    while ((m = reqRe.exec(structural)) !== null) {
      const spec = literalAt(m, m[3] !== undefined ? 3 : 4);
      const keys = destructuredKeys(m[1], literalAt(m, 1));
      if (isReactNative(spec) && keys.includes('Text')) flagRaw();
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
