/**
 * Ivan's inline-style budget (#106): an inline style object may hold at most 4
 * properties, and only for values that really are dynamic (theme colours,
 * animated or computed values). Everything static belongs in a co-located
 * StyleSheet.
 *
 * React Native's idiomatic forms are all counted, not only a bare
 * `style={{ ... }}`: the array form (`style={[styles.card, { ... }]}`), a
 * ternary or `&&`, a spread inside the object, and the style props that are not
 * called `style` (`contentContainerStyle`, `textStyle`, ...). Counting only the
 * literal form would let the array form pass and would undercount the debt the
 * baseline is supposed to track (#106 review).
 *
 * A count above the budget is reported on the style expression, so the message
 * points at the exact style that needs moving.
 *
 * Pressable's function form (`style={({ pressed }) => [...]}`) is counted by
 * what the function returns: leaving it uncounted let a 9-property dynamic
 * style evade the budget entirely (DS-2 review, #229). Returns nested in
 * if/try/switch blocks count too, and a same-function variable return
 * (`const s = {...}; return s;`) resolves to its initializer(s) — both
 * shapes probe-evaded the first version of this counting (#229 round 2).
 * A reference the rule cannot resolve (a prop, `styles.card`, a call) is
 * still not guessed at.
 */
const BUDGET = 4;

/** `style` and every prop that carries a style, such as `contentContainerStyle`. */
function isStyleAttribute(name) {
  if (typeof name !== 'string') return false;
  return name === 'style' || /Style$/.test(name);
}

/**
 * Collect, without crossing into a nested function, every return argument
 * and every same-function variable binding (declaration or assignment) in
 * a style function body. Bindings map name -> initializer nodes; a name
 * bound in several branches keeps all of them and counts as the largest,
 * so `let s; if (x) s = {9 props}; return s;` cannot hide behind the
 * small branch.
 */
function collectFunctionBody(node, returns, bindings) {
  if (!node || typeof node.type !== 'string') return;
  if (node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression') return;
  if (node.type === 'ReturnStatement' && node.argument) returns.push(node.argument);
  if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.init) {
    const list = bindings.get(node.id.name) ?? [];
    list.push(node.init);
    bindings.set(node.id.name, list);
  }
  if (
    node.type === 'AssignmentExpression' &&
    node.left.type === 'Identifier' &&
    node.operator === '='
  ) {
    const list = bindings.get(node.left.name) ?? [];
    list.push(node.right);
    bindings.set(node.left.name, list);
  }
  for (const key of Object.keys(node)) {
    if (key === 'parent') continue;
    const child = node[key];
    if (Array.isArray(child)) {
      for (const item of child) collectFunctionBody(item, returns, bindings);
    } else if (child && typeof child.type === 'string') {
      collectFunctionBody(child, returns, bindings);
    }
  }
}

/**
 * How many properties a style expression contributes, or null when its size is
 * not visible statically (an identifier, a call, a member expression).
 * `bindings`/`seen` resolve same-function variable references inside a
 * style function; `seen` stops `const a = b; const b = a;` cycles.
 */
function countProperties(node, bindings, seen = new Set()) {
  if (!node) return null;
  switch (node.type) {
    case 'ObjectExpression': {
      // A spread's size is not visible statically, so it is over budget by
      // itself (#106 review): counting it as one property let
      // style={{ ...anything }} pass unseen.
      let total = 0;
      for (const prop of node.properties) {
        total += prop.type === 'SpreadElement' || prop.type === 'ExperimentalSpreadProperty' ? BUDGET + 1 : 1;
      }
      return total;
    }
    // Type wrappers do not change the object: unwrap them (#106 review).
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
      return countProperties(node.expression, bindings, seen);
    case 'Identifier': {
      const inits = bindings?.get(node.name);
      if (!inits || seen.has(node.name)) return null;
      const nextSeen = new Set(seen).add(node.name);
      let max = null;
      for (const init of inits) {
        const count = countProperties(init, bindings, nextSeen);
        if (count !== null) max = Math.max(max ?? 0, count);
      }
      return max;
    }
    case 'ArrayExpression': {
      let total = 0;
      for (const element of node.elements) {
        const count = countProperties(element, bindings, seen);
        if (count !== null) total += count;
      }
      return total;
    }
    // Only one branch renders, so the budget applies to the larger one.
    case 'ConditionalExpression': {
      const a = countProperties(node.consequent, bindings, seen);
      const b = countProperties(node.alternate, bindings, seen);
      if (a === null && b === null) return null;
      return Math.max(a ?? 0, b ?? 0);
    }
    case 'LogicalExpression': {
      const a = countProperties(node.left, bindings, seen);
      const b = countProperties(node.right, bindings, seen);
      if (a === null && b === null) return null;
      return Math.max(a ?? 0, b ?? 0);
    }
    case 'ArrowFunctionExpression':
    case 'FunctionExpression': {
      if (node.body.type !== 'BlockStatement') return countProperties(node.body, bindings, seen);
      const returns = [];
      const bindings2 = new Map();
      collectFunctionBody(node.body, returns, bindings2);
      let max = null;
      for (const argument of returns) {
        const count = countProperties(argument, bindings2);
        if (count !== null) max = Math.max(max ?? 0, count);
      }
      return max;
    }
    default:
      return null;
  }
}

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Limit inline style objects to a small number of dynamic properties',
    },
    schema: [],
    messages: {
      budget: 'Inline style has {{count}} properties (budget {{budget}}). Move it to a co-located StyleSheet.',
    },
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (!node.name || !isStyleAttribute(node.name.name)) return;
        const value = node.value;
        if (!value || value.type !== 'JSXExpressionContainer') return;
        const count = countProperties(value.expression);
        if (count === null || count <= BUDGET) return;
        context.report({
          node: value.expression,
          messageId: 'budget',
          data: { count: String(count), budget: String(BUDGET) },
        });
      },
    };
  },
};
