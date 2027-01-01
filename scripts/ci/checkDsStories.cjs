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
//     title 'Primitives/<Name>' and component <Name>, where <Name>
//     is the named import from the sibling './<Name>' module (not
//     an alias of another primitive). A nested object before title
//     does not false-positive.
//  3. Every named export is a real story: `export const X =
//     story(render, mode?, direction?)` with `story` imported from
//     ../stories/storyDecorator, mode/direction string literals,
//     and the name honest about its cell (Dark in the name iff
//     mode 'dark', Rtl iff direction 'rtl', likewise Light/Ltr).
//     At least 3 stories, at least one actually dark, one actually
//     RTL — by the arguments passed, not the export names. The
//     stories file must also render the primitive itself (<Name
//     JSX or createElement(Name)), so story(() => null) cannot
//     satisfy the definition of done.
//  4. Registration is checked in all three places, both
//     directions: stories.spec.tsx namespace-imports every
//     Name.stories, lists every primitive in MODULES with the
//     imported alias, and pins every primitive in EXPECTED with
//     exactly its story export names and positive node counts.
//     Extra/stale entries fail too. Pinned node counts must be at
//     least 2 (decorator canvas + at least one rendered host node),
//     so an empty render cannot be pinned as coverage. (The
//     render-smoke spec itself then proves the pinned names are
//     the module's real exports and renders each one, so a fake
//     export cannot survive Jest either.)
//  5. No orphan stories file without its primitive.
//
// Structural matching runs on a same-length "structural" view of
// the source with comments and string/template/regex literal
// contents blanked (delimiters kept), so fake imports, exports,
// meta or registration written inside a comment or literal match
// nothing (review rounds 1-2). Literal values that must be read
// (title, mode, specifiers, MODULES names) are read from the
// comment-stripped original at the same offsets. The blanker is
// not a JSX parser (review round 3): it special-cases only JSX
// closing tags (</Ident>, </>), whose slash must not open a regex
// and blank the rest of the line. Other JSX text is not tracked,
// so a /* or an unmatched backtick written as JSX text still
// desyncs the blanker and blanks what follows (fail-closed for
// the stories gate, confusing errors), and require(p) written as
// JSX text false-positives in the boundary gate. A comma or
// unbalanced bracket written as JSX text in an inline render
// (<Chip>Hello, world</Chip>, <Chip>Hi )</Chip>) is likewise
// rejected by the structural scanners, which cannot tell JSX
// text from argument syntax. That is an explicit accept: telling JSX text apart from generics,
// comparisons and tagged templates needs a real parser, and a
// wrong guess could hide real code from the boundary gate.
// Write such text as {'/*'} / {'`'} / {'Hi )'} expression
// containers, or hoist the render to an AllVariants identifier
// (the house style, where JSX text is never scanned as arguments).
// An apostrophe in JSX text (Don't) is not in this accept: the
// blanker and the scanners both treat a quote as a string
// delimiter only where a value can start (review round 4).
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

const STRING_KEYWORDS =
  /(?:^|[^A-Za-z0-9_$])(?:return|typeof|case|delete|void|in|of|new|instanceof|yield|await|do|else|throw|from|import|export|default|get|set|static|async)$/;
const REGEX_KEYWORDS =
  /(?:^|[^A-Za-z0-9_$])(?:return|typeof|case|delete|void|in|of|new|instanceof|yield|await|do|else|throw|default)$/;

/**
 * Can a string literal start at src[index]? Only where a value
 * can start: after an operator/opening punctuator or a keyword
 * like from/return. An apostrophe in JSX text (Don't) follows a
 * letter, so it is not a string delimiter. Shared by the blanker
 * and the structural scanners below so the two cannot drift
 * (review round 4: the scanners reintroduced unconditional
 * quote-skipping and rejected inline Don't stories the blanker
 * had left intact).
 */
function stringCanStartAt(src, index) {
  let prev = '';
  for (let j = index - 1; j >= 0; j -= 1) {
    if (!/\s/.test(src[j])) {
      prev = src.slice(Math.max(0, j - 11), j + 1);
      break;
    }
  }
  // A string may follow `)`/`}`/`.` (control-flow body, spread);
  // a regex may not — after those, `/` is division.
  return (
    prev === '' ||
    STRING_KEYWORDS.test(prev) ||
    '(,=:[!&|?;{}+-*%<>^~/.)'.includes(prev.slice(-1))
  );
}

