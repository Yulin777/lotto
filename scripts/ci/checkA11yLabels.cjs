#!/usr/bin/env node
// Every interactive element must be reachable by a screen reader (#92).
//
// A Pressable, TextInput, Switch or ThemedPressable with no accessibilityLabel,
// aria-label or explicit accessibilityRole + visible text is a dead end for a
// screen-reader user: it announces nothing and cannot be told apart from its
// neighbours. This scans the source, because the screens are too stateful to
// render in a unit test, and the same shape of guard already exists for physical
// direction and inline styles.
//
// A backdrop that only dismisses a sheet is decorative: mark it accessible={false}
// (or aria-hidden={true}) and it is not reported. A backdrop that is the *only* way
// out of a modal is not decorative, though - it needs a labelled close control
// instead (#92 review).
//
// Scope: literal <Pressable>, <ThemedPressable>, <TextInput> and <Switch> in app/,
// features/ and components/. A pressable behind a wrapper component, an aliased
// import, onPress on a View, or Touchable*/Link is not seen. That is a v1 limit, and
// the changelog and docs/decisions/2026-12-31-a11y-labels.md say so.
const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');

const root = join(__dirname, '..', '..');
const CHECKED = ['app', 'features', 'components', 'design-system', '.rnstorybook'];
const TAGS = ['Pressable', 'TextInput', 'Switch', 'ThemedPressable'];
// The wrapper that renders Pressable itself has no props of its own to label.
const SKIP_FILES = ['components/themedPressable.tsx'];
/**
 * What actually makes an element reachable, as opposed to what merely mentions a
 * label prop. Substring matching let `accessibilityLabel={undefined}`,
 * `accessibilityLabel=""`, `aria-hidden={false}`, a comment mentioning the prop and
 * `testID="accessibilityLabel"` all pass - the same cannot-fail shape this guard is
 * meant to close (#92 review).
 */
const LABELLED = [
  // A label with something in it: a string literal, a template, an identifier or a t() call.
  /\baccessibilityLabel=\{(?!\s*(?:undefined|null|false|''|"")\s*\})[^}]+\}/,
  /\baccessibilityLabel=\{(?:'[^']+'|"[^"]+")/,
  /\baccessibilityLabel=(?:'[^']+'|"[^"]+")/,
  /\baria-label=(?:\{(?!\s*(?:undefined|null|false|''|"")\s*\})[^}]+\}|'[^']+'|"[^"]+")/,
  // Marked decorative in a way that actually hides it.
  /\baccessible=\{false\}/,
  /\baria-hidden=\{true\}/,
  // A bare aria-hidden is true in JSX; aria-hidden={false} is not.
  /\baria-hidden(?:\s|\/>)/,
  /\baria-hidden="true"/,
  /\bimportantForAccessibility=(?:'no-hide-descendants'|"no-hide-descendants"|'no'|"no")/,
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

/** The attribute text of the opening tag that starts at `from`. */
function tagText(src, from) {
  let depth = 0;
  let out = '';
  for (let i = from; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) break;
    out += c;
  }
  return out;
}

/** [{file, line, tag}] for interactive elements with nothing for a screen reader. */
function findUnlabelled(files, baseDir = root) {
  const found = [];
  for (const file of files) {
    const rel = relative(baseDir, file).split('\\').join('/');
    if (SKIP_FILES.includes(rel) || /\.spec\.[jt]sx?$/.test(rel)) continue;
    const src = readFileSync(file, 'utf8');
    for (const tag of TAGS) {
      const re = new RegExp(`<${tag}\\b`, 'g');
      let m;
      while ((m = re.exec(src)) !== null) {
        const text = tagText(src, m.index + m[0].length);
        if (LABELLED.some((pattern) => pattern.test(text))) continue;
        found.push({ file: rel, line: src.slice(0, m.index).split('\n').length, tag });
      }
    }
  }
  return found;
}

function sourceFiles() {
  const files = [];
  for (const dir of CHECKED) files.push(...walk(join(root, dir)));
  return files.filter((f) => f.endsWith('.tsx') && !/\.spec\.tsx$/.test(f));
}

module.exports = { findUnlabelled, sourceFiles, TAGS, LABELLED };

if (require.main === module) {
  const found = findUnlabelled(sourceFiles());
  for (const f of found) console.log(`${f.file}:${f.line} <${f.tag}>`);
  if (found.length > 0) {
    console.error(`\n${found.length} interactive element(s) with nothing for a screen reader (#92).`);
    process.exit(1);
  }
  console.log('Every interactive element carries a label or is marked decorative.');
}
