// The inline-style budget (#106): max 4 properties in an inline style object,
// and only for dynamic values. Runs through `npm run lint:styles`, which is a
// ratchet against scripts/ci/inlineStyleBaseline.json so it can land without
// refactoring every file at once.
const tsParser = require('@typescript-eslint/parser');
const inlineStyleBudget = require('./eslint-rules/inlineStyleBudget');

module.exports = [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'playwright-report/**',
      'test-results/**',
      '_bmad/**',
      '_bmad-output/**',
      'e2e/**',
      'eslint-rules/**',
      'scripts/**',
      'supabase/**',
      'locales/**',
      'docs/**',
    ],
  },
  {
    files: ['app/**/*.{ts,tsx}', 'features/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}', 'lib/**/*.{ts,tsx}', 'design-system/**/*.{ts,tsx}', '.rnstorybook/**/*.{ts,tsx}'],
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { lotto: { rules: { 'inline-style-budget': inlineStyleBudget } } },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' },
    rules: { 'lotto/inline-style-budget': 'error' },
  },
  {
    files: ['{app,features,components,lib,design-system}/**/*.{spec,test}.{ts,tsx}'],
    rules: { 'lotto/inline-style-budget': 'off' },
  },
];
