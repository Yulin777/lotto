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

  it('rejects type-only / re-exported DS Text as not migrated (review R1)', () => {
    for (const content of [
      "import type { Text } from '@/design-system';",
      "import { type Text, Button } from '@/design-system';",
      "export { Text } from '@/design-system';",
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([
        { path: MIGRATED, rule: 'migrated-missing-ds-text' },
      ]);
    }
    // An inline type binding on another name does not taint a
    // value import of Text in the same clause.
    expect(
      findViolations(withMigrated("import { type Button, Text } from '@/design-system';"), {}),
    ).toEqual([]);
  });

  it('rejects raw RN Text via dynamic import / namespace destructure (review R1)', () => {
    for (const content of [
      `${clean}\nconst { Text: Raw } = await import('react-native');`,
      `${clean}\nconst m = await import('react-native');\nvoid m;`,
      `${clean}\nimport * as RN from 'react-native';\nconst { Text: Raw } = RN;`,
      `${clean}\nconst RN = require('react-native');\nconst { Text: Raw } = RN;`,
      `${clean}\nimport * as RN from 'react-native';\nconst R2 = RN;\nconst { Text } = R2;`,
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([
        { path: MIGRATED, rule: 'migrated-raw-rn-text' },
      ]);
    }
    // Namespace use that never touches Text stays legal.
    expect(
      findViolations(
        withMigrated(`${clean}\nimport * as RN from 'react-native';\nexport const v = RN.View;`),
        {},
      ),
    ).toEqual([]);
  });

  it('rejects raw RN Text via node_modules path specifiers (review R1)', () => {
    for (const content of [
      `${clean}\nimport { Text as Raw } from '../../node_modules/react-native';`,
      `${clean}\nimport { Text as Raw } from '@/node_modules/react-native';`,
      `${clean}\nconst { Text: Raw } = require('../../node_modules/react-native');`,
      `${clean}\nconst m = await import('../../node_modules/react-native');\nvoid m;`,
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([
        { path: MIGRATED, rule: 'migrated-raw-rn-text' },
      ]);
    }
  });

  it('rejects raw RN Text via direct default / require-member / bracket / compact forms (review R2)', () => {
    for (const content of [
      `${clean}\nimport RN from 'react-native';\nexport const Raw = RN.Text;`,
      `${clean}\nconst Raw = require('react-native').Text;`,
      `${clean}\nconst Raw = require('react-native')['Text'];`,
      `${clean}\nconst Raw = (require('react-native')).Text;`,
      `${clean}\nimport * as RN from 'react-native';\nexport const Raw = RN['Text'];`,
      `${clean}\nimport{Text as Raw}from'react-native';`,
      `${clean}\nexport{Text as Raw}from'react-native';`,
      `${clean}\nconst { 'Text': Raw } = require('react-native');`,
      `${clean}\nimport * as RN from 'react-native';\nconst { 'Text': Raw } = RN;`,
      `${clean}\nimport { 'Text' as Raw } from 'react-native';`,
      `${clean}\nimport RN = require('react-native');\nexport const Raw = RN.Text;`,
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([
        { path: MIGRATED, rule: 'migrated-raw-rn-text' },
      ]);
    }
    // Negative controls: the same direct forms naming anything
    // other than Text stay legal, and a compact DS import still
    // counts as migrated.
    for (const content of [
      `${clean}\nimport RN from 'react-native';\nexport const v = RN.View;`,
      `${clean}\nimport * as RN from 'react-native';\nexport const v = RN['View'];`,
      `${clean}\nconst V = require('react-native').View;`,
      `${clean}\nconst { 'View': V } = require('react-native');`,
      "import{Text}from'@/design-system';",
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([]);
    }
  });

  it('rejects parenthesized namespace / as-const bracket / assignment destructure (review R3)', () => {
    for (const content of [
      `${clean}\nimport * as RN from 'react-native';\nexport const Raw = (RN).Text;`,
      `${clean}\nimport * as RN from 'react-native';\nexport const Raw = (RN)['Text'];`,
      `${clean}\nimport * as RN from 'react-native';\nexport const Raw = ((RN)).Text;`,
      `${clean}\nimport * as RN from 'react-native';\nexport const Raw = (RN)?.Text;`,
      `${clean}\nimport * as RN from 'react-native';\nexport const Raw = (RN)?.['Text' as const];`,
      `${clean}\nimport RN from 'react-native';\nexport const Raw = (RN).Text;`,
      `${clean}\nimport * as RN from 'react-native';\nexport const Raw = RN['Text' as const];`,
      `${clean}\nconst Raw = require('react-native')['Text' as const];`,
      `${clean}\nconst Raw = (require('react-native'))['Text' as const];`,
      `${clean}\nlet Raw: unknown;\n({ Text: Raw } = require('react-native'));`,
      `${clean}\nlet Raw: unknown;\n({ 'Text': Raw } = require('react-native'));`,
      `${clean}\nconst { Text: Raw } = (require('react-native'));`,
      `${clean}\nimport * as RN from 'react-native';\nlet Raw: unknown;\n({ Text: Raw } = RN);`,
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([
        { path: MIGRATED, rule: 'migrated-raw-rn-text' },
      ]);
    }
    // Negative controls: parenthesized/as-const/assignment forms
    // naming anything other than Text stay legal, and a call
    // wrapping the namespace is indirect, not a direct read.
    for (const content of [
      `${clean}\nimport * as RN from 'react-native';\nexport const v = (RN).View;`,
      `${clean}\nimport * as RN from 'react-native';\nexport const v = (RN)['View'];`,
      `${clean}\nimport * as RN from 'react-native';\nexport const v = ((RN)).View;`,
      `${clean}\nimport * as RN from 'react-native';\nexport const v = RN['View' as const];`,
      `${clean}\nconst v = (require('react-native'))['View' as const];`,
      `${clean}\nlet V: unknown;\n({ View: V } = require('react-native'));`,
      `${clean}\nimport * as RN from 'react-native';\ndeclare const f: (x: unknown) => { Text: unknown };\nexport const Raw = f(RN).Text;`,
      `${clean}\nimport * as RN from 'react-native';\ndeclare const f: (x: unknown) => Record<string, unknown>;\nexport const Raw = f((RN))['Text'];`,
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([]);
    }
  });

  it('resolves dot/empty/.. segments after node_modules (review R2)', () => {
    for (const content of [
      `${clean}\nimport { Text as Raw } from '../../node_modules/./react-native';`,
      `${clean}\nimport { Text as Raw } from '../../node_modules//react-native';`,
      `${clean}\nimport { Text as Raw } from '../../node_modules/foo/../react-native';`,
      `${clean}\nconst Raw = require('../../node_modules/./react-native').Text;`,
    ]) {
      expect(findViolations(withMigrated(content), {})).toEqual([
        { path: MIGRATED, rule: 'migrated-raw-rn-text' },
      ]);
    }
    // Escaping above the package root is not react-native: this
    // imports lib/theme's Text, judged as the relative import
    // it is, not as raw RN Text.
    expect(
      findViolations(
        withMigrated(
          `${clean}\nimport { Text as Raw } from '../../node_modules/react-native/../../lib/theme';`,
        ),
        {},
      ),
    ).toEqual([]);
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

  it('fails a direct lucide import in app code, a spec, e2e/ and scripts/ (review R1)', () => {
    for (const filename of [
      'features/profile/profileScreen.tsx',
      'features/profile/profileScreen.spec.tsx',
      'e2e/flows.spec.ts',
      'scripts/ci/thing.spec.ts',
      'scripts/thing.cjs',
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
