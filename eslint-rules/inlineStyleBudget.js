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
 */
const BUDGET = 4;

/** `style` and every prop that carries a style, such as `contentContainerStyle`. */
function isStyleAttribute(name) {
  if (typeof name !== 'string') return false;
  return name === 'style' || /Style$/.test(name);
}

/**
 * How many properties a style expression contributes, or null when its size is
 * not visible statically (an identifier, a call, a member expression).
 */
function countProperties(node) {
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
      return countProperties(node.expression);
    case 'ArrayExpression': {
      let total = 0;
      for (const element of node.elements) {
        const count = countProperties(element);
        if (count !== null) total += count;
      }
      return total;
    }
    // Only one branch renders, so the budget applies to the larger one.
    case 'ConditionalExpression': {
      const a = countProperties(node.consequent);
      const b = countProperties(node.alternate);
      if (a === null && b === null) return null;
      return Math.max(a ?? 0, b ?? 0);
    }
    case 'LogicalExpression': {
      const a = countProperties(node.left);
      const b = countProperties(node.right);
      if (a === null && b === null) return null;
      return Math.max(a ?? 0, b ?? 0);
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
