/**
 * Positive controls for the DS-usage ratchet (DS-9, #217): every rule
 * is proven against a fixture that must fail, plus the real migrated
 * files must pass. A guard that cannot fail is not a guard.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { MIGRATED_FILES, findViolations, collectFiles, loadBaseline } = require('./checkDsUsage.cjs');

const MIGRATED = 'app/modal/upgrade.tsx';
const clean = "import { Text } from '@/design-system';\nexport const A = () => <Text>hi</Text>;";
const withMigrated = (content: string) =>
  MIGRATED_FILES.map((path: string) => ({
    path,
    content: path === MIGRATED ? content : clean,
  }));

describe('checkDsUsage', () => {
  it('the migrated list is exactly the two fully-migrated screens', () => {
    expect(MIGRATED_FILES).toEqual([
      'app/modal/upgrade.tsx',
      'features/sets/components/deleteConfirmSheet.tsx',
    ]);
  });

  it('rejects raw RN Text in a migrated file (named and aliased)', () => {
    for (const content of [
      "import { Text } from '@/design-system';\nimport { Text as Raw } from 'react-native';",
      "import { Text } from '@/design-system';\nimport { View, Text } from 'react-native';",
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([
        { path: MIGRATED, rule: 'migrated-raw-rn-text' },
      ]);
    }
  });

  it('rejects namespace and require-destructured raw RN Text', () => {
    for (const content of [
      "import { Text } from '@/design-system';\nimport * as RN from 'react-native';\nexport const A = () => <RN.Text>hi</RN.Text>;",
      "import { Text } from '@/design-system';\nconst { Text: Raw } = require('react-native');",
      "import { Text } from '@/design-system';\nconst RN = require('react-native');\nexport const A = () => <RN.Text>hi</RN.Text>;",
      "import { Text } from '@/design-system';\nexport { Text as Raw } from 'react-native';",
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([
        { path: MIGRATED, rule: 'migrated-raw-rn-text' },
      ]);
    }
  });

  it('rejects a migrated file that drops DS Text', () => {
    expect(findViolations(withMigrated('export const A = () => null;'), {})).toEqual([
      { path: MIGRATED, rule: 'migrated-missing-ds-text' },
    ]);
  });

  it('rejects an inline-style baseline entry for a migrated file', () => {
    expect(findViolations(withMigrated(clean), { [MIGRATED]: 1 })).toEqual([
      { path: MIGRATED, rule: 'migrated-inline-baseline-entry' },
    ]);
  });

  it('rejects a missing migrated file instead of shrinking the list', () => {
    const files = withMigrated(clean).filter(
      (f: { path: string }) => f.path !== MIGRATED,
    );
    expect(findViolations(files, {})).toEqual([
      { path: MIGRATED, rule: 'migrated-file-missing' },
    ]);
  });

  it('does not treat a raw-Text import inside a comment or string as an import', () => {
    const content = `${clean}\n// import { Text } from 'react-native';\nconst s = "import { Text } from 'react-native'";\nvoid s;`;
    expect(findViolations(withMigrated(content), {})).toEqual([]);
  });

  it('real migrated files are clean against the real baseline', () => {
    expect(findViolations(collectFiles(), loadBaseline())).toEqual([]);
  });
});

describe('app-side lucide ban in the ESLint gate (DS-9, D3)', () => {
  // The checker half is proven in checkDsBoundary.spec.ts; this pins
  // the `npm run lint` half, which is the step ci.yml actually runs.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Linter } = require('eslint');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const rtlConfig = require('../../eslint.rtl.config.js');
  const lint = (code: string, filename: string) =>
    new Linter().verify(code, rtlConfig, { filename });

  it('fails a direct lucide import in app code and in a spec', () => {
    for (const filename of [
      'features/profile/profileScreen.tsx',
      'features/profile/profileScreen.spec.tsx',
    ]) {
      const messages = lint(
        "import { User } from 'lucide-react-native';\nexport const u = User;",
        filename,
      );
      expect(messages.map((m: { ruleId: string }) => m.ruleId)).toContain(
        'no-restricted-imports',
      );
    }
  });

  it('allows icons.* from the barrel and lucide inside icons.ts', () => {
    expect(
      lint(
        "import { icons } from '@/design-system';\nexport const u = icons.User;",
        'features/profile/profileScreen.tsx',
      ).filter((m: { severity: number }) => m.severity === 2),
    ).toEqual([]);
    expect(
      lint(
        "export { Check } from 'lucide-react-native';",
        'design-system/icons.ts',
      ).filter((m: { severity: number }) => m.severity === 2),
    ).toEqual([]);
  });
});
