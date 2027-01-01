// Stories-in-definition-of-done gate (DS-4, #212).
//
// D2 (Ivan, 2026-12-31): stories are co-located *.stories.tsx and
// required in each primitive's definition of done so they cannot
// drift. This checker makes that mechanical for
// design-system/primitives/. It parses, it does not substring-match
// (review round 1: name/comment/title/registration evasions all
// passed the first version):
//
//  1. Discovery is closed: primitives/ is flat. Every file there is
//     a PascalCase primitive (Name.tsx exporting Name), its
//     Name.stories.tsx / Name.spec.tsx, stories.spec.tsx, a
//     lowercase helper .ts that exports no component, or a helper
//     spec. Anything else — nested dirs, chip.tsx, Chip-Button.tsx,
//     a .ts component, index.* — fails as unexpected-primitive-file,
//     so a primitive cannot hide from the gate by naming.
//  2. Every primitive has a sibling Name.stories.tsx whose default
//     export is a CSF meta (inline or via a const) with
//     title 'Primitives/<Name>' and component <Name>. Comments are
//     stripped before parsing, so a title in a comment does not
//     count; a nested object before title does not false-positive.
//  3. Every named export is a real story: `export const X =
//     story(render, mode?, direction?)` with `story` imported from
//     ../stories/storyDecorator, mode/direction string literals,
//     and the name honest about its cell (Dark in the name iff
//     mode 'dark', Rtl iff direction 'rtl', likewise Light/Ltr).
//     At least 3 stories, at least one actually dark, one actually
//     RTL — by the arguments passed, not the export names.
//  4. Registration is checked in all three places, both
//     directions: stories.spec.tsx namespace-imports every
//     Name.stories, lists every primitive in MODULES with the
//     imported alias, and pins every primitive in EXPECTED with
//     exactly its story export names and positive node counts.
//     Extra/stale entries fail too. A comment mentioning the import
//     registers nothing. (The render-smoke spec itself then proves
//     the pinned names are the module's real exports and renders
//     each one, so a fake export cannot survive Jest either.)
//  5. No orphan stories file without its primitive.
//
// Enforced in CI through checkDsStories.spec.ts (real-tree assertion
// runs under Jest, like checkDsBoundary), since ci.yml has no step
// for it; `npm run check:ds-stories` runs it directly. Its spec ships
// positive-control fixtures proving each rule can fail, including
// the review-round-1 evasion fixtures.
//
// `node scripts/ci/checkDsStories.cjs`  fail on any violation.

const { readFileSync, readdirSync, statSync } = require('node:fs');
const { join, relative } = require('node:path');

const root = join(__dirname, '..', '..');
const PRIMITIVES_DIR = 'design-system/primitives';
const PRIMITIVE_RE = /^[A-Z][A-Za-z0-9]*\.tsx$/;
const STORIES_RE = /^[A-Z][A-Za-z0-9]*\.stories\.tsx$/;
const PRIMITIVE_SPEC_RE = /^[A-Z][A-Za-z0-9]*\.spec\.tsx$/;
const HELPER_RE = /^[a-z][A-Za-z0-9]*\.ts$/;
const HELPER_SPEC_RE = /^[a-z][A-Za-z0-9]*\.spec\.tsx?$/;

/**
 * Blank out line/block comments, preserving strings, template
 * literals (including ${...} expressions), regex literals and
 * newlines, so parsers below never match comment text.
 */
