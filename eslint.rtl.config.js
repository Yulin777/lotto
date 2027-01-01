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
      'design-system/**/*.{ts,tsx,js,jsx}',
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
    // DS boundary (DS-1, #209): DS imports only react/react-native/itself;
    // lucide only via design-system/icons.ts. Relative escapes are caught by
    // scripts/ci/checkDsBoundary.cjs (npm run lint:ds-boundary).
    files: ['design-system/**/*.{ts,tsx,js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['@/*', '@react-navigation/*', 'expo*', 'zustand*'], message: 'design-system must not import app code or app dependencies; see design-system/README.md' },
      ] }],
    },
  },
  {
    files: ['design-system/**/*.{ts,tsx,js,jsx}'],
    ignores: ['design-system/icons.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['@/*', '@react-navigation/*', 'expo*', 'zustand*'], message: 'design-system must not import app code or app dependencies; see design-system/README.md' },
        { group: ['lucide-react-native'], message: 'Import icons via the curated set in design-system/icons.ts (D3)' },
      ] }],
    },
  },
  {
    // App code imports the DS only via the barrel (DS-1).
    files: ['app/**/*.{ts,tsx,js,jsx}', 'features/**/*.{ts,tsx,js,jsx}', 'components/**/*.{ts,tsx,js,jsx}', 'lib/**/*.{ts,tsx,js,jsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['@/design-system/*'], message: 'Deep design-system imports are banned; import from @/design-system (barrel)' },
      ] }],
    },
  },
  {
    files: ['**/*.spec.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: { 'lotto/no-physical-direction': 'off' },
  },
];
