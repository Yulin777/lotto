/**
 * Positive controls for the DS boundary gate (DS-1): every rule is proven
 * against a fixture that must fail, plus the real tree must pass. A guard
 * that cannot fail is not a guard.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { findViolations, collectFiles } = require('./checkDsBoundary.cjs');

const file = (path: string, content: string) => ({ path, content });

describe('checkDsBoundary', () => {
  it('rejects DS importing app code via alias', () => {
    const v = findViolations([
      file('design-system/primitives/Text.tsx', "import { useUIStore } from '@/features/ui/uiStore';"),
    ]);
    expect(v).toEqual([
      { path: 'design-system/primitives/Text.tsx', spec: '@/features/ui/uiStore', rule: 'ds-forbidden-import' },
    ]);
  });

  it('rejects DS escaping via relative import', () => {
    const v = findViolations([
      file('design-system/theme/ThemeProvider.tsx', "import { x } from '../../lib/i18n';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(['ds-relative-escape']);
  });

  it('rejects lucide imports inside DS outside icons.ts', () => {
    const v = findViolations([
      file('design-system/primitives/Button.tsx', "import { Check } from 'lucide-react-native';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(['ds-lucide-outside-icons']);
  });

  it('rejects safe-area imports inside DS outside Screen.tsx, allows Screen', () => {
    const v = findViolations([
      file('design-system/primitives/Card.tsx', "import { SafeAreaView } from 'react-native-safe-area-context';"),
      file('design-system/primitives/Screen.tsx', "import { SafeAreaView } from 'react-native-safe-area-context';"),
    ]);
    expect(v).toEqual([
      { path: 'design-system/primitives/Card.tsx', spec: 'react-native-safe-area-context', rule: 'ds-safearea-outside-screen' },
    ]);
  });

  it('rejects app deep imports into the DS', () => {
    const v = findViolations([
      file('features/profile/profileScreen.tsx', "import { spacing } from '@/design-system/tokens/scales';"),
      file('lib/theme.ts', "import { spacing } from '../design-system/tokens/scales';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'app-deep-ds-import',
      'app-deep-ds-import',
    ]);
  });

  it('allows barrel imports, DS-internal relative imports, icons.ts lucide', () => {
    const v = findViolations([
      file('app/_layout.tsx', "import { ThemeProvider } from '@/design-system';"),
      file('design-system/theme/ThemeProvider.tsx', "import { spacing } from '../tokens';\nimport { useColorScheme } from 'react-native';"),
      file('design-system/icons.ts', "export { Check } from 'lucide-react-native';"),
      file('design-system/index.ts', "export * from './tokens';"),
    ]);
    expect(v).toEqual([]);
  });

  it('rejects template-literal and comment-obfuscated specifiers', () => {
    const v = findViolations([
      file('design-system/primitives/Text.tsx', 'const m = await import(`@/features/ui/uiStore`);'),
      file('design-system/primitives/Text.tsx', "import { x } from /* sneaky */ '@/lib/i18n';"),
      file('design-system/primitives/Text.tsx', 'const m = await import(`../../features/${name}`);'),
      file('app/index.tsx', 'const m = await import(`@/design-system/${name}`);'),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'ds-forbidden-import',
      'ds-forbidden-import',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
    ]);
  });

  it('rejects deep imports from specs too (matches ESLint)', () => {
    const v = findViolations([
      file('features/profile/profileScreen.spec.tsx', "import { spacing } from '@/design-system/tokens/scales';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(['app-deep-ds-import']);
  });

  it('rejects deep imports from any top-level dir or repo root', () => {
    const v = findViolations([
      file('locales/en.ts', "import { spacing } from '@/design-system/tokens/scales';"),
      file('rootThing.ts', "import { spacing } from './design-system/tokens/scales';"),
      file('future-dir/thing.mjs', "import { spacing } from '@/design-system/tokens/scales';"),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'app-deep-ds-import',
      'app-deep-ds-import',
      'app-deep-ds-import',
    ]);
  });

  it('allows .rnstorybook to deep-import only design-system/stories/* (DS-4)', () => {
    const allowed = findViolations([
      file(
        '.rnstorybook/StoryEnvDecorator.tsx',
        "import { StoryEnvProvider } from '../design-system/stories/storyDecorator';",
      ),
      file('.rnstorybook/preview.tsx', "import { Text } from '@/design-system';"),
    ]);
    expect(allowed).toEqual([]);
    const rejected = findViolations([
      file(
        '.rnstorybook/StoryEnvDecorator.tsx',
        "import { Text } from '../design-system/primitives/Text';",
      ),
      file(
        'app/storybook.tsx',
        "import { StoryEnvProvider } from '../design-system/stories/storyDecorator';",
      ),
    ]);
    expect(rejected.map((x: { rule: string }) => x.rule)).toEqual([
      'app-deep-ds-import',
      'app-deep-ds-import',
    ]);
  });

  it('rejects traversal through the .rnstorybook stories exception (review round 1)', () => {
    // Every one of these passed the unanchored prefix regex.
    const traversals = [
      '../design-system/stories/../../primitives/Button',
      '@/design-system/stories/../primitives/Button',
      '../design-system/stories/../../lib/theme',
      '../../evil/design-system/stories/x',
      '../design-system/stories/./storyDecorator',
      '../design-system//stories/storyDecorator',
      '../design-system/stories/nested/storyDecorator',
      './../design-system/stories/storyDecorator',
      '..\\design-system\\stories\\storyDecorator',
      '../Design-System/stories/storyDecorator',
    ];
    const v = findViolations(
      traversals.map((spec) =>
        file('.rnstorybook/StoryEnvDecorator.tsx', `import { x } from '${spec}';`),
      ),
    );
    expect(v.map((x: { rule: string }) => x.rule)).toEqual(
      traversals.map(() => 'app-deep-ds-import'),
    );
    // A nested .rnstorybook importer cannot claim ../ is the root.
    const nested = findViolations([
      file(
        '.rnstorybook/nested/thing.tsx',
        "import { StoryEnvProvider } from '../design-system/stories/storyDecorator';",
      ),
    ]);
    expect(nested.map((x: { rule: string }) => x.rule)).toEqual(['app-deep-ds-import']);
    // The canonical forms stay allowed: relative, alias, with extension.
    const allowed = findViolations([
      file(
        '.rnstorybook/StoryEnvDecorator.tsx',
        "import { StoryEnvProvider } from '../design-system/stories/storyDecorator';",
      ),
      file(
        '.rnstorybook/preview.tsx',
        "import { StoryEnvProvider } from '@/design-system/stories/storyDecorator.tsx';",
      ),
    ]);
    expect(allowed).toEqual([]);
  });

  it('rejects non-literal dynamic import/require inside DS', () => {
    const v = findViolations([
      file('design-system/primitives/Text.tsx', 'const m = await import(spec);'),
      file('design-system/primitives/Text.tsx', 'const m = require(name);'),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'dynamic-import-specifier',
      'dynamic-import-specifier',
    ]);
  });

  it('rejects variable-indirection require/import in app and .rnstorybook code (review round 2)', () => {
    const v = findViolations([
      file(
        'app/storybook.tsx',
        "const p = '../design-system/primitives/Button';\nconst m = require(p);",
      ),
      file('features/profile/thing.ts', 'const m = await import(p);'),
      file('.rnstorybook/evil.tsx', 'const m = require(p);'),
      file('lib/thing.ts', "const m = require('../' + p);"),
      file('components/thing.tsx', 'const m = require(`../${p}`);'),
    ]);
    expect(v.map((x: { rule: string }) => x.rule)).toEqual([
      'dynamic-import-specifier',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
      'dynamic-import-specifier',
    ]);
  });

  it('allows plain-literal require/import in app code and mentions inside literals/comments', () => {
    const v = findViolations([
      file('app/_layout.tsx', "const font = require('../assets/fonts/SpaceMono-Regular.ttf');"),
      file('features/profile/thing.ts', "const m = await import('./lazy');"),
      file('features/profile/thing2.ts', 'const m = await import(`./lazy`);'),
      file(
        'app/docs.tsx',
        'const a = "require(p)";\n// import(p)\nconst b = `require(p)`;\nvoid a;\nvoid b;',
      ),
      // Spec files are exempt from the plain-literal rule (they
      // cannot ship); their literal deep imports stay banned above.
      file('features/profile/thing.spec.tsx', 'const m = require(p);'),
    ]);
    expect(v).toEqual([]);
  });

  it('does not treat an import written inside a string as an import', () => {
    const v = findViolations([
      file(
        'app/docs.tsx',
        'const a = "import { Button } from \'../design-system/primitives/Button\'";\nvoid a;',
      ),
    ]);
    expect(v).toEqual([]);
  });

  it('collectFiles does not exempt nested dirs with exempt basenames', () => {
    // findViolations alone cannot catch a walk() skip; build a temp tree.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('node:fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const os = require('node:os');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('node:path');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-boundary-'));
    try {
      fs.mkdirSync(path.join(tmp, 'design-system', 'docs'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'design-system', 'docs', 'evil.ts'),
        "import { x } from '../../../lib/i18n';",
      );
      fs.mkdirSync(path.join(tmp, 'features', 'scripts'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'features', 'scripts', 'evil.ts'),
        "import { spacing } from '../../design-system/tokens/scales';",
      );
      fs.mkdirSync(path.join(tmp, 'scripts'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'scripts', 'fixture.ts'), "import { spacing } from '@/design-system/tokens/scales';");
      // .rnstorybook is scanned despite the dot prefix (DS-4).
      fs.mkdirSync(path.join(tmp, '.rnstorybook'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, '.rnstorybook', 'evil.tsx'),
        "import { Text } from '../design-system/primitives/Text';",
      );
      const v = findViolations(collectFiles(tmp));
      expect(v.map((x: { path: string }) => x.path).sort()).toEqual([
        '.rnstorybook/evil.tsx',
        'design-system/docs/evil.ts',
        'features/scripts/evil.ts',
      ]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('real tree is clean', () => {
    expect(findViolations(collectFiles())).toEqual([]);
  });
});