function stripComments(src) {
  const out = src.split('');
  const blank = (from, to) => {
    for (let i = from; i < to; i += 1) if (out[i] !== '\n') out[i] = ' ';
  };
  // Stack of frames: code frames may be a template ${} expression
  // (braceDepth counts nested {} inside it); template frames are
  // inside a `...` literal. Strings/regexes are consumed inline.
  const stack = [{ kind: 'code', braceDepth: 0, templateExpr: false }];
  let i = 0;
  const prevSignificant = () => {
    for (let j = i - 1; j >= 0; j -= 1) {
      if (!/\s/.test(src[j])) return src.slice(Math.max(0, j - 11), j + 1);
    }
    return '';
  };
  while (i < src.length) {
    const frame = stack[stack.length - 1];
    const ch = src[i];
    const next = src[i + 1] ?? '';
    if (frame.kind === 'template') {
      if (ch === '\\') i += 2;
      else if (ch === '`') {
        stack.pop();
        i += 1;
      } else if (ch === '$' && next === '{') {
        stack.push({ kind: 'code', braceDepth: 0, templateExpr: true });
        i += 2;
      } else i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      const end = src.indexOf('\n', i);
      blank(i, end === -1 ? src.length : end);
      i = end === -1 ? src.length : end;
    } else if (ch === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end === -1 ? src.length : end + 2;
      blank(i, stop);
      i = stop;
    } else if (ch === "'" || ch === '"') {
      i += 1;
      while (i < src.length && src[i] !== ch && src[i] !== '\n') {
        if (src[i] === '\\') i += 1;
        i += 1;
      }
      i += 1;
    } else if (ch === '`') {
      stack.push({ kind: 'template' });
      i += 1;
    } else if (ch === '{') {
      frame.braceDepth += 1;
      i += 1;
    } else if (ch === '}') {
      if (frame.templateExpr && frame.braceDepth === 0) stack.pop();
      else frame.braceDepth -= 1;
      i += 1;
    } else if (ch === '/') {
      // Regex literal or division? A regex can only start where a
      // value cannot end: after an operator/opening punctuator or a
      // keyword like return. Copy regexes verbatim so a // inside
      // one is not mistaken for a comment.
      const prev = prevSignificant();
      const last = prev.slice(-1);
      const keyword =
        /(?:return|typeof|case|delete|void|in|of|new|instanceof|yield|await|do|else)$/.test(prev);
      if (prev === '' || keyword || '(,=:[!&|?;{}+-*%<>^~'.includes(last)) {
        i += 1;
        let inClass = false;
        while (i < src.length && src[i] !== '\n') {
          if (src[i] === '\\') i += 1;
          else if (src[i] === '[') inClass = true;
          else if (src[i] === ']') inClass = false;
          else if (src[i] === '/' && !inClass) break;
          i += 1;
        }
        i += 1;
        while (i < src.length && /[a-z]/i.test(src[i])) i += 1; // flags
      } else {
        i += 1;
      }
    } else {
      i += 1;
    }
  }
  return out.join('');
}

/**
 * Given comment-stripped src and the index of an opening bracket,
 * return { inner, end } where end is just past the matching close,
 * or null if unbalanced. String/template aware.
 */
function scanBalanced(src, openIndex) {
  const pairs = { '(': ')', '[': ']', '{': '}' };
  const stack = [pairs[src[openIndex]]];
  let i = openIndex + 1;
  while (i < src.length) {
    const ch = src[i];
    const top = stack[stack.length - 1];
    if (top === '`') {
      if (ch === '\\') i += 1;
      else if (ch === '`') stack.pop();
      else if (ch === '$' && src[i + 1] === '{') {
        stack.push('}');
        i += 1;
      }
    } else if (ch === "'" || ch === '"') {
      i += 1;
      while (i < src.length && src[i] !== ch && src[i] !== '\n') {
        if (src[i] === '\\') i += 1;
        i += 1;
      }
    } else if (ch === '`') {
      stack.push('`');
    } else if (pairs[ch]) {
      stack.push(pairs[ch]);
    } else if (ch === top) {
      stack.pop();
      if (stack.length === 0) return { inner: src.slice(openIndex + 1, i), end: i + 1 };
    }
    i += 1;
  }
  return null;
}

