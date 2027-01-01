// Stories-in-definition-of-done gate (DS-4, #212).
//
// D2 (Ivan, 2026-12-31): stories are co-located *.stories.tsx and
// required in each primitive's definition of done so they cannot
// drift. This checker makes that mechanical for
// design-system/primitives/:
//
//  1. Every primitive component file (Name.tsx, not spec/stories)
//     has a sibling Name.stories.tsx.
//  2. The stories file default-exports a CSF meta with a title, and
//     exports at least 3 stories including a dark variant (export
//     name contains "Dark") and an RTL variant (contains "Rtl") —
//     the light/dark x LTR/RTL matrix every primitive ships. Variant
//     completeness inside a story's matrix array is pinned separately
//     by primitives/stories.spec.tsx (exact story name set + rendered
//     node count per story), which rule 3 keeps wired up:
//  3. primitives/stories.spec.tsx imports every Name.stories module,
//     so a new primitive cannot skip the render-smoke pin.
//  4. No orphan stories file without its primitive.
//
// Enforced in CI through checkDsStories.spec.ts (real-tree assertion
// runs under Jest, like checkDsBoundary), since ci.yml has no step
// for it; `npm run check:ds-stories` runs it directly. Its spec ships
// positive-control fixtures proving each rule can fail.
//
// `node scripts/ci/checkDsStories.cjs`  fail on any violation.

const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..', '..');
const PRIMITIVES_DIR = 'design-system/primitives';

/** Pure: files = [{path, content}] with repo-relative posix paths. */
function findViolations(files) {
  const violations = [];
  const byPath = new Map(files.map((f) => [f.path, f.content]));
  const inPrimitives = files.filter((f) => f.path.startsWith(`${PRIMITIVES_DIR}/`));
  const primitives = inPrimitives
    .map((f) => f.path.slice(PRIMITIVES_DIR.length + 1))
    .filter((name) => /^[A-Z][A-Za-z0-9]*\.tsx$/.test(name))
    .map((name) => name.replace(/\.tsx$/, ''));
  const storyModules = inPrimitives
    .map((f) => f.path.slice(PRIMITIVES_DIR.length + 1))
    .filter((name) => /^[A-Z][A-Za-z0-9]*\.stories\.tsx$/.test(name))
    .map((name) => name.replace(/\.stories\.tsx$/, ''));

  if (primitives.length === 0) {
    violations.push({ path: PRIMITIVES_DIR, rule: 'no-primitives-found' });
    return violations;
  }

  const spec = byPath.get(`${PRIMITIVES_DIR}/stories.spec.tsx`) ?? '';
  for (const name of primitives) {
    const storiesPath = `${PRIMITIVES_DIR}/${name}.stories.tsx`;
    const content = byPath.get(storiesPath);
    if (content === undefined) {
      violations.push({ path: `${PRIMITIVES_DIR}/${name}.tsx`, rule: 'missing-stories' });
      continue;
    }
    if (!/export default\s*\{[^}]*\btitle\s*:/s.test(content)) {
      violations.push({ path: storiesPath, rule: 'missing-csf-title' });
    }
    const storyNames = [...content.matchAll(/^export const ([A-Za-z0-9_]+)/gm)].map((m) => m[1]);
    if (storyNames.length < 3) {
      violations.push({ path: storiesPath, rule: 'too-few-stories' });
    }
    if (!storyNames.some((story) => story.includes('Dark'))) {
      violations.push({ path: storiesPath, rule: 'missing-dark-story' });
    }
    if (!storyNames.some((story) => story.includes('Rtl'))) {
      violations.push({ path: storiesPath, rule: 'missing-rtl-story' });
    }
    if (!spec.includes(`from './${name}.stories'`)) {
      violations.push({ path: storiesPath, rule: 'missing-render-smoke-registration' });
    }
  }
  for (const name of storyModules) {
    if (!primitives.includes(name)) {
      violations.push({
        path: `${PRIMITIVES_DIR}/${name}.stories.tsx`,
        rule: 'orphan-stories',
      });
    }
  }
  return violations;
}

function collectFiles(baseDir = root) {
  const dir = join(baseDir, PRIMITIVES_DIR);
  // No try/catch: a missing primitives dir must fail the gate, not
  // pass with nothing checked (same rule as checkFileSize).
  return readdirSync(dir)
    .filter((name) => /\.(ts|tsx)$/.test(name))
    .map((name) => ({
      path: `${PRIMITIVES_DIR}/${name}`,
      content: readFileSync(join(dir, name), 'utf8'),
    }));
}

if (require.main === module) {
  const files = collectFiles();
  const violations = findViolations(files);
  if (violations.length > 0) {
    for (const v of violations) console.error(`${v.path}: ${v.rule}`);
    console.error(`checkDsStories: ${violations.length} violation(s)`);
    process.exit(1);
  }
  console.log(`checkDsStories: clean (${files.length} files)`);
}

module.exports = { findViolations, collectFiles };