/**
 * Same-length view of src with comments blanked. With
 * blankLiterals, string/template/regex literal contents are
 * blanked too (delimiters and ${...} expressions kept), so
 * structural regexes can only match real code — never text
 * inside a comment or literal. Newlines are preserved, so line
 * anchors and offsets still line up with the original.
 *
 * A quote only opens a string where a value can start (after an
 * operator/opening punctuator or a keyword like from/return);
 * an apostrophe in JSX text (Don't) is not a string delimiter.
 */
function blankSource(src, blankLiterals) {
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
  const stringCanStart = () => stringCanStartAt(src, i);
  const regexCanStart = () => {
    const prev = prevSignificant();
    return (
      prev === '' ||
      REGEX_KEYWORDS.test(prev) ||
      '(,=:[!&|?;{}+-*%<>^~'.includes(prev.slice(-1))
    );
  };
  // A JSX closing tag (</Ident>, </Foo.Bar>, </>) is never a
  // comparison-plus-regex start: `<` is a regex-start context, so
  // without this the slash of </Chip> opens a "regex" that blanks
  // the rest of the line — rejecting honest one-line stories
  // (story(() => <Chip>Hi</Chip>, 'dark')) and hiding same-line
  // code after the tag from the boundary gate (review round 3).
  // The trade: a regex literal whose pattern is exactly Ident>
  // right after a `<` (a </Chip>foo/) is no longer blanked as a
  // regex; that is not plausible code.
  const jsxClosingTag = /(?:[A-Za-z_$][\w$-]*(?:\.[A-Za-z_$][\w$-]*)*(?::[A-Za-z_$][\w$-]*)?\s*)?>/y;
  const isJsxClosingTagSlash = () => {
    if (src[i - 1] !== '<') return false;
    jsxClosingTag.lastIndex = i + 1;
    return jsxClosingTag.test(src);
  };
  while (i < src.length) {
    const frame = stack[stack.length - 1];
    const ch = src[i];
    const next = src[i + 1] ?? '';
    if (frame.kind === 'template') {
      if (ch === '\\') {
        if (blankLiterals) blank(i, i + 2);
        i += 2;
      } else if (ch === '`') {
        stack.pop();
        i += 1;
      } else if (ch === '$' && next === '{') {
        stack.push({ kind: 'code', braceDepth: 0, templateExpr: true });
        i += 2;
      } else {
        if (blankLiterals) blank(i, i + 1);
        i += 1;
      }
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
    } else if ((ch === "'" || ch === '"') && stringCanStart()) {
      const start = i;
      i += 1;
      while (i < src.length && src[i] !== ch && src[i] !== '\n') {
        if (src[i] === '\\') i += 1;
        i += 1;
      }
      if (blankLiterals) blank(start + 1, i);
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
      // value cannot end. Copy regexes verbatim (or blank their
      // contents) so a // inside one is not mistaken for a comment.
      if (regexCanStart() && !isJsxClosingTagSlash()) {
        const start = i;
        i += 1;
        let inClass = false;
        while (i < src.length && src[i] !== '\n') {
          if (src[i] === '\\') i += 1;
          else if (src[i] === '[') inClass = true;
          else if (src[i] === ']') inClass = false;
          else if (src[i] === '/' && !inClass) break;
          i += 1;
        }
        if (blankLiterals) blank(start + 1, i);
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

/** Comments blanked, literal contents preserved (for reading values). */
function stripComments(src) {
  return blankSource(src, false);
}

/** Comments and literal contents blanked (for structural matching). */
function structuralSource(src) {
  return blankSource(src, true);
}

/**
 * Given structural src and the index of an opening bracket,
 * return { inner, innerStart, end } where end is just past the
 * matching close, or null if unbalanced. Literal contents are
 * already blanked, so brackets inside literals cannot unbalance
 * the scan; the template ${...} handling covers the expressions
 * the blanking deliberately keeps.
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
    } else if ((ch === "'" || ch === '"') && stringCanStartAt(src, i)) {
      // Only where a value can start: an apostrophe in JSX text
      // (Don't) is ordinary text, not a string delimiter, and
      // must not swallow the closing bracket / env arguments
      // that follow it (review round 4).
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
      if (stack.length === 0) {
        return { inner: src.slice(openIndex + 1, i), innerStart: openIndex + 1, end: i + 1 };
      }
    }
    i += 1;
  }
  return null;
}

/**
 * Split structural inner on commas at bracket depth 0. Returns
 * [{ text, start }] with start offset into inner, so callers can
 * read the unblanked original at the same offsets. Commas inside
 * literals are already blanked and cannot split.
 */
function splitTopLevelParts(inner) {
  const raw = [];
  let depth = 0;
  let start = 0;
  let i = 0;
  while (i < inner.length) {
    const ch = inner[i];
    if (((ch === "'" || ch === '"') && stringCanStartAt(inner, i)) || ch === '`') {
      // Same value-start gate as scanBalanced: a JSX-text
      // apostrophe (Don't) must not swallow the comma before
      // the 'dark'/'rtl' arguments (review round 4). At the
      // start of inner a value can start (inner follows an
      // opening bracket), so a leading quoted key/arg still
      // skips as a literal.
      i += 1;
      while (i < inner.length && inner[i] !== ch) {
        if (inner[i] === '\\') i += 1;
        i += 1;
      }
    } else if ('([{'.includes(ch)) depth += 1;
    else if (')]}'.includes(ch)) depth -= 1;
    else if (ch === ',' && depth === 0) {
      raw.push({ text: inner.slice(start, i), start });
      start = i + 1;
    }
    i += 1;
  }
  raw.push({ text: inner.slice(start), start });
  return raw
    .map((part) => {
      const leading = part.text.length - part.text.trimStart().length;
      return { text: part.text.trim(), start: part.start + leading };
    })
    .filter((part, idx, all) => part.text !== '' || idx < all.length - 1);
}

/** Value of a plain string literal, or null for anything else. */
function stringLiteral(text) {
  const m = /^'([^'\\]*)'$/.exec(text) ?? /^"([^"\\]*)"$/.exec(text);
  return m ? m[1] : null;
}

/**
 * Top-level properties of an object-literal body as
 * [{ key, value, origValue }]: structure from the blanked inner,
 * key/origValue from the same-length unblanked origInner (quoted
 * keys and literal values are blank in the structural view).
 * Spread/computed/shorthand entries get key null (unverifiable).
 */
function objectProps(inner, origInner = inner) {
  return splitTopLevelParts(inner).map((part) => {
    const origPart = origInner.slice(part.start, part.start + part.text.length);
    const m = /^(?:'([^']+)'|"([^"]+)"|([A-Za-z_$][\w$]*))\s*:\s*([\s\S]+)$/.exec(part.text);
    if (!m) return { key: null, value: part.text, origValue: origPart };
    const orig = /^(?:'([^']+)'|"([^"]+)"|([A-Za-z_$][\w$]*))\s*:\s*([\s\S]+)$/.exec(origPart);
    return {
      key: orig ? (orig[1] ?? orig[2] ?? orig[3]) : null,
      value: m[4].trim(),
      origValue: orig ? orig[4].trim() : m[4].trim(),
    };
  });
}

