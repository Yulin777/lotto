/**
 * Ivan's inline-style budget (#106): an inline `style={{ ... }}` object may hold
 * at most 4 properties, and only for values that really are dynamic (theme
 * colours, animated or computed values). Everything static belongs in a
 * co-located StyleSheet.
 *
 * A count above the budget is reported on the object, so the message points at
 * the exact style that needs moving.
 */
const BUDGET = 4;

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
        if (!node.name || node.name.name !== 'style') return;
        const value = node.value;
        if (!value || value.type !== 'JSXExpressionContainer') return;
        const expression = value.expression;
        if (!expression || expression.type !== 'ObjectExpression') return;
        const count = expression.properties.length;
        if (count <= BUDGET) return;
        context.report({
          node: expression,
          messageId: 'budget',
          data: { count: String(count), budget: String(BUDGET) },
        });
      },
    };
  },
};