/** Split on commas that sit at bracket depth 0 (strings/templates aware). */
function splitTopLevel(inner) {
  const parts = [];
  let depth = 0;
  let start = 0;
  let i = 0;
  while (i < inner.length) {
    const ch = inner[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      i += 1;
      while (i < inner.length && inner[i] !== ch) {
        if (inner[i] === '\\') i += 1;
        i += 1;
      }
    } else if ('([{'.includes(ch)) depth += 1;
    else if (')]}'.includes(ch)) depth -= 1;
    else if (ch === ',' && depth === 0) {
      parts.push(inner.slice(start, i));
      start = i + 1;
    }
    i += 1;
  }
  parts.push(inner.slice(start));
  return parts.map((p) => p.trim()).filter((p, idx, all) => p !== '' || idx < all.length - 1);
}

/** Value of a plain string literal, or null for anything else. */
function stringLiteral(text) {
  const m = /^'([^'\\]*)'$/.exec(text) ?? /^"([^"\\]*)"$/.exec(text);
  return m ? m[1] : null;
}

/**
 * Top-level properties of an object-literal body as [{key, value}].
 * Spread/computed/shorthand entries get key null (unverifiable).
 */
function objectProps(inner) {
  return splitTopLevel(inner).map((part) => {
    const m = /^(?:'([^']+)'|"([^"]+)"|([A-Za-z_$][\w$]*))\s*:\s*([\s\S]+)$/.exec(part);
    if (!m) return { key: null, value: part };
    return { key: m[1] ?? m[2] ?? m[3], value: m[4].trim() };
  });
}

function checkMeta(stripped, name, path, violations) {
  const defaults = [...stripped.matchAll(/\bexport\s+default\b/g)];
  let objectInner = null;
  if (defaults.length === 1) {
    const rest = stripped.slice(defaults[0].index + defaults[0][0].length).trimStart();
    if (rest.startsWith('{')) {
      objectInner = scanBalanced(rest, 0)?.inner ?? null;
    } else {
      const ident = /^([A-Za-z_$][\w$]*)\s*(?:as\s+const\s*)?(?:;|\n|$)/.exec(rest);
      if (ident) {
        const decl = new RegExp(`\\bconst\\s+${ident[1]}\\b\\s*(?::[^=;]+?)?=\\s*\\{`).exec(
          stripped,
        );
        if (decl) {
          const open = decl.index + decl[0].length - 1;
          objectInner = scanBalanced(stripped, open)?.inner ?? null;
        }
      }
    }
  }
  if (objectInner === null) {
    violations.push({ path, rule: 'missing-csf-title' });
    return;
  }
  const props = objectProps(objectInner);
  const title = props.find((p) => p.key === 'title');
  const titleValue = title ? stringLiteral(title.value) : null;
  if (titleValue === null) {
    violations.push({ path, rule: 'missing-csf-title' });
  } else if (titleValue !== `Primitives/${name}`) {
    violations.push({ path, rule: 'wrong-csf-title' });
  }
  const component = props.find((p) => p.key === 'component');
  if (!component || component.value !== name) {
    violations.push({ path, rule: 'meta-component-mismatch' });
  }
}

