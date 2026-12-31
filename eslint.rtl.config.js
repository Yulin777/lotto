// Lint used by `npm run lint`, the pre-commit hook and CI: the RTL physical-direction rule.
// The full eslint-config-expo ruleset reports pre-existing errors unrelated to this rule,
// so it is not enforced here.
const tsParser = require('@typescript-eslint/parser');
const noPhysicalDirection = require('./eslint-rules/no-physical-direction');

module.exports = [
  { ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**', '_bmad/**', '_bmad-output/**', 'e2e/**', 'eslint-rules/**', 'scripts/**'] },
  {
    files: [
      'app/**/*.{ts,tsx}',
      'features/**/*.{ts,tsx}',
      'components/**/*.{ts,tsx}',
      'lib/**/*.{ts,tsx}',
      // Edge functions are Deno TypeScript. They carry no React Native layout, but
      // they still have to be parsed rather than skipped by location (#100 review).
      'supabase/**/*.{ts,tsx}',
    ],
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { lotto: { rules: { 'no-physical-direction': noPhysicalDirection } } },
    // The rule reads eslint-disable comments itself so it can require a reason.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' },
    rules: { 'lotto/no-physical-direction': 'error' },
  },
  {
    files: ['**/*.spec.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: { 'lotto/no-physical-direction': 'off' },
  },
];
