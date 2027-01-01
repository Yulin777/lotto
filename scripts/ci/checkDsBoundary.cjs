// Design-system boundary gate (DS-1, #209).
//
// Rules:
//  1. design-system/** imports only react, react-native, itself (relative),
//     lucide-react-native ONLY from design-system/icons.ts (D3),
//     react-native-safe-area-context ONLY from primitives/Screen.tsx (DS-3),
//     and the adopted slider gesture stack (DS-8, #216):
//     react-native-gesture-handler ONLY from primitives/SliderTrack.tsx,
//     react-native-reanimated ONLY from primitives/SliderTrack.tsx and
//     primitives/Toggle.tsx. Gesture/reanimated are extraction peers
//     (#93) like lucide/safe-area; see
//     docs/decisions/2027-01-01-ds8-slider-adoption.md.
//     No @/ aliases, no features/ app/ lib/ components/ stores/i18n/navigation.
//  2. App code (app/ features/ lib/ components/) imports the DS only via the
//     barrel '@/design-system' — deep imports are banned so the future
//     package surface (#93) stays honest. The one sanctioned exception
//     (DS-4, #212): a file directly in .rnstorybook/ (dev-only
//     Storybook config, outside the DS) may deep-import one plain
//     module directly under design-system/stories/ — the stories-only
//     env context, which must not ship in the barrel. The exception
//     is anchored end to end: traversal (stories/../../primitives),
//     dot segments, subdirectories and non-canonical forms are deep
//     imports like any other. Primitives/tokens still go through the
//     barrel there too.
//  3. Computed require()/import() specifiers are banned in all
//     non-spec code (DS, app, .rnstorybook, repo root): the
//     argument must be one plain string/template literal. A
//     variable (`const p = '../design-system/...'; require(p)`),
//     concatenation (`require('../' + p)`) or template
//     substitution (require(`../${p}`)) cannot be proven
//     boundary-safe statically and would evade rule 2 entirely
//     (review round 2; the DS-internal ban now has its app-side
//     counterpart). Spec files are exempt, as they
//     were on the DS side — they cannot ship, and their literal
//     deep imports are still banned by rule 2. Mentions inside
//     comments/strings/templates do not count: matching runs on
//     the blanked structural view from checkDsStories.
//
//  4. App-side lucide ban (DS-9, #217; D3): no file outside
//     design-system/icons.ts imports lucide-react-native (or a
//     subpath of it) — app code, specs included, consumes glyphs
//     through the curated `icons.*` barrel re-export. Unlike the
//     deep-import/computed-specifier rules, this ban also covers
//     e2e/ and scripts/ (tooling has no glyph business either;
//     fixture strings naming the package are not imports and stay
//     legal). A `node_modules/lucide-react-native` path segment
//     in any relative/alias specifier counts as importing the
//     package — ESLint patterns cannot express that spelling,
//     which is exactly what this checker half is for. The DS-side
//     half is rule 1; this is its app-side counterpart, deferred
//     from DS-2 while 25 non-spec files still imported lucide
//     directly. jest.mock('lucide-react-native', ...) in specs is
//     not an import: it mocks the one module icons.ts re-exports,
//     so it stays legal and keeps intercepting the real glyphs.
//
// ESLint no-restricted-imports covers the alias forms in `npm run lint`;
// this checker also catches relative escapes (../../features/...) that
// import-pattern lint cannot express. Its spec ships positive-control
// fixtures proving each rule can fail.
//
// `node scripts/ci/checkDsBoundary.cjs`  fail on any violation.

const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');
// Same-length blanked view (comments + literal contents) so
// structural matching never trusts text inside a literal.
const { stripComments, structuralSource } = require('./checkDsStories.cjs');

const root = join(__dirname, '..', '..');
const DS_ALLOWED_BARE = new Set(['react', 'react-native']);
// Deep-import ban applies everywhere except tooling/test-infra that
// legitimately mentions DS paths in fixtures/config (scripts/, e2e/).
// The lucide ban (rule 4) has no such exemption: findViolations
// applies it in exempt dirs too, and walk() still collects e2e/
// and scripts/ so the real tree is actually scanned for it.
const EXEMPT_DIRS = new Set(['node_modules', 'dist', 'e2e', 'scripts', '.github', 'docs', 'changelog', 'assets', '_bmad', '_bmad-output', 'playwright-report', 'test-results']);