/** Parse one *.stories.tsx; returns the valid story export names. */
function checkStoriesFile(content, name, path, violations) {
  const stripped = stripComments(content);
  checkMeta(stripped, name, path, violations);

  const helperImport = /import\s*\{([^}]*)\}\s*from\s*['"]\.\.\/stories\/storyDecorator['"]/.exec(
    stripped,
  );
  let alias = 'story';
  let helperFound = false;
  if (helperImport) {
    for (const entry of helperImport[1].split(',')) {
      const m = /^\s*story(?:\s+as\s+([A-Za-z_$][\w$]*))?\s*$/.exec(entry);
      if (m) {
        helperFound = true;
        alias = m[1] ?? 'story';
      }
    }
  }
  if (!helperFound) violations.push({ path, rule: 'missing-story-helper-import' });

  // Any named export that is not `export const` is not a story.
  for (const m of stripped.matchAll(/^export\s+(?!default\b|const\b)/gm)) {
    void m;
    violations.push({ path, rule: 'non-story-export' });
  }

  const stories = [];
  const seen = new Set();
  const exportRe = /^export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=;]+?)?=\s*/gm;
  for (const m of stripped.matchAll(exportRe)) {
    const storyName = m[1];
    const rhsStart = m.index + m[0].length;
    const callRe = new RegExp(`^${alias}\\s*\\(`);
    const call = callRe.exec(stripped.slice(rhsStart));
    if (!call || seen.has(storyName)) {
      violations.push({ path, rule: 'non-story-export' });
      continue;
    }
    seen.add(storyName);
    const open = rhsStart + call[0].length - 1;
    const scanned = scanBalanced(stripped, open);
    if (!scanned) {
      violations.push({ path, rule: 'non-story-export' });
      continue;
    }
    // One declarator only: `story(...)` then optional as/satisfies
    // then `;` or end of line. A comma means a second export hides
    // in the same statement.
    const tail = stripped.slice(scanned.end);
    if (!/^\s*(?:(?:as|satisfies)\s+[\w$.<>\[\]|& ]+?)?\s*(?:;|\n|$)/.test(tail)) {
      violations.push({ path, rule: 'non-story-export' });
      continue;
    }
    const args = splitTopLevel(scanned.inner);
    const [render, modeArg, directionArg] = args;
    const renderOk =
      render !== undefined &&
      (/^[A-Za-z_$][\w$]*$/.test(render) || render.includes('=>') || /^function\b/.test(render));
    if (!renderOk || args.length > 3) {
      violations.push({ path, rule: 'invalid-story-render' });
      continue;
    }
    let mode = 'light';
    let direction = 'ltr';
    let envKnown = true;
    if (modeArg !== undefined) {
      const value = stringLiteral(modeArg);
      if (value === 'light' || value === 'dark') mode = value;
      else {
        violations.push({ path, rule: 'non-literal-story-env' });
        envKnown = false;
      }
    }
    if (directionArg !== undefined) {
      const value = stringLiteral(directionArg);
      if (value === 'ltr' || value === 'rtl') direction = value;
      else {
        violations.push({ path, rule: 'non-literal-story-env' });
        envKnown = false;
      }
    }
    if (
      envKnown &&
      (storyName.includes('Dark') !== (mode === 'dark') ||
        (storyName.includes('Light') && mode !== 'light') ||
        storyName.includes('Rtl') !== (direction === 'rtl') ||
        (storyName.includes('Ltr') && direction !== 'ltr'))
    ) {
      violations.push({ path, rule: 'story-env-mismatch' });
    }
    stories.push({
      name: storyName,
      mode: envKnown ? mode : null,
      direction: envKnown ? direction : null,
    });
  }

  if (stories.length < 3) violations.push({ path, rule: 'too-few-stories' });
  if (!stories.some((s) => s.mode === 'dark')) {
    violations.push({ path, rule: 'missing-dark-story' });
  }
  if (!stories.some((s) => s.direction === 'rtl')) {
    violations.push({ path, rule: 'missing-rtl-story' });
  }
  return stories.map((s) => s.name);
}

