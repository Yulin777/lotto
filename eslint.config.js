const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const noPhysicalDirection = require('./eslint-rules/no-physical-direction');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'node_modules/*', 'playwright-report/*', 'test-results/*', '_bmad/*', '_bmad-output/*'],
  },
  {
    files: ['app/**/*.{ts,tsx}', 'features/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}', 'lib/**/*.{ts,tsx}'],
    plugins: { lotto: { rules: { 'no-physical-direction': noPhysicalDirection } } },
    // The rule reads eslint-disable comments itself so it can require a reason.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' },
        rules: { 'lotto/no-physical-direction': 'error' },
  },
  {
    files: ['**/*.spec.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: { 'lotto/no-physical-direction': 'off' },
  },
  {
    // CI scripts are CommonJS Node programs run by the workflow, not by the app.
    files: ['scripts/**/*.cjs'],
    languageOptions: {
      globals: { __dirname: 'readonly', __filename: 'readonly', require: 'readonly', module: 'readonly', process: 'readonly', console: 'readonly' },
    },
  },
  {
    // Jest setup runs in the test environment; its globals are not Node ones.
    files: ['jest.setup.js', 'jest.setupAfterEnv.js'],
    languageOptions: {
      globals: { jest: 'readonly', require: 'readonly', module: 'readonly', beforeEach: 'readonly', describe: 'readonly', it: 'readonly', expect: 'readonly' },
    },
  },
  {
    // Edge functions are Deno: they import https://esm.sh/... URLs, which the
    // Node resolver behind import/no-unresolved cannot follow.
    files: ['supabase/functions/**/*.ts'],
    rules: { 'import/no-unresolved': 'off' },
  },
]);
