// Design-system boundary gate (DS-1, #209).
//
// Rules:
//  1. design-system/** imports only react, react-native, itself (relative),
//     lucide-react-native ONLY from design-system/icons.ts (D3), and
//     react-native-safe-area-context ONLY from primitives/Screen.tsx (DS-3).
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
//
// ESLint no-restricted-imports covers the alias forms in `npm run lint`;
// this checker also catches relative escapes (../../features/...) that
// import-pattern lint cannot express. Its spec ships positive-control
// fixtures proving each rule can fail.
//
// `node scripts/ci/checkDsBoundary.cjs`  fail on any violation.

const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');

const root = join(__dirname, '..', '..');
const DS_ALLOWED_BARE = new Set(['react', 'react-native']);
// Deep-import ban applies everywhere except tooling/test-infra that
// legitimately mentions DS paths in fixtures/config (scripts/, e2e/).
const EXEMPT_DIRS = new Set(['node_modules', 'dist', 'e2e', 'scripts', '.github', 'docs', 'changelog', 'assets', '_bmad', '_bmad-output', 'playwright-report', 'test-results']);

function importSpecifiers(content) {
  const specs = [];
  // Quoted and template-literal specifiers; comments may sit between the
  // keyword and the specifier (from /* x */ '...'). A template specifier
  // containing ${...} is returned verbatim so callers can flag it: a dynamic
  // specifier cannot be proven boundary-safe statically.
  const re =
    /(?:from|import|require)(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*\n|\(\s*)*['"`]([^'"`]+)['"`]/g;
  let m;
  while ((m = re.exec(content)) !== null) specs.push(m[1]);
  return specs;
}

/** Pure: files = [{path, content}] with repo-relative posix paths. */
function findViolations(files) {
  const violations = [];
  for (const { path, content } of files) {
    if (path.startsWith('design-system/') && !/\.(spec|test)\.[jt]sx?$/.test(path)) {
      // await import(spec) / require(spec): non-literal specifier cannot be
      // proven boundary-safe (same rule as ${...} templates).
      if (/\bimport\s*\(\s*(?!['"`])/.test(content) || /\brequire\s*\(\s*(?!['"`])/.test(content)) {
        violations.push({ path, spec: '(dynamic)', rule: 'dynamic-import-specifier' });
      }
    }
    const inDs = path.startsWith('design-system/');
    const isSpec = /\.(spec|test)\.[jt]sx?$/.test(path);
    for (const spec of importSpecifiers(content)) {
      if (spec.includes('${')) {
        // Dynamic specifiers cannot be proven safe: banned outright in DS,
        // and in app code when they mention the DS (deep-import evasion).
        // Other template text mentioning "from" is not an import.
        if (inDs || spec.includes('design-system')) {
          violations.push({ path, spec, rule: 'dynamic-import-specifier' });
        }
        continue;
      }
      if (inDs) {
        if (spec.startsWith('./') || spec.startsWith('../')) {
          // Relative imports must stay inside design-system/.
          const depth = path.split('/').length - 1;
          const ups = spec.split('/').filter((p) => p === '..').length;
          if (ups >= depth) {
            violations.push({ path, spec, rule: 'ds-relative-escape' });
          }
        } else if (spec === 'lucide-react-native') {
          if (path !== 'design-system/icons.ts') {
            violations.push({ path, spec, rule: 'ds-lucide-outside-icons' });
          }
        } else if (spec === 'react-native-safe-area-context') {
          if (path !== 'design-system/primitives/Screen.tsx') {
            violations.push({ path, spec, rule: 'ds-safearea-outside-screen' });
          }
        } else if (isSpec && spec.startsWith('@testing-library/')) {
          // DS specs may use the test renderer; app code stays banned.
        } else if (!DS_ALLOWED_BARE.has(spec)) {
          violations.push({ path, spec, rule: 'ds-forbidden-import' });
        }
      } else if (!EXEMPT_DIRS.has(path.split('/')[0])) {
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
      if (isRoot && (EXEMPT_DIRS.has(name) || (name.startsWith('.') && name !== '.rnstorybook')))
        continue;
      if (name === 'node_modules') continue;
      walk(full, out, false);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(name)) out.push(full);
  }
  return out;
}

function collectFiles(baseDir = root) {
  // Whole tree minus EXEMPT_DIRS: a deep import from locales/, repo root, or
  // any future top-level dir is caught, not just known app dirs.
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