/** Registration: imports + MODULES + EXPECTED, both directions. */
function checkRegistration(specContent, primitives, storyNames, violations) {
  const specPath = `${PRIMITIVES_DIR}/stories.spec.tsx`;
  const stripped = stripComments(specContent ?? '');

  const imports = new Map();
  for (const m of stripped.matchAll(
    /import\s*\*\s*as\s+([A-Za-z_$][\w$]*)\s+from\s*['"]\.\/([A-Za-z0-9]+)\.stories['"]/g,
  )) {
    if (imports.has(m[2])) {
      violations.push({ path: specPath, rule: 'duplicate-render-smoke-registration' });
    }
    imports.set(m[2], m[1]);
  }

  const modules = new Map();
  const modulesDecl = /\bconst\s+MODULES\b[^=;]*=\s*\[/.exec(stripped);
  if (modulesDecl) {
    const open = modulesDecl.index + modulesDecl[0].length - 1;
    const scanned = scanBalanced(stripped, open);
    if (scanned) {
      for (const entry of splitTopLevel(scanned.inner)) {
        const m = /^\[\s*(?:'([^']+)'|"([^"]+)")\s*,\s*([A-Za-z_$][\w$]*)\s*\]$/.exec(entry);
        if (!m) {
          violations.push({ path: specPath, rule: 'unverifiable-render-smoke-registration' });
          continue;
        }
        const name = m[1] ?? m[2];
        if (modules.has(name)) {
          violations.push({ path: specPath, rule: 'duplicate-render-smoke-registration' });
        }
        modules.set(name, m[3]);
      }
    }
  }

  const expected = new Map();
  const expectedDecl = /\bconst\s+EXPECTED\b[^=;]*=\s*\{/.exec(stripped);
  if (expectedDecl) {
    const open = expectedDecl.index + expectedDecl[0].length - 1;
    const scanned = scanBalanced(stripped, open);
    if (scanned) {
      for (const prop of objectProps(scanned.inner)) {
        if (prop.key === null || !prop.value.startsWith('{')) {
          violations.push({ path: specPath, rule: 'unverifiable-render-smoke-registration' });
          continue;
        }
        if (expected.has(prop.key)) {
          violations.push({ path: specPath, rule: 'duplicate-render-smoke-registration' });
        }
        const inner = scanBalanced(prop.value, 0);
        expected.set(prop.key, inner ? objectProps(inner.inner) : []);
      }
    }
  }

  for (const name of primitives) {
    if (!imports.has(name) || !modules.has(name) || !expected.has(name)) {
      violations.push({
        path: `${PRIMITIVES_DIR}/${name}.stories.tsx`,
        rule: 'missing-render-smoke-registration',
      });
      continue;
    }
    if (modules.get(name) !== imports.get(name)) {
      violations.push({ path: specPath, rule: 'registration-alias-mismatch' });
    }
    const pins = expected.get(name);
    const pinnedNames = pins.map((p) => p.key);
    const actual = storyNames.get(name);
    const countsOk = pins.every((p) => /^[1-9]\d*$/.test(p.value));
    if (
      actual !== undefined &&
      (!countsOk ||
        pinnedNames.length !== actual.length ||
        !actual.every((story) => pinnedNames.includes(story)))
    ) {
      violations.push({ path: specPath, rule: 'expected-stories-mismatch' });
    }
  }
  const registered = new Set([...imports.keys(), ...modules.keys(), ...expected.keys()]);
  for (const name of [...registered].sort()) {
    if (!primitives.includes(name)) {
      violations.push({ path: specPath, rule: 'stale-render-smoke-registration' });
    }
  }
}

/**
 * A lowercase helper .ts may export types, ALL_CAPS constants,
 * lowercase functions/hooks and contexts — never a component.
 * Any other PascalCase value export is treated as a component
 * hiding in a .ts file (function, arrow, memo/forwardRef, alias).
 */
function helperExportsComponent(stripped) {
  if (/^export\s+default\b/m.test(stripped)) return true;
  if (/^export\s+(?:function|class)\s+[A-Z]/m.test(stripped)) return true;
  for (const m of stripped.matchAll(
    /^export\s+const\s+([A-Z][A-Za-z0-9]*)\s*(?::[^=;]+?)?=\s*([^\n;]*)/gm,
  )) {
    if (/^[A-Z][A-Z0-9_]*$/.test(m[1])) continue; // ALL_CAPS constant
    if (/^createContext\b/.test(m[2].trim())) continue; // context, not a component
    return true;
  }
  return false;
}

/** Pure: files = [{path, content}] with repo-relative posix paths. */
function findViolations(files) {
  const violations = [];
  const byPath = new Map(files.map((f) => [f.path, f.content]));
  const inPrimitives = files
    .filter((f) => f.path.startsWith(`${PRIMITIVES_DIR}/`))
    .sort((a, b) => a.path.localeCompare(b.path));

  const primitives = [];
  const storyModules = [];
  for (const { path, content } of inPrimitives) {
    const rel = path.slice(PRIMITIVES_DIR.length + 1);
    if (rel === 'stories.spec.tsx' || HELPER_SPEC_RE.test(rel)) {
      continue;
    } else if (PRIMITIVE_RE.test(rel)) {
      const name = rel.replace(/\.tsx$/, '');
      primitives.push(name);
      const stripped = stripComments(content);
      const exportsComponent =
        new RegExp(`^export\\s+(?:function|const|class)\\s+${name}\\b`, 'm').test(stripped) ||
        new RegExp(`^export\\s*\\{[^}]*\\b${name}\\b[^}]*\\}`, 'm').test(stripped);
      if (!exportsComponent) violations.push({ path, rule: 'primitive-export-mismatch' });
    } else if (STORIES_RE.test(rel)) {
      storyModules.push(rel.replace(/\.stories\.tsx$/, ''));
    } else if (PRIMITIVE_SPEC_RE.test(rel)) {
      continue; // orphan check below, once primitives are known
    } else if (HELPER_RE.test(rel) && !helperExportsComponent(stripComments(content))) {
      continue;
    } else {
      violations.push({ path, rule: 'unexpected-primitive-file' });
    }
  }
  primitives.sort();
  storyModules.sort();

  if (primitives.length === 0) {
    violations.push({ path: PRIMITIVES_DIR, rule: 'no-primitives-found' });
    return violations;
  }

  const storyNames = new Map();
  for (const name of primitives) {
    const storiesPath = `${PRIMITIVES_DIR}/${name}.stories.tsx`;
    const content = byPath.get(storiesPath);
    if (content === undefined) {
      violations.push({ path: `${PRIMITIVES_DIR}/${name}.tsx`, rule: 'missing-stories' });
      continue;
    }
    storyNames.set(name, checkStoriesFile(content, name, storiesPath, violations));
  }

  checkRegistration(
    byPath.get(`${PRIMITIVES_DIR}/stories.spec.tsx`),
    primitives,
    storyNames,
    violations,
  );

  for (const name of storyModules) {
    if (!primitives.includes(name)) {
      violations.push({
        path: `${PRIMITIVES_DIR}/${name}.stories.tsx`,
        rule: 'orphan-stories',
      });
    }
  }
  for (const { path } of inPrimitives) {
    const rel = path.slice(PRIMITIVES_DIR.length + 1);
    if (PRIMITIVE_SPEC_RE.test(rel) && !primitives.includes(rel.replace(/\.spec\.tsx$/, ''))) {
      violations.push({ path, rule: 'unexpected-primitive-file' });
    }
  }
  return violations;
}

function collectFiles(baseDir = root) {
  const dir = join(baseDir, PRIMITIVES_DIR);
  // Recursive and unfiltered, no try/catch: a missing primitives dir
  // or a nested/hidden file must fail the gate, not pass unseen
  // (same fail-closed rule as checkFileSize).
  const out = [];
  const walk = (current) => {
    for (const name of readdirSync(current).sort()) {
      const full = join(current, name);
      if (statSync(full).isDirectory()) walk(full);
      else {
        out.push({
          path: relative(baseDir, full).split('\\').join('/'),
          content: readFileSync(full, 'utf8'),
        });
      }
    }
  };
  walk(dir);
  return out;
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

module.exports = { findViolations, collectFiles, stripComments };
