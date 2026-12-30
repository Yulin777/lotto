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
]);
