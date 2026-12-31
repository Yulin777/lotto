'use strict';

// Bans physical left/right style properties that break Hebrew RTL layout.
// Allowed only when an eslint-disable comment for this rule explains why, e.g.
//   // eslint-disable-next-line lotto/no-physical-direction -- forced-LTR pair circles
// Inline config is turned off (linterOptions.noInlineConfig) so this rule reads the
// disable comments itself and can require the explanation.

const BANNED = new Set([
  'marginLeft', 'marginRight', 'paddingLeft', 'paddingRight', 'left', 'right',
  'borderLeftWidth', 'borderRightWidth', 'borderLeftColor', 'borderRightColor',
]);
const RULE = 'lotto/no-physical-direction';

function keyName(node) {
  if (!node || node.computed) return null;
  if (node.key.type === 'Identifier') return node.key.name;
  if (node.key.type === 'Literal') return String(node.key.value);
  return null;
}

function isNonStyleContext(node) {
  let cur = node.parent;
  while (cur) {
    // hitSlop touch areas are symmetric and not layout.
    if (cur.type === 'JSXAttribute' && cur.name && cur.name.name === 'hitSlop') return true;
    if (cur.type === 'Property' && keyName(cur) === 'hitSlop') return true;
    // Translation params, e.g. t('bulk.savedLeft', { left: remaining }).
    if (
      cur.type === 'CallExpression' &&
      cur.callee.type === 'Identifier' &&
      /^(t|translate|translateIn)$/.test(cur.callee.name)
    ) return true;
    cur = cur.parent;
  }
  return false;
}

// The opt-out is this rule's own comment, not an eslint-disable: inline config is
// off (so nothing can silence a rule behind the reviewer's back), and an
// eslint-disable would only make ESLint report "has no effect" on every run
// (#119 review).
const ALLOW = 'rtl-allow';

function parseDisable(comment) {
  const text = comment.value.trim();
  const allow = new RegExp(`^${ALLOW}\\b([\\s\\S]*)$`).exec(text);
  if (allow) {
    const [, rest] = allow;
    return { kind: 'eslint-disable-next-line', applies: true, reason: rest.replace(/^--?/, '').trim() };
  }
  const m = /^(eslint-disable(?:-next-line|-line)?)\b([\s\S]*)$/.exec(text);
  if (!m) return null;
  const [rulesPart, ...reasonParts] = m[2].split('--');
  const rules = rulesPart.split(',').map((s) => s.trim()).filter(Boolean);
  const applies = rules.length === 0 || rules.includes(RULE);
  return { kind: m[1], applies, reason: reasonParts.join('--').trim() };
}

module.exports = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow physical left/right style props unless an explained eslint-disable comment allows them' },
    schema: [],
    messages: {
      banned: "'{{name}}' is a physical direction and breaks RTL. Use start/end, flex gap, or logical props. If intentional (e.g. a forced-LTR row), add '// rtl-allow -- <reason>' on the line above.",
      noReason: "The rtl-allow comment must explain why (add '-- <reason>', e.g. forced-LTR row).",
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;
    const comments = sourceCode.getAllComments();
    const lineDisables = [];
    const blocks = [];
    let open = null;
    for (const c of comments) {
      const d = parseDisable(c);
      if (d && d.kind === 'eslint-disable') open = { from: c.loc.start.line, to: Infinity, ...d };
      if (/^eslint-enable\b/.test(c.value.trim()) && open) {
        open.to = c.loc.start.line;
        blocks.push(open);
        open = null;
      }
      if (d && d.kind !== 'eslint-disable') lineDisables.push({ comment: c, ...d });
    }
    if (open) blocks.push(open);

    function allowance(node) {
      const line = node.loc.start.line;
      const candidates = [];
      for (const d of lineDisables) {
        if (!d.applies) continue;
        const cl = d.comment.loc.start.line;
        if (d.kind === 'eslint-disable-next-line' && cl === line - 1) candidates.push(d);
        if (d.kind === 'eslint-disable-line' && cl === line) candidates.push(d);
      }
      for (const b of blocks) {
        if (b.applies && line >= b.from && line <= b.to) candidates.push(b);
      }
      if (candidates.length === 0) return 'none';
      return candidates.some((d) => d.reason.length > 0) ? 'allowed' : 'noReason';
    }

    function report(node, name) {
      const a = allowance(node);
      if (a === 'allowed') return;
      context.report({ node, messageId: a === 'noReason' ? 'noReason' : 'banned', data: { name, rule: RULE } });
    }

    return {
      Property(node) {
        const name = keyName(node);
        if (!name || !BANNED.has(name)) return;
        if (node.parent.type === 'ObjectPattern') return;
        if (isNonStyleContext(node)) return;
        report(node, name);
      },
      Literal(node) {
        if (typeof node.value !== 'string') return;
        const v = node.value;
        const hasL = /(margin|padding|border)-left\s*:/.test(v);
        const hasR = /(margin|padding|border)-right\s*:/.test(v);
        // Centering with equal auto margins on both sides is direction-neutral.
        const centered = /margin-left\s*:\s*auto/.test(v) && /margin-right\s*:\s*auto/.test(v);
        if ((hasL || hasR) && !centered) report(node, 'margin/padding-left/right');
      },
    };
  },
};