/**
 * Named imports as [{ entries, spec }]: structure matched on the
 * blanked view (an import written inside a string/template
 * matches nothing), specifier read from the original at the
 * same offsets (it is blank in the structural view).
 */
function namedImports(structural, stripped) {
  const imports = [];
  for (const m of structural.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*(['"])([^'"]*)\2/g)) {
    const specStart = m.index + m[0].length - m[3].length - 1;
    imports.push({
      entries: m[1].split(','),
      spec: stripped.slice(specStart, specStart + m[3].length),
    });
  }
  return imports;
}

function checkMeta(structural, stripped, name, path, violations) {
  const defaults = [...structural.matchAll(/\bexport\s+default\b/g)];
  let scanned = null;
  if (defaults.length === 1) {
    const afterDefault = defaults[0].index + defaults[0][0].length;
    const rest = structural.slice(afterDefault);
    const restStart = afterDefault + (rest.length - rest.trimStart().length);
    if (structural[restStart] === '{') {
      scanned = scanBalanced(structural, restStart);
    } else {
      const ident = /^([A-Za-z_$][\w$]*)\s*(?:as\s+const\s*)?(?:;|\n|$)/.exec(rest.trimStart());
      if (ident) {
        const decl = new RegExp(`\\bconst\\s+${ident[1]}\\b\\s*(?::[^=;]+?)?=\\s*\\{`).exec(
          structural,
        );
        if (decl) {
          scanned = scanBalanced(structural, decl.index + decl[0].length - 1);
        }
      }
    }
  }
  if (scanned === null) {
    violations.push({ path, rule: 'missing-csf-title' });
    return;
  }
  const origInner = stripped.slice(scanned.innerStart, scanned.innerStart + scanned.inner.length);
  const props = objectProps(scanned.inner, origInner);
  const title = props.find((p) => p.key === 'title');
  const titleValue = title ? stringLiteral(title.origValue) : null;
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
  const structural = structuralSource(content);
  checkMeta(structural, stripped, name, path, violations);

  const imports = namedImports(structural, stripped);
  let alias = 'story';
  let helperFound = false;
  for (const imp of imports) {
    if (imp.spec !== '../stories/storyDecorator') continue;
    for (const entry of imp.entries) {
      const m = /^\s*story(?:\s+as\s+([A-Za-z_$][\w$]*))?\s*$/.exec(entry);
      if (m) {
        helperFound = true;
        alias = m[1] ?? 'story';
      }
    }
  }
  if (!helperFound) violations.push({ path, rule: 'missing-story-helper-import' });

  // The meta component identifier must be the primitive itself:
  // a named (not type-only, not aliased) import from './<Name>'.
  // `import { Button as Chip }` + `component: Chip` in
  // Chip.stories.tsx renders Button under Chip's title.
  const primitiveImported = imports.some(
    (imp) =>
      imp.spec === `./${name}` &&
      imp.entries.some((entry) => new RegExp(`^\\s*${name}\\s*$`).test(entry)),
  );
  if (!primitiveImported) {
    violations.push({ path, rule: 'primitive-import-mismatch' });
  }

  // The stories must render the primitive, not just name it:
  // <Name JSX or createElement(Name) in real code (the structural
  // view, so a mention inside a string/comment does not count).
  const rendersPrimitive = new RegExp(
    `<${name}(?=[\\s/>])|\\bcreateElement\\s*\\(\\s*${name}\\b`,
  ).test(structural);
  if (!rendersPrimitive) {
    violations.push({ path, rule: 'primitive-not-rendered' });
  }

  // Any named export that is not `export const` is not a story.
  for (const m of structural.matchAll(/^export\s+(?!default\b|const\b)/gm)) {
    void m;
    violations.push({ path, rule: 'non-story-export' });
  }

  const stories = [];
  const seen = new Set();
  const exportRe = /^export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=;]+?)?=\s*/gm;
  for (const m of structural.matchAll(exportRe)) {
    const storyName = m[1];
    const rhsStart = m.index + m[0].length;
    const callRe = new RegExp(`^${alias}\\s*\\(`);
    const call = callRe.exec(structural.slice(rhsStart));
    if (!call || seen.has(storyName)) {
      violations.push({ path, rule: 'non-story-export' });
      continue;
    }
    seen.add(storyName);
    const open = rhsStart + call[0].length - 1;
    const scanned = scanBalanced(structural, open);
    if (!scanned) {
      violations.push({ path, rule: 'non-story-export' });
      continue;
    }
    // One declarator only: `story(...)` then optional as/satisfies
    // then `;` or end of line. A comma means a second export hides
    // in the same statement.
    const tail = structural.slice(scanned.end);
    if (!/^\s*(?:(?:as|satisfies)\s+[\w$.<>\[\]|& ]+?)?\s*(?:;|\n|$)/.test(tail)) {
      violations.push({ path, rule: 'non-story-export' });
      continue;
    }
    const argParts = splitTopLevelParts(scanned.inner);
    const args = argParts.map((part) => part.text);
    // Mode/direction values are blank in the structural view;
    // read them from the original at the same offsets.
    const origArg = (part) =>
      part === undefined
        ? undefined
        : stripped.slice(
            scanned.innerStart + part.start,
            scanned.innerStart + part.start + part.text.length,
          );
    const [render] = args;
    const modeArg = origArg(argParts[1]);
    const directionArg = origArg(argParts[2]);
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
  const structural = structuralSource(specContent ?? '');

  const imports = new Map();
  for (const m of structural.matchAll(
    /\bimport\s*\*\s*as\s+([A-Za-z_$][\w$]*)\s+from\s*(['"])([^'"]*)\2/g,
  )) {
    const specStart = m.index + m[0].length - m[3].length - 1;
    const spec = stripped.slice(specStart, specStart + m[3].length);
    const target = /^\.\/([A-Za-z0-9]+)\.stories$/.exec(spec);
    if (!target) continue;
    if (imports.has(target[1])) {
      violations.push({ path: specPath, rule: 'duplicate-render-smoke-registration' });
    }
    imports.set(target[1], m[1]);
  }

  const modules = new Map();
  const modulesDecl = /\bconst\s+MODULES\b[^=;]*=\s*\[/.exec(structural);
  if (modulesDecl) {
    const open = modulesDecl.index + modulesDecl[0].length - 1;
    const scanned = scanBalanced(structural, open);
    if (scanned) {
      for (const part of splitTopLevelParts(scanned.inner)) {
        const m = /^\[\s*(['"])[^'"]*\1\s*,\s*([A-Za-z_$][\w$]*)\s*\]$/.exec(part.text);
        const origEntry = stripped.slice(
          scanned.innerStart + part.start,
          scanned.innerStart + part.start + part.text.length,
        );
        const orig = /^\[\s*(?:'([^']+)'|"([^"]+)")\s*,/.exec(origEntry);
        if (!m || !orig) {
          violations.push({ path: specPath, rule: 'unverifiable-render-smoke-registration' });
          continue;
        }
        const name = orig[1] ?? orig[2];
        if (modules.has(name)) {
          violations.push({ path: specPath, rule: 'duplicate-render-smoke-registration' });
        }
        modules.set(name, m[2]);
      }
    }
  }

  const expected = new Map();
  const expectedDecl = /\bconst\s+EXPECTED\b[^=;]*=\s*\{/.exec(structural);
  if (expectedDecl) {
    const open = expectedDecl.index + expectedDecl[0].length - 1;
    const scanned = scanBalanced(structural, open);
    if (scanned) {
      const origInner = stripped.slice(
        scanned.innerStart,
        scanned.innerStart + scanned.inner.length,
      );
      for (const prop of objectProps(scanned.inner, origInner)) {
        if (prop.key === null || !prop.value.startsWith('{')) {
          violations.push({ path: specPath, rule: 'unverifiable-render-smoke-registration' });
          continue;
        }
        if (expected.has(prop.key)) {
          violations.push({ path: specPath, rule: 'duplicate-render-smoke-registration' });
        }
        const inner = scanBalanced(prop.value, 0);
        expected.set(
          prop.key,
          inner
            ? objectProps(
                inner.inner,
                prop.origValue.slice(inner.innerStart, inner.innerStart + inner.inner.length),
              )
            : [],
        );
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
    // >= 2: decorator canvas plus at least one rendered host
    // node; a pin of 1 is an empty render wearing coverage.
    const countsOk = pins.every((p) => /^(?:[2-9]|\d{2,})$/.test(p.value));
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
function helperExportsComponent(structural) {
  if (/^export\s+default\b/m.test(structural)) return true;
  if (/^export\s+(?:function|class)\s+[A-Z]/m.test(structural)) return true;
  for (const m of structural.matchAll(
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
      const structural = structuralSource(content);
      const exportsComponent =
        new RegExp(`^export\\s+(?:function|const|class)\\s+${name}\\b`, 'm').test(structural) ||
        new RegExp(`^export\\s*\\{[^}]*\\b${name}\\b[^}]*\\}`, 'm').test(structural);
      if (!exportsComponent) violations.push({ path, rule: 'primitive-export-mismatch' });
    } else if (STORIES_RE.test(rel)) {
      storyModules.push(rel.replace(/\.stories\.tsx$/, ''));
    } else if (PRIMITIVE_SPEC_RE.test(rel)) {
      continue; // orphan check below, once primitives are known
    } else if (HELPER_RE.test(rel) && !helperExportsComponent(structuralSource(content))) {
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

module.exports = { findViolations, collectFiles, stripComments, structuralSource };
