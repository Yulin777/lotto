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
// (or aria-hidden) and it is not reported.
const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');

const root = join(__dirname, '..', '..');
const CHECKED = ['app', 'features', 'components'];
const TAGS = ['Pressable', 'TextInput', 'Switch', 'ThemedPressable'];
// The wrapper that renders Pressable itself has no props of its own to label.
const SKIP_FILES = ['components/themedPressable.tsx'];
const MARKERS = ['accessibilityLabel', 'aria-label', 'aria-hidden', 'accessible={false}', 'importantForAccessibility'];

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
        if (MARKERS.some((marker) => text.includes(marker))) continue;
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

module.exports = { findUnlabelled, sourceFiles, TAGS };

if (require.main === module) {
  const found = findUnlabelled(sourceFiles());
  for (const f of found) console.log(`${f.file}:${f.line} <${f.tag}>`);
  if (found.length > 0) {
    console.error(`\n${found.length} interactive element(s) with nothing for a screen reader (#92).`);
    process.exit(1);
  }
  console.log('Every interactive element carries a label or is marked decorative.');
}