function importSpecifiers(content) {
  const specs = [];
  // Quoted and template-literal specifiers, matched on the
  // structural view (comments/literal contents blanked, so an
  // import written inside a string or comment is not an import;
  // comments between keyword and specifier are blank space) and
  // read back from the comment-stripped original at the same
  // offsets. A template specifier containing ${...} is returned
  // verbatim so callers can flag it: a dynamic specifier cannot
  // be proven boundary-safe statically.
  const structural = structuralSource(content);
  const stripped = stripComments(content);
  const re = /\b(?:from|import|require)(?:\s|\(\s*)*(?:(['"])([^'"]*)\1|`([^`]*)`)/g;
  let m;
  while ((m = re.exec(structural)) !== null) {
    const blanked = m[2] ?? m[3];
    const specStart = m.index + m[0].length - blanked.length - 1;
    specs.push(stripped.slice(specStart, specStart + blanked.length));
  }
  return specs;
}

/** A `node_modules/<pkg>` segment anywhere in a specifier (relative
 * `../../node_modules/lucide-react-native`, alias
 * `@/node_modules/...`) still imports <pkg>; return the package
 * specifier it names, separators normalized. */
function effectiveSpecifier(spec) {
  const normalized = spec.replace(/\\/g, '/');
  const segments = normalized.split('/');
  const idx = segments.lastIndexOf('node_modules');
  return idx >= 0 && segments[idx + 1] ? segments.slice(idx + 1).join('/') : normalized;
}

/** Pure: files = [{path, content}] with repo-relative posix paths. */
function findViolations(files) {
  const violations = [];
  for (const { path, content } of files) {
    const inDs = path.startsWith('design-system/');
    const isSpec = /\.(spec|test)\.[jt]sx?$/.test(path);
    let dynamicFlagged = false;
    if (!isSpec && !EXEMPT_DIRS.has(path.split('/')[0])) {
      // require()/import() arguments must be one plain literal:
      // variable, concatenation and template-substitution
      // specifiers cannot be proven boundary-safe, in
      // app/.rnstorybook code as much as in the DS — indirection
      // would evade the deep-import ban. Structural view: a
      // mention inside a comment/string/template is not a call,
      // and literal contents are blank so only the shape is read.
      const structural = structuralSource(content);
      const plainLiteral =
        /^(?:require|import)\s*\(\s*(?:(['"])[^'"]*\1|`([^`]*)`)\s*[,)]/;
      for (const m of structural.matchAll(/\b(?:require|import)\s*\(/g)) {
        const plain = plainLiteral.exec(structural.slice(m.index));
        if (!plain || (plain[2] !== undefined && plain[2].includes('${'))) {
          violations.push({ path, spec: '(dynamic)', rule: 'dynamic-import-specifier' });
          dynamicFlagged = true;
          break;
        }
      }
    }
    for (const spec of importSpecifiers(content)) {
      if (spec.includes('${')) {
        // Template-substitution specifiers in spec files (exempt
        // from the plain-literal rule above): banned outright in
        // DS, and in app code when they mention the DS. Non-spec
        // files were already flagged once above.
        if (!dynamicFlagged && (inDs || spec.includes('design-system'))) {
          violations.push({ path, spec, rule: 'dynamic-import-specifier' });
        }
        continue;
      }
      // Package identity survives spelling: a node_modules/<pkg>
      // segment names <pkg> however the specifier reaches it.
      const effective = effectiveSpecifier(spec);
      const isLucide =
        effective === 'lucide-react-native' || effective.startsWith('lucide-react-native/');
      if (inDs) {
        if (isLucide) {
          if (path !== 'design-system/icons.ts') {
            violations.push({ path, spec, rule: 'ds-lucide-outside-icons' });
          }
        } else if (
          effective === spec.replace(/\\/g, '/') &&
          (spec.startsWith('./') || spec.startsWith('../'))
        ) {
          // Relative imports must stay inside design-system/. A
          // relative path through node_modules/<pkg> is a package
          // import (judged by effective above/below), not a
          // DS-internal relative import.
          const depth = path.split('/').length - 1;
          const ups = spec.split('/').filter((p) => p === '..').length;
          if (ups >= depth) {
            violations.push({ path, spec, rule: 'ds-relative-escape' });
          }
        } else if (effective === 'react-native-safe-area-context') {
          if (path !== 'design-system/primitives/Screen.tsx') {
            violations.push({ path, spec, rule: 'ds-safearea-outside-screen' });
          }
        } else if (effective === 'react-native-gesture-handler') {
          if (path !== 'design-system/primitives/SliderTrack.tsx') {
            violations.push({ path, spec, rule: 'ds-gesture-outside-slidertrack' });
          }
        } else if (effective === 'react-native-reanimated') {
          if (
            path !== 'design-system/primitives/SliderTrack.tsx' &&
            path !== 'design-system/primitives/Toggle.tsx'
          ) {
            violations.push({ path, spec, rule: 'ds-reanimated-outside-slider' });
          }
        } else if (isSpec && effective.startsWith('@testing-library/')) {
          // DS specs may use the test renderer; app code stays banned.
        } else if (!DS_ALLOWED_BARE.has(effective)) {
          violations.push({ path, spec, rule: 'ds-forbidden-import' });
        }
      } else {
        // Lucide ban first, with no exempt-dir carve-out (rule 4):
        // e2e/ and scripts/ are covered too. The deep-import rule
        // below keeps its tooling exemption.
        if (isLucide) {
          violations.push({ path, spec, rule: 'app-lucide-outside-icons' });
        }
        if (!EXEMPT_DIRS.has(path.split('/')[0])) {
          // Normalize separators for detection so a backslash specifier
          // cannot slip past on a case-insensitive filesystem; the
          // exception below still demands the exact canonical form.
          const normalized = spec.replace(/\\/g, '/');
          // The one sanctioned deep import, anchored end to end
          // (review round 1: an unanchored prefix match let
          // ../design-system/stories/../../primitives/Button through).
          // Importer must sit directly in .rnstorybook/ so ../ is the
          // repo root; the target is one plain module directly under
          // design-system/stories/ — no dot segments, no subdirs, no
          // double slashes. Anything else mentioning design-system/
          // is a deep import.
          const storybookStoriesImport =
            /^\.rnstorybook\/[^/]+$/.test(path) &&
            /^(?:\.\.\/|@\/)design-system\/stories\/[A-Za-z0-9_-]+(?:\.[tj]sx?)?$/.test(spec);
          if (
            !storybookStoriesImport &&
            (normalized.startsWith('@/design-system/') ||
              /(^|\/)design-system\//i.test(normalized))
          ) {
            violations.push({ path, spec, rule: 'app-deep-ds-import' });
          }
        }
      }
    }
  }
  return violations;
}

function walk(dir, out = [], isRoot = true) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      // Exemptions apply at repo root only: a nested design-system/docs/ or
      // features/scripts/ must not inherit the top-level exemption.
      // .rnstorybook is scanned despite the dot prefix (DS-4): hiding
      // the Storybook config from the gate would exempt exactly the
      // deep import rule 2 now scopes.
      // e2e/ and scripts/ are collected despite the deep-import
      // exemption so the lucide ban (rule 4) scans the real tree
      // there; findViolations keeps their other exemptions.
      if (
        isRoot &&
        ((EXEMPT_DIRS.has(name) && name !== 'e2e' && name !== 'scripts') ||
          (name.startsWith('.') && name !== '.rnstorybook'))
      )
        continue;
      if (name === 'node_modules') continue;
      walk(full, out, false);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(name)) out.push(full);
  }
  return out;
}

function collectFiles(baseDir = root) {
  // Whole tree minus EXEMPT_DIRS (e2e/scripts collected for the
  // lucide ban): a deep import from locales/, repo root, or any
  // future top-level dir is caught, not just known app dirs.
  return walk(baseDir).map((full) => ({
    path: relative(baseDir, full).split('\\').join('/'),
    content: readFileSync(full, 'utf8'),
  }));
}

if (require.main === module) {
  const files = collectFiles();
  if (files.length === 0) {
    console.error('checkDsBoundary: no files collected — gate cannot see the tree');
    process.exit(1);
  }
  const violations = findViolations(files);
  if (violations.length > 0) {
    for (const v of violations) console.error(`${v.path}: ${v.rule} (${v.spec})`);
    console.error(`checkDsBoundary: ${violations.length} violation(s)`);
    process.exit(1);
  }
  console.log(`checkDsBoundary: clean (${files.length} files)`);
}

module.exports = { findViolations, importSpecifiers, collectFiles };
