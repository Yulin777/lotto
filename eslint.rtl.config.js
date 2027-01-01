// Lint used by `npm run lint`, the pre-commit hook and CI: the RTL physical-direction rule.
// The full eslint-config-expo ruleset reports pre-existing errors unrelated to this rule,
// so it is not enforced here.
const tsParser = require('@typescript-eslint/parser');
const noPhysicalDirection = require('./eslint-rules/no-physical-direction');

// Shared by the app block and the e2e/scripts block below so the
// two halves of the DS-9 lucide ban cannot drift.
const restrictedLucideImports = [
  { group: ['lucide-react-native', 'lucide-react-native/*'], message: 'Import icons via the curated icons.* set from @/design-system (D3, DS-9)' },
];
const restrictedDsImports = [
  { group: ['@/design-system/*'], message: 'Deep design-system imports are banned; import from @/design-system (barrel)' },
  ...restrictedLucideImports,
];

module.exports = [
  // e2e/** and scripts/** are NOT globally ignored: the separate
  // lucide block below covers them (DS-9 review R1); the
  // deep-import block still ignores them (tooling exemption).
  // The RTL block's file list still scopes that rule to app code.
  { ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**', '_bmad/**', '_bmad-output/**', 'eslint-rules/**'] },
  {
    files: [
      'app/**/*.{ts,tsx}',
      'features/**/*.{ts,tsx}',
      'components/**/*.{ts,tsx}',
      'lib/**/*.{ts,tsx}',
      'design-system/**/*.{ts,tsx,js,jsx}',
      // Storybook config (DS-4): dev-only, but held to the same RTL rule.
      '.rnstorybook/**/*.{ts,tsx}',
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
      'no-restricted-syntax': ['error',
        { selector: "ImportExpression[source.type!='Literal']", message: 'Dynamic import specifiers cannot be proven boundary-safe in design-system' },
        { selector: "CallExpression[callee.name='require'][arguments.0.type!='Literal']", message: 'Dynamic require specifiers cannot be proven boundary-safe in design-system' },
      ],
    },
  },
  {
    files: ['design-system/**/*.{ts,tsx,js,jsx}'],
    ignores: ['design-system/icons.ts', 'design-system/primitives/Screen.tsx', 'design-system/primitives/SliderTrack.tsx', 'design-system/primitives/Toggle.tsx', 'design-system/**/*.spec.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['@/*', '@react-navigation/*', 'expo*', 'zustand*'], message: 'design-system must not import app code or app dependencies; see design-system/README.md' },
        { group: ['lucide-react-native'], message: 'Import icons via the curated set in design-system/icons.ts (D3)' },
        { group: ['react-native-safe-area-context'], message: 'Safe-area is owned by design-system Screen (DS-3)' },
        { group: ['react-native-gesture-handler', 'react-native-reanimated'], message: 'Gesture/reanimated are owned by the adopted slider files (DS-8); see design-system/README.md' },
      ] }],
    },
  },
  {
    files: ['design-system/primitives/Screen.tsx'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['@/*', '@react-navigation/*', 'expo*', 'zustand*', 'lucide-react-native'], message: 'Screen may import safe-area-context only; see design-system/README.md' },
      ] }],
    },
  },
  {
    // DS-8 adopted slider files: gesture-handler only in SliderTrack,
    // reanimated only in SliderTrack/Toggle (mirrors checkDsBoundary).
    files: ['design-system/primitives/SliderTrack.tsx'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['@/*', '@react-navigation/*', 'expo*', 'zustand*', 'lucide-react-native', 'react-native-safe-area-context'], message: 'SliderTrack may import gesture-handler/reanimated only; see design-system/README.md' },
      ] }],
    },
  },
  {
    files: ['design-system/primitives/Toggle.tsx'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['@/*', '@react-navigation/*', 'expo*', 'zustand*', 'lucide-react-native', 'react-native-safe-area-context', 'react-native-gesture-handler'], message: 'Toggle may import reanimated only; see design-system/README.md' },
      ] }],
    },
  },
  {
    // App code imports the DS only via the barrel (DS-1), and glyphs
    // only via the curated icons.* re-export (DS-9, #217; D3): direct
    // lucide-react-native imports outside design-system/icons.ts are
    // banned, specs included. scripts/ci/checkDsBoundary.cjs mirrors
    // this for require()/relative/node_modules-path forms ESLint
    // patterns cannot see.
    files: ['**/*.{ts,tsx,js,jsx,mjs,cjs}'],
    ignores: ['design-system/**', 'scripts/**', 'e2e/**', 'node_modules/**', 'dist/**'],
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      'no-restricted-imports': ['error', { patterns: restrictedDsImports }],
    },
  },
  {
    // The lucide ban also covers e2e/ and scripts/ (DS-9 review
    // R1): tooling has no glyph business either, and fixture
    // strings naming the package are not imports. (The deep-import
    // ban keeps its tooling exemption, mirroring the checker.)
    // Separate
    // block because scripts/ specs carry eslint-disable comments
    // for @typescript-eslint/no-require-imports, a rule of the full
    // config this config does not run: the stub below only makes
    // the name known so those disables are not unknown-rule
    // errors; it is never enabled and never reports.
    files: ['e2e/**/*.{ts,tsx,js,jsx,mjs,cjs}', 'scripts/**/*.{ts,tsx,js,jsx,mjs,cjs}'],
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    plugins: {
      '@typescript-eslint': {
        rules: { 'no-require-imports': { create: () => ({}) } },
      },
    },
    rules: {
      'no-restricted-imports': ['error', { patterns: restrictedLucideImports }],
    },
  },
  {
    files: ['**/*.spec.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: { 'lotto/no-physical-direction': 'off' },
  },
];
