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
  {
    // Reanimated worklets (#95). These two files are gesture and slider code whose
    // bodies run on the UI thread: `'worklet'` functions and the callbacks they pass
    // to gesture handlers write shared values and mutate refs by design, which is the
    // only way Reanimated's model works. The compiler's immutability and refs rules
    // read those writes as render-phase mutations because they cannot see the worklet
    // boundary, so they are off for exactly these files and no others.
    //
    // An inline `eslint-disable` is not an option here: `linterOptions.noInlineConfig`
    // is on for the app, so a disable comment in a source file does nothing and only
    // shows up as an unused directive.
    files: [
      'features/sets/components/customSlider.tsx',
      'features/sets/components/swipeCardGesture.ts',
    ],
    rules: {
      'react-hooks/immutability': 'off',
      'react-hooks/refs': 'off',
    },
  },
]);
